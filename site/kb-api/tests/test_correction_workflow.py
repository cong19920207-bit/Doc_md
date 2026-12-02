"""Cross-step acceptance with real MySQL and inspectable model/retrieval boundaries."""
import asyncio
import json
from types import SimpleNamespace
from uuid import uuid4

import pytest

from app import main
from app.conv_store import ConvStore,MysqlConvRepo
from app.msg_store import MsgStore,MysqlMsgRepo
from app.evidence import EvidenceChecker
from app.router import ConversationRouter
from app.tasks import TaskPreparer,TaskPrepError
from app.memory_index import MemoryIndex,MemoryRecordRepo
from app.memory_tool import MemoryScope
from app.correction_seed import SHORT
from tests.test_auth_m1 import harness
from tests.test_question_inputs import questions,send
from tests.test_m5_orchestration import FakeModels,FakePipeline,_prep_json,_task,_router_json
from tests.test_task_check import historical


@pytest.fixture
def flow(questions,monkeypatch):
    client,conv,role,auth,actor=questions
    messages=MsgStore(MysqlMsgRepo())
    monkeypatch.setattr(main,'msgs',messages)
    monkeypatch.setattr(main,'convs',ConvStore(MysqlConvRepo()))
    pipe=FakePipeline()
    route=FakeModels(default=_router_json("knowledge_query",True))
    prep=FakeModels()
    checker=FakeModels(default=json.dumps({'check_status':'pass','issues':[],'conflict':False}))
    monkeypatch.setattr(main,'pipeline',pipe)
    monkeypatch.setattr(main,'router',ConversationRouter(route))
    monkeypatch.setattr(main,'task_preparer',TaskPreparer(prep))
    monkeypatch.setattr(main,'evidence_checker',EvidenceChecker(checker))
    monkeypatch.setattr(main,'_health',lambda:{})
    monkeypatch.setattr(main,'_fail_type',lambda _:None)
    class Vectors:
        def __init__(self):
            self.points={}
        def upsert(self,points):
            self.points.update((p[0],p[2]) for p in points)
        def search(self,vec,conv_id,limit):
            return [d for d in self.points.values() if d['conv_id']==conv_id][:limit]
    async def embed(texts):
        return [[1.] for _ in texts]
    index=MemoryIndex(MemoryRecordRepo(),Vectors(),embed,lambda _:actor['id'])
    index.connected=True
    monkeypatch.setattr(main,'mem_index',index)
    messages.on_saved=main._msg_saved
    monkeypatch.setattr(main,'schedule_input',lambda _:None)
    main.logs.ensure_feedback_columns()
    def run(exec_id):
        async def execute():
            await main._consume_input(exec_id,{'chunks':[],'listeners':set()})
            await index.drain()
        asyncio.run(execute())
        return main.logs.get_round(exec_id)
    def ask(raw,goals,decision=None):
        received=send(client,conv,raw).json()
        base='/api/kb/conversations/'+conv+'/inputs/'+received['input_id']
        if decision:
            choices = dict(decision.get('choices', {}))
            for ordinal, wanted in choices.items():
                if wanted in ('recharge', '金币'):
                    label = '充值' if wanted == 'recharge' else '按金币理解'
                    choices[ordinal] = next(c['term_id'] for c in received['spans'][int(ordinal)]['candidates']
                                            if c.get('label', c['text']) == label)
            decision = dict(decision, choices=choices)
            received=client.post(base+'/decision',json=dict(decision,action_id=uuid4().hex)).json()
        prep.replies.append(_prep_json([_task('T'+str(i+1),v) for i,v in enumerate(goals)]))
        key=received['revision']['input_revision_id']
        res=client.post(base+'/accept',json={'input_revision_id':key})
        assert res.status_code==200,res.text
        exec_id=res.json()['exec_id']
        return received,run(exec_id)
    return SimpleNamespace(**locals())


