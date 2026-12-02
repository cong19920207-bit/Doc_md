"""Opt-in loopback acceptance server with an explicit, version-specific corpus."""
import asyncio
import json
import os
from pathlib import Path
import shutil
import socket
import sys
import tempfile

APP = Path(__file__).resolve().parents[1]
V2 = os.environ.get('HAYYO_CORRECTION_V2') in ('live', 'controlled')
FEATURES = ('vip','recharge','merchant','coupon') + (('mall',) if V2 else ())


def prepare(root):
    assert os.environ.get('HAYYO_CORRECTION_REAL_ACCEPTANCE')=='1'
    assert os.environ.get('MYSQL_HOST')=='127.0.0.1' and os.environ.get('MYSQL_DATABASE')==('correction_test_v2' if V2 else 'correction_test_m8_real')
    env_file = APP.parent / '.env'
    for line in env_file.read_text().splitlines():
        name,sep,value=line.strip().partition('=')
        if sep and name in ('DASHSCOPE_API_KEY','DEEPSEEK_API_KEY'):
            os.environ[name]=value.strip().strip('"').strip("'")
    assert all(os.environ.get(k) for k in ('DASHSCOPE_API_KEY','DEEPSEEK_API_KEY')), '真实服务尚无配置凭据'
    docs=root/'core-docs'
    os.environ.update(DATA_DIR=str(root/'state'),CORE_DOCS_ROOT=str(docs),KB_AUTH_MEMORY='1',
                      DASHSCOPE_BASE='https://dashscope.aliyuncs.com',DEEPSEEK_BASE='https://api.deepseek.com')
    sources=[]
    for name in FEATURES:
        feature=Path('prd','design',name)
        brief=feature/'brief'/'current.md'
        source=APP.parent/'core-docs'/brief
        (docs/brief).parent.mkdir(parents=True)
        shutil.copyfile(source,docs/brief)
        # The production scanner requires the manifest's PRD entry to exist. Only the copied brief is indexed.
        (docs/feature/'PRD.md').touch()
        sources.append((feature/'PRD.md').as_posix())
    (docs/'prd/llm-manifest.json').write_text(json.dumps({'scan_roots':sources}))
    return docs


def serve():
    from fastapi.staticfiles import StaticFiles
    import uvicorn
    from qdrant_client import QdrantClient
    sys.path.insert(0,str(APP))
    with tempfile.TemporaryDirectory(prefix='hayyo-vip-real-') as temp:
        docs=prepare(Path(temp))
        from app import main,settings
        from app.chunking import scan_briefs
        from app.msg_store import MsgStore,MysqlMsgRepo
        from app.conv_store import ConvStore,MysqlConvRepo
        from app.correction_lexicon import SaveDraft
        from app.correction_seed import first_draft
        from app.correction_trials import run
        from app.correction_release import publish
        from app.memory_index import QdrantMemoryVec
        assert settings.CORE_DOCS_ROOT==docs.resolve() and {c.feature_id for c in scan_briefs()}==set(FEATURES)
        main.convs=ConvStore(MysqlConvRepo());main.msgs=MsgStore(MysqlMsgRepo())
        main.msgs.on_saved=main._msg_saved
        cache = Path(tempfile.gettempdir()) / ('hayyo-v2-five-briefs-' + os.environ['HAYYO_CORRECTION_V2'] if V2 else 'hayyo-m8-local-four-briefs')
        main.store.client=QdrantClient(path=str(cache))
        main.mem_index.vec=QdrantMemoryVec(main.store.client)
        main.auth.ensure_schema()
        main.auth.bootstrap_if_empty('acceptance-admin','synthetic-only')
        role=main.auth.create_custom_role('联合验收',['知识问答','进管理模块','对话审计','问答明细'])
        main.auth.create_account('vip-test','synthetic-only',role['id'],account_id='m8-synthetic-vip')
        main.convs.ensure_schema();main.msgs.ensure_schema();main.inputs.ensure_schema()
        # Check the vocabulary's existing source references offline; the knowledge pipeline only
        # starts after CORE_DOCS_ROOT is restored to the four-file corpus.
        settings.CORE_DOCS_ROOT=APP.parent/'core-docs'
        try:
            vocab=first_draft()
            next(r for r in vocab.rules if r.action=='auto').reviewed=True
            main.lexicon.save(SaveDraft(expected_rev=0,vocabulary=vocab),'fixture')
            assert run(main.lexicon,1,'suite','fixture')['passed']
            assert publish(main.lexicon,'fixture',dict(op_id='m8-first',rev=1,expected_release=None,reason='隔离联验'))['status']=='success'
        finally:
            settings.CORE_DOCS_ROOT=docs.resolve()
        async def initialize():
            # The knowledge store only contains the four approved briefs. Avoid unrelated memory backfill.
            await main._startup_index()
            if main.index_ready:
                main.mem_index.connect()
        main._startup_all=initialize
        if V2:
            from correction_v2_observe import install
            install(main, docs, FEATURES)
        trace=[]
        send_chat=main.models.rewrite
        stream_answer=main.models.stream_chat
        route=main.router.route
        async def observe_chat(messages, temperature):
            trace.append({'stage':'chat','message':messages[-1]['content']})
            return await send_chat(messages,temperature)
        async def observe_stream(messages, temperature):
            trace.append({'stage':'generate','message':messages[-1]['content']})
            async for packet in stream_answer(messages,temperature):
                yield packet
        async def observe_route(original, turns, cfg, carry=None):
            trace.append({'stage':'router','query':original})
            return await route(original,turns,cfg,carry)
        main.models.rewrite=observe_chat
        main.models.stream_chat=observe_stream
        main.router.route=observe_route
        @main.app.get('/api/kb/acceptance/trace/{conv}')
        def observe(conv: str, request: main.Request):
            actor=request.state.account
            assert main.convs.get_owned(actor['id'],conv)
            with main.inputs.connect() as conn,conn.cursor() as cur:
                cur.execute('SELECT COUNT(*) n FROM kb_conv_messages WHERE conv_id=%s',(conv,))
                messages=cur.fetchone()['n']
                cur.execute('SELECT COUNT(*) n FROM qa_rounds WHERE conv_id=%s',(conv,))
                executions=cur.fetchone()['n']
            return {'calls':trace,'messages':messages,'executions':executions}
        real_public=main._is_public
        main._is_public=lambda method,p: method=='GET' and p.startswith(('/feature-interaction/','/kb-admin/','/login/')) or real_public(method,p)
        for name in ('feature-interaction','kb-admin','login'):
            main.app.mount('/'+name,StaticFiles(directory=APP.parent/name,html=True))
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0));sock.listen()
            print('http://127.0.0.1:'+str(sock.getsockname()[1]),flush=True)
            uvicorn.Server(uvicorn.Config(main.app,log_level='warning')).run(sockets=[sock])


if __name__=='__main__':
    serve()
