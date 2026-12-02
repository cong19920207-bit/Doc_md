"""Loopback-only browser fixture using production routes, pages and vocabulary persistence."""
import os
from pathlib import Path
import socket
import sys
import tempfile


def serve():
    import uvicorn
    from fastapi.staticfiles import StaticFiles
    api = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(api))
    with tempfile.TemporaryDirectory(prefix='hayyo-correction-browser-') as temp:
        os.environ.update(DATA_DIR=temp, KB_AUTH_MEMORY='1', KB_PBKDF2_ITERATIONS='1000',
                          DASHSCOPE_API_KEY='', DEEPSEEK_API_KEY='')
        if os.environ.get('CORRECTION_M8_OPS')=='1':
            # Start the independent QA domain with the current protocol already installed.
            # The parameter-only change below still runs its actual persisted release gate.
            from app.config_store import ConfigStore
            from app.prompt_compatibility import freeze_candidate
            config=ConfigStore()
            assert not config.path.exists()
            base=freeze_candidate(config.accept_config())
            config.extra.update(prompts=base['prompts'],protocol_bundle=base['protocol_bundle'])
            config.package_id='pkg-m8-synthetic-baseline'
            config.packages={config.package_id:config._package_body()}
            config.save()
        from app import main

        async def no_index():
            pass
        main._startup_all = no_index
        main._health = lambda: {'config_ready': True}
        main.auth.ensure_schema()
        main.auth.bootstrap_if_empty("fixture-super","synthetic-only")
        for name, extra in [('editor', ['配置编辑']), ('peer', ['配置编辑']), ('reader', []),
                            ('tester', ['Prompt查看','Prompt调试']), ('publisher', ['Prompt查看','配置发布'])]:
            role = main.auth.create_custom_role(name, ['配置查看', '进管理模块', *extra])
            main.auth.create_user(name, 'synthetic-only', role['id'])
        if '--questions' in sys.argv:
            from app import settings
            from app.conv_store import ConvStore,MysqlConvRepo
            from app.msg_store import MsgStore,MysqlMsgRepo
            from app.correction_seed import first_draft
            from app.correction_lexicon import SaveDraft
            from app.correction_trials import run
            from app.correction_release import publish
            assert settings.MYSQL_HOST=='127.0.0.1' and settings.MYSQL_DATABASE.startswith('correction_test_')
            main.convs=ConvStore(MysqlConvRepo())
            main.msgs=MsgStore(MysqlMsgRepo())
            main.inputs.ensure_schema()
            if os.environ.get('CORRECTION_M8_OPS')=='1':
                from qdrant_client import QdrantClient
                from app.memory_index import QdrantMemoryVec
                main.mem_index.vec=QdrantMemoryVec(QdrantClient(location=':memory:'))
                main.mem_index.vec.ensure()
                # Only the single registered synthetic Router input can reach the real QA package gate.
                original_executor=main._execute_admin_test
                async def verify_package(row):
                    assert row['input']=='谢谢，我明白了。' and row['slot']=='router' and row['mode']=='slot'
                    assert not row.get('real_knowledge') and not row.get('materials') and not row['snapshot'].get('messages')
                    for line in (api.parent/'.env').read_text().splitlines():
                        name,sep,value=line.partition('=')
                        if sep and name.strip()=='DEEPSEEK_API_KEY':
                            settings.DEEPSEEK_API_KEY=value.strip().strip(chr(34)).strip(chr(39))
                    settings.DEEPSEEK_BASE='https://api.deepseek.com'
                    try:
                        return await original_executor(row)
                    finally:
                        settings.DEEPSEEK_API_KEY=''
                main.test_book.bind_executor(verify_package)

            role=main.auth.create_custom_role('问答角色',['知识问答'])
            actor=main.auth.create_user('asker','synthetic-only',role['id'])
            audit_perms=['进管理模块','对话审计','问答明细','配置查看','配置编辑','配置发布','操作审计','Prompt查看','Prompt调试']
            for account_name,extra_perm in [('feedback-only','反馈汇总'),('audit-only','对话审计'),('execution-only','问答明细'),('ops-only','操作审计')]:
                only=main.auth.create_custom_role(account_name,['进管理模块',extra_perm])
                main.auth.create_user(account_name,'synthetic-only',only['id'])
            audit_role=main.auth.create_custom_role('隔离审计',audit_perms)
            main.auth.create_user('inspector','synthetic-only',audit_role['id'])
            @main.app.post('/fixture/inspection-access')
            def inspection_access(body:dict):
                main.auth.set_custom_role_perms(audit_role['id'],audit_perms if body['enabled'] else ['进管理模块','问答明细'])
                return {'ok':True}
            class SyntheticRouter:
                async def route(self,original,turns,cfg,carry=None):
                    return dict(route='ack',requires_history=False,confidence=1.0,reason='controlled H5 fixture')
            main.router=SyntheticRouter()
            from datetime import datetime, timedelta
            fixed=[None]
            main.inputs.clock=lambda:fixed[0] or datetime.utcnow()

            paused=set()
            actual_schedule=main.schedule_input
            def schedule(exec_id):
                item=main.logs.get_round(exec_id) or {}
                if item.get('conv_id') not in paused:
                    actual_schedule(exec_id)
            main.schedule_input=schedule

            @main.app.post('/fixture/dispatch/{conv}/{exec_id}/{mode}')
            def dispatch_job(conv:str,exec_id:str,mode:str):
                import subprocess
                import json
                assert main.convs.get_owned(actor['id'],conv) and conv in paused and mode in ('normal','crash','late')
                assert (main.logs.get_round(exec_id) or {}).get('conv_id')==conv
                trace=Path(temp)/('trace-'+exec_id)
                env=dict(os.environ,KB_AUTH_MEMORY='0')
                done=subprocess.run([sys.executable,str(api/'tests/correction_dispatch_worker.py'),str(trace),mode,exec_id],env=env,timeout=30)
                assert done.returncode==(74 if mode=='crash' else 0)
                return {'calls':[json.loads(line) for line in trace.read_text().splitlines()] if trace.exists() else []}

            @main.app.post('/fixture/clock')
            def set_clock(body:dict):
                fixed[0]=datetime.fromisoformat(body['now']) if body.get('now') else None
                return {'ok':True}

            @main.app.post('/fixture/state/{conv}')
            def set_fixture(conv:str,body:dict):
                assert main.convs.get_owned(actor['id'],conv)
                with main.inputs.connect() as conn,conn.cursor() as cur:
                    if 'busy' in body:
                        cur.execute("UPDATE kb_conversations SET run_exec_id=%s,run_until=%s WHERE id=%s",
                                    ('fixture-busy' if body['busy'] else None,datetime.utcnow()+timedelta(hours=1) if body['busy'] else None,conv))
                    if body.get('dates'):
                        cur.execute("UPDATE kb_conversations SET created_at=%s,updated_at=%s WHERE id=%s",(*body['dates'],conv))
                    if body.get('input_at'):
                        cur.execute("UPDATE kb_qa_input_events e JOIN kb_qa_inputs i ON i.input_id=e.input_id "
                                    "SET e.happened_at=%s WHERE i.conversation_id=%s AND e.kind='received'",(body['input_at'],conv))
                    if 'completed_at' in body:
                        user=main.msgs.append_user(conv,'旧问题',None,'fixture-'+conv,'send')
                        main.msgs.append_assistant(conv,user,'fixture-'+conv,'合成历史回答','complete','send')
                        cur.execute("INSERT INTO qa_rounds(round_id,conv_id,created_at,updated_at,finished_at,exec_state,user_msg_id,status,op_type) "
                                    "VALUES(%s,%s,%s,%s,%s,'completed',%s,'success',%s)",('fixture-'+conv,conv,body.get('asked_at') or body['completed_at'],body['completed_at'],body['completed_at'],user['id'],'send' if body.get('asked_at') else None))
                if 'paused' in body:
                    if body['paused']:
                        paused.add(conv)
                    else:
                        paused.discard(conv)
                if 'temperature' in body:
                    base=main.config_store.accept_config()
                    main.config_store.accept_config=lambda:dict(base,temperature=body['temperature'])
                if 'permission' in body:
                    main.auth.set_custom_role_perms(role['id'],['知识问答'] if body['permission'] else [])
                return {'ok':True}
            from app import correction_detection
            healthy_snapshot=correction_detection.live_snapshot
            @main.app.post('/fixture/detection')
            def set_detection(body:dict):
                def unavailable(*args):
                    raise LookupError('isolated fault')
                correction_detection.live_snapshot=healthy_snapshot if body['mode']=='active' else unavailable
                if body['mode']=='unavailable':
                    main.lexicon.path.with_name(main.lexicon.path.name+'.last-good.json').unlink(missing_ok=True)
                return {'ok':True}
            @main.app.post('/fixture/historical-vocabulary')
            def historical_vocabulary():
                from contextlib import closing
                from app.correction_release import insert_release
                from app.correction_lexicon import Vocabulary
                current=main.lexicon.view()
                config=Vocabulary.model_validate(current['vocabulary'])
                config.params.excludes=[w for w in config.params.excludes if w!='皮肤']
                config.rules.append(Rule(rule_id='historical-skin-misread',form='虫子',target='recharge',
                                         strategy='exact',action='suggest',scope='皮肤',priority=20))
                new=main.lexicon.save(SaveDraft(expected_rev=current['rev'],vocabulary=config),'historical-fixture')
                with closing(main.lexicon.connect()) as db,db:
                    result=insert_release(db,new['rev'],current['release']['release_id'],'historical-fixture')
                return {'fixture_release':result,'healthy':current['release']}
            vocab=first_draft()
            if os.environ.get('CORRECTION_UNLISTED_TARGETS') == '1':
                # This historical control exercises an empty model with the original seven-term release.
                legacy = {'recharge', 'gold-coin', 'vip-coupon', 'usd', 'first-charge', 'first-withdrawal', 'noble'}
                vocab.terms = [t for t in vocab.terms if t.term_id in legacy]
                vocab.rules = [r for r in vocab.rules if r.target in legacy]
            next(r for r in vocab.rules if r.action=='auto').reviewed=True
            from app.correction_lexicon import Term, Rule
            for i in range(4):
                key=f'synthetic-{i}'
                vocab.terms.append(Term(term_id=key,text='合成候选'+'甲乙丙丁'[i],domain='合成',source=vocab.terms[0].source))
                vocab.rules.append(Rule(rule_id=key,form='选词甲',target=key,strategy='exact',action='suggest',priority=i))
            main.lexicon.save(SaveDraft(expected_rev=0,vocabulary=vocab),'fixture')
            assert run(main.lexicon,1,'suite','fixture')['passed']
            assert publish(main.lexicon,'fixture',dict(rev=1,expected_release=None,op_id='fixture',reason='test'))['status']=='success'
            # Normal empty model pass for the existing local lexicon/card regression.
            from app import correction_model
            correction_model.inspect = lambda raw: ('completed', [])
        # In deployment the public static locations are served before the API middleware.
        api_public=main._is_public
        main._is_public=lambda method,path: (method=='GET' and path.startswith(('/login/','/feature-interaction/','/kb-admin/'))) or api_public(method,path)
        for name in ('kb-admin', 'feature-interaction','login'):
            main.app.mount('/' + name, StaticFiles(directory=api.parent / name, html=True))
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            sock.listen()
            print('http://127.0.0.1:' + str(sock.getsockname()[1]), flush=True)
            uvicorn.Server(uvicorn.Config(main.app, log_level='warning')).run(sockets=[sock])


if __name__ == '__main__':
    serve()