@pytest.mark.parametrize('raw,query', [
    ('B用户冲了多少B', 'B用户冲了多少金币'),
    ('到VIP8需要冲值多少B', '到VIP8需要冲值多少金币'),
])
def test_coin_alias_in_question_and_retrieval(flow, raw, query):
    f = flow
    card, run = f.ask(raw, [query], {'mode':'confirm','choices':{'0':'金币'}})
    assert card['state'] == 'finalized' and '金币' in card['correction_notice']
    assert card['raw_text'] == card['revision']['effective_text'] == raw
    assert [(s['start_cp'], s['original'], s['action']) for s in card['spans']] == [(len(raw) - 1, 'B', 'suggest')]
    assert run['exec_state'] == 'completed'
    assert f.messages.get_by_ids(f.conv, [run['user_msg_id']])[0]['content'] == raw
    assert query in f.route.seen[-1][-1]['content'] and query in f.prep.seen[-1][-1]['content']
    assert any(kind == 'retrieve' and query in value for kind, value in f.pipe.calls)
    assert any(kind == 'generate' and query in value for kind, value in f.pipe.calls)


def test_019_effective_history_quotes_and_backfill(flow):
    f=flow
    corrected='VIP等级8级需要充值多少美金'
    f.pipe.answer='受控资料未列出 VIP8 的门槛。'
    first,one=f.ask(SHORT,[corrected],{'mode':'confirm','choices':{'0':'recharge'}})
    assert one['exec_state']=='completed',one.get('error_type')
    f.pipe.answer='受控资料未列出 VIP9 的门槛。'
    follow,two=f.ask('那9级呢？',['VIP9需要充值多少美金'])
    user_prompt=f.route.seen[-1][-1]['content']
    task_prompt=f.prep.seen[-1][-1]['content']
    assert all(corrected in prompt and '虫子' not in prompt and '那9级呢' in prompt for prompt in (user_prompt,task_prompt))
    assert '受控资料未列出 VIP8 的门槛' in task_prompt
    assert first['revision']['input_revision_id'] in two['snapshot']['input_revision_ids']
    stored=f.messages.get_by_ids(f.conv,[one['user_msg_id']])[0]
    assert stored['content']==SHORT
    assert f.index.records.get(stored['id'])['status']=='indexed'
    assert any(p['text']==corrected for p in f.index.vec.points.values())
    assert all('虫子' not in p['text'] for p in f.index.vec.points.values())
    f.index.records=MemoryRecordRepo()
    assert asyncio.run(f.index.backfill(f.messages,[f.conv]))['failed']==0
    assert all('虫子' not in p['text'] for p in f.index.vec.points.values())
    scope=MemoryScope(f.actor['id'],f.conv,999999,'next',None)
    tool=main._memory_tool()
    assert tool._recheck(scope,stored['id'])['content']==corrected
    by_revision=tool.quoted_views(scope,[stored['round_id']])[0]['messages'][0]
    by_raw=tool.quoted_views(scope,[stored['round_id']],original=True)[0]['messages'][0]
    assert (by_revision['text'],by_raw['text'])==(corrected,SHORT)
    assert by_revision['input_revision_id']==by_raw['input_revision_id']==first['revision']['input_revision_id']
    base='/api/kb/conversations/'+f.conv+'/messages/'+stored['id']
    for source,expected in [('raw',SHORT),('revision',corrected)]:
        assert f.client.get(base,params={'text_source':source,'input_revision_id':by_raw['input_revision_id']}).json()['message']['content']==expected
    assert f.client.get(base,params={'text_source':'revision','input_revision_id':'different'}).status_code==404
    changed,three=f.ask(SHORT,['核验消费'],{'mode':'edit','text':'核验消费'})
    binding=dict(input_revision_id=changed['revision']['input_revision_id'],effective_text='核验消费',raw_text=SHORT,user_msg_id=three['user_msg_id'])
    for version,valid in [('revision',True),('raw',False)]:
        data=historical()
        data['history_requirements'][0]['source'].update(quote='消费',text_source=version)
        models=FakeModels(default=json.dumps(data,ensure_ascii=False))
        job=TaskPreparer(models).prepare('核验消费',[],'knowledge_query',True,{'_input_source':binding})
        if valid:
            verified=asyncio.run(job)['history_requirements'][0]['source']
            assert verified['input_revision_id']==binding['input_revision_id'] and verified['message_id']==three['user_msg_id']
        else:
            with pytest.raises(TaskPrepError,match='.*') as failure:
                asyncio.run(job)
            assert failure.value.detail=='history_source_unproven'
    print('019 real SQL, controlled model',first['input_id'],one['round_id'],two['round_id'],changed['revision']['input_revision_id'])


def test_020_resolve_unique_amendment_and_clarify_ambiguous(flow):
    f=flow
    first,one=f.ask('提现限额与金币充值', ['提现限额','金币充值'])
    corrected,two=f.ask('我说的是积分余额，不是提现',['积分余额限额'])
    facts=main.inputs.read(corrected['input_id'])
    change=next(e['details'] for e in facts['events'] if e['kind']=='task_amended')
    assert change['task_id']=='T1' and change['prior_goal']=='提现限额' and change['corrected_goal']=='积分余额限额'
    assert change['target_exec_id']==one['round_id'] and change['target_revision_id']==first['revision']['input_revision_id']
    assert '积分余额限额' in f.prep.seen[-1][-1]['content']
    f.ask('它现在能用多少？',['积分余额限额'])
    assert '用户后来更正此回合的 T1' in f.route.seen[-1][-1]['content']
    assert '金币充值' in f.route.seen[-1][-1]['content']
    second,more=f.ask('提现手续费和提现到账时间分别怎么算',['提现手续费','提现到账时间'])
    count=sum(kind=='retrieve' for kind,_ in f.pipe.calls)
    ambiguous,end=f.ask('我说的是余额，不是提现',['余额'])
    assert end['biz_result']=='clarify' and sum(kind=='retrieve' for kind,_ in f.pipe.calls)==count
    assert all(e['kind']!='task_amended' for e in main.inputs.read(ambiguous['input_id'])['events'])
    assert f.messages.get_by_ids(f.conv,[one['user_msg_id']])[0]['content']==first['raw_text']
    print('020 single task',one['round_id'],change['task_id'],two['round_id'],'ambiguous',end['round_id'])


def test_021_regenerate_original_snapshot_without_rematching(flow,monkeypatch):
    f=flow
    prior,a=f.ask('VIP权益材料',['VIP权益材料'])
    first,one=f.ask(SHORT,['VIP等级8级需要充值多少美金'],{'mode':'confirm','choices':{'0':'recharge'}})
    later,three=f.ask('之后的问题',['之后的问题'])
    args={'conversation_id':f.conv,'op_type':'refresh','logical_round_id':one['logical_round_id'],
          'client_request_id':'one-refresh','input_protocol':1,'query':'不能被采用的外来语句'}
    f.prep.replies.append(_prep_json([_task('T1','VIP等级8级需要充值多少美金')]))
    from app import correction_detection
    monkeypatch.setattr(correction_detection,'detect',lambda *a,**k:pytest.fail('重新生成不能再检测'))
    refreshed=f.client.post('/api/kb/ask',json=args)
    assert refreshed.status_code==200,refreshed.text
    eid=refreshed.json()['exec_id']
    f.pipe.answer='受控重新生成的版本'
    after=f.run(eid)
    assert after['exec_state']=='completed' and after['user_msg_id']==one['user_msg_id']
    assert '虫子' not in f.route.seen[-1][-1]['content'] and '之后的问题' not in f.route.seen[-1][-1]['content']
    assert after['snapshot']['l1_msg_ids']==one['snapshot']['l1_msg_ids'] and after['snapshot']['snapshot_source']==one['round_id']
    assert f.client.post('/api/kb/ask',json=args).json()['exec_id']==eid
    history=f.client.get('/api/kb/conversations/'+f.conv+'/answer-history').json()
    msg=next(m for m in history['messages'] if m.get('logical_round_id')==one['logical_round_id'])
    assert [v['round_id'] for v in msg['versions']]==[one['round_id'],eid]
    assert [e['exec_id'] for e in main.inputs.read(first['input_id'])['executions']]==sorted([one['round_id'],eid])
    assert f.client.post('/api/kb/conversations/'+f.conv+'/clear').status_code==200
    assert f.client.post('/api/kb/ask',json=dict(args,client_request_id='after-clear')).status_code==404
    print('021 bound original',first['revision']['input_revision_id'],one['round_id'],eid)


@pytest.mark.parametrize('case,limit',[('full',None),('missing','missing_messages'),('no_ids','legacy_snapshot')])
def test_021_legacy_regeneration_keeps_cut_and_source(flow,case,limit):
    f=flow
    def seed(raw,answer):
        exec_id='legacy-'+uuid4().hex
        user=f.messages.append_user(f.conv,raw,uuid4().hex,exec_id,'send')
        resp=f.messages.append_assistant(f.conv,user,exec_id,answer,'complete')
        return user,resp
    early,answer=seed('较早的上下文','采用的旧正文')
    target,_=seed('原有的正式提问','当时的回答')
    late,_=seed('晚于该题的问题','晚于该题的回答')
    snap=({'l1_msg_ids':[[early['id'],answer['id'] if case=='full' else 'missing-message']]} if case!='no_ids' else {})
    with main.inputs.connect() as conn,conn.cursor() as cur:
        cur.execute("INSERT INTO qa_rounds(round_id,conv_id,created_at,updated_at,status,user_id,user_msg_id,logical_round_id,snapshot) "
                    "VALUES(%s,%s,NOW(),NOW(),'success',%s,%s,%s,%s)",
                    (target['exec_id'],f.conv,f.actor['id'],target['id'],target['round_id'],json.dumps(snap)))
    f.prep.replies.append(_prep_json([_task('T1',target['content'])]))
    res=f.client.post('/api/kb/ask',json={'input_protocol':1,'op_type':'refresh','logical_round_id':target['round_id'],
                    'conversation_id':f.conv,'client_request_id':'legacy-refresh','query':'伪造的客户端提问'})
    assert res.status_code==200 and 'event: done' in res.text,res.text
    exec_id=res.headers['X-KB-Execution']
    actual=main.logs.get_round(exec_id)
    assert actual['user_msg_id']==target['id'] and actual['original_query']=='原有的正式提问'
    assert actual['snapshot'].get('snapshot_limited')==limit
    assert ('较早的上下文' in f.route.seen[-1][-1]['content'])==(case!='missing')
    assert '晚于该题' not in f.route.seen[-1][-1]['content']
    assert len([m for m in f.messages.admin_messages(f.conv) if m['role']=='user'])==3
    assert main.inputs.current(f.actor['id'],f.conv) is None
    print('021 legacy',case,target['id'],exec_id,limit)


@pytest.mark.parametrize('action,manual,raw,expected,feature', [
    ('keep', None, SHORT, [SHORT], False),
    ('skip', None, SHORT, [SHORT], False),
    ('edit', 'VIP8不消费超过30美金可升级吗', SHORT, ['VIP8不消费超过30美金可升级吗'], False),
    ('original', None, 'VIP体验卷怎么领，'+SHORT, ['VIP体验卷怎么领', SHORT], False),
    ('mixed', None, SHORT+'，VIP9充值限额', [SHORT, 'VIP9充值限额'], True),
])
def test_022_declined_terms_at_retrieval_generate_and_check(flow, action, manual, raw, expected, feature):
    f = flow
    sent = []
    retrieve = f.pipe.retrieve
    async def capture(effective, query, features, cfg):
        sent.append((effective, query, list(features)))
        return await retrieve(effective, query, features, cfg)
    f.pipe.retrieve = capture
    f.pipe.rw = {'same_topic': False, 'rewrite_query': 'VIP8充值金额', 'named_feature_ids':['recharge']}
    if action=='edit':
        decision = {'mode':'edit','text':manual}
    elif action=='original':
        decision = {'mode':'original'}
    else:
        decision = {'mode':'confirm','choices':{'0':'keep' if action=='mixed' else action}}
    model_goals = [q.replace('虫子','充值').replace('体验卷','体验券') for q in expected]
    # A model that substitutes the coupon name as well cannot uniquely align the two clauses.
    if action=='original':
        model_goals[0] = expected[0]
    card,row = f.ask(raw,model_goals,decision)
    assert row['exec_state']=='completed' and len(sent)==1,(row.get('error_type'),row.get('biz_result'),sent)
    actual,query,features=sent[0]
    assert actual.splitlines()==expected and query==actual
    assert ('recharge' in features) == feature
    assert ('generate',actual) in f.pipe.calls and actual in f.checker.seen[0][-1]['content']
    assert len(card['revision']['decisions'])==len(card['spans'])
    print('022',action,[(d['ordinal'],d['action']) for d in card['revision']['decisions']],sent)


def test_019_unstarted_and_window_eviction(flow):
    from app.l1 import assemble_l1
    from tests.test_question_inputs import resolve_sample
    f = flow
    first,one = f.ask(SHORT,['VIP等级8级需要充值多少美金'],{'mode':'confirm','choices':{'0':'recharge'}})
    for suffix in ('取消标识','放弃标识','过期标识','未定稿标识'):
        raw = 'VIP8需要虫子多少美金，'+suffix if suffix!='放弃标识' else suffix
        card = send(f.client,f.conv,raw).json()
        if suffix=='过期标识':
            with main.inputs.connect() as conn, conn.cursor() as cur:
                cur.execute("UPDATE kb_qa_inputs SET expires_at=UTC_TIMESTAMP()-INTERVAL 1 SECOND WHERE input_id=%s",(card['input_id'],))
            assert main.inputs.restore(f.actor['id'], f.conv, card['input_id'])['state']=='expired'
        elif suffix!='未定稿标识':
            resolve_sample(f.client, card)
    for i in range(11):
        eid=uuid4().hex
        user=f.messages.append_user(f.conv,'旧消息'+str(i),uuid4().hex,eid,'send')
        f.messages.append_assistant(f.conv,user,eid,'旧回答'+str(i),'complete')
    rows=f.messages.business_rows(f.messages.effective_messages(f.conv))
    l1=assemble_l1(rows)
    assert len(l1['turns'])==10 and l1['reason']=='turn_limit'
    assert l1['turns'][0]['user']=='旧消息1' and l1['turns'][-1]['assistant']=='旧回答10'
    asyncio.run(f.index.backfill(f.messages,[f.conv]))
    scope=MemoryScope(f.actor['id'], f.conv, 999999, 'next', None)
    hits=asyncio.run(main._memory_tool().search(scope,[{'gap_id':'G1','query':'充值'}]))
    pool=[m['text'] for c in hits['items'][0]['candidates'] for m in c['messages']]
    assert first['revision']['effective_text'] in pool, hits
    assert not any('虫子' in p['text'] or '标识' in p['text'] for p in f.index.vec.points.values())


def test_023_exact_consumer_repair_and_execution_scoped_failure(flow):
    from app.pipeline import Pipeline
    from app.models_ext import ModelError
    from tests.test_m5_orchestration import _chk, _issue
    f = flow
    embedded=[]
    class Embed:
        async def embed(self, texts):
            embedded.extend(texts)
            if '故障用例' in texts[0]:
                raise ModelError('embed_fail','受控嵌入失败')
            return [[1.]]
    class Corpus:
        def hybrid_search(self, text, *args, **kwargs):
            assert text == embedded[-1]
            return [dict(path='a.md',chunk_id='c1')]
    f.pipe.retrieve=Pipeline(Corpus(),Embed(),lambda:{}).retrieve
    f.pipe.answer='A 渠道退款需要审核，审核通过后当天到账。'
    fixed='A 渠道退款需要审核。'
    f.checker.replies=[_chk('fail',[_issue('审核通过后当天到账')]),fixed,_chk('pass')]
    first,one=f.ask(SHORT,['VIP等级8级需要充值多少美金'],{'mode':'confirm','choices':{'0':'recharge'}})
    eid=one['round_id']
    rid=first['revision']['input_revision_id']
    published=main.lexicon.view()
    record=main.inputs.read(first['input_id'])
    original=record['executions'][0]
    assert original['input_revision_id']==rid
    facts=original['facts']
    assert facts['retrieval']['query_text']==embedded[0]
    assert facts['evidence_check']['repair_count']==1
    assert [r['check_status'] for r in facts['evidence_check']['rounds']]==['fail','pass']
    assert facts['evidence_check']['final_hash']==one['evidence_check']['final_hash']
    assert facts['delivery']==dict(adopted=True,assistant_msg_id=one['assistant_msg_id'],delivered=True,msg_save='saved',version_no=1)
    assert f.messages.get_by_ids(f.conv,[one['assistant_msg_id']])[0]['content']==fixed
    f.pipe.rw={'same_topic':False,'rewrite_query':'故障用例','named_feature_ids':['vip']}
    f.prep.replies.append(_prep_json([_task('T1','VIP8充值所需美元')]))
    refresh=f.client.post('/api/kb/ask',json=dict(conversation_id=f.conv,op_type='refresh',input_protocol=1,
                        logical_round_id=one['logical_round_id'],client_request_id='another',query='非有效输入')).json()
    two=f.run(refresh['exec_id'])
    record2=main.inputs.read(first['input_id'])
    second=next(e for e in record2['executions'] if e['exec_id']==refresh['exec_id'])
    assert second['input_revision_id']==rid and two['error_type']=='retrieve_fail'
    assert embedded[0]!=embedded[1] and second['facts']['retrieval']['query_text']==embedded[1]
    assert not second['facts']['delivery']['adopted'] and second['facts']['delivery']['version_no']==2
    assert record['revisions']==record2['revisions'] and published==main.lexicon.view()
    url='/api/kb/admin/conversations/'+f.conv+'/inputs/'+first['input_id']
    for perms in (['对话审计','问答明细'],['问答明细']):
        f.auth.set_custom_role_perms(f.role['id'],perms)
        detail=f.client.get('/api/kb/rounds/'+eid)
        assert detail.status_code==200,detail.text
        assert detail.json()['input_execution']['facts']==facts and '虫子' not in detail.text
        audit=f.client.get(url)
        assert audit.status_code==(200 if '对话审计' in perms else 403)
        if audit.status_code==200:
            assert audit.json()['raw_text']==SHORT and len(audit.json()['executions'])==2
    f.auth.set_custom_role_perms(f.role['id'],['知识问答'])
    f.route.replies=[ModelError('route_error','受控路由失败')]
    before=len(embedded)
    blocked,third=f.ask('只测路由失败',['只测路由失败'])
    assert len(embedded)==before and main.inputs.read(blocked['input_id'])['executions'][0]['facts']['retrieval']=={'state':'not_reached'}
    waiting=send(f.client,f.conv,SHORT).json()
    assert not main.inputs.read(waiting['input_id'])['executions']
    print('023',rid,eid,refresh['exec_id'],third['round_id'],'real embedding arguments',embedded)


def test_024_notices_use_revision_and_are_separate_from_answer(flow):
    from app.models_ext import ModelError
    f=flow
    raw='VIP体验卷怎么领'
    effective='VIP体验券怎么领'
    f.route.replies=[ModelError('route_error','受控路由失败')]
    card,one=f.ask(raw,[effective])
    eid=one['round_id']
    assert card['correction_notice']==f'已自动修正，将「VIP体验卷」改为「VIP体验券」。本次按「{effective}」理解。'
    history=f.client.get('/api/kb/conversations/'+f.conv+'/answer-history').json()['messages']
    answer=history[1]
    assert history[0]['text']==raw and answer['correctionNotice']==card['correction_notice']
    assert answer['versions'][0]['correctionNotice']==card['correction_notice']
    assert answer['role']=='system' and '自动修正' not in answer['text']
    assert f.client.get('/api/kb/rounds/'+eid+'/status').json()['correction_notice']==card['correction_notice']
    f.auth.set_custom_role_perms(f.role['id'],['问答明细'])
    detail=f.client.get('/api/kb/rounds/'+eid)
    assert detail.status_code==200 and 'VIP体验卷' not in detail.text and '已自动修正' not in detail.text
    assert all('自动修正' not in row['text'] and 'VIP体验卷' not in row['text'] for row in f.index.vec.points.values())
