# -*- coding: utf-8 -*-
from copy import deepcopy
from app.request_ledger import RequestLedger, config_binding
from app.config_store import _defaults
from app import settings
from tests.test_m2_exec_versions import FakeLogs


def record(rid='request1',total=5):
    return {'ver':'llm-request-v1','request_id':rid,'usage':{'input_tokens':3,'output_tokens':2,'total_tokens':total},
            'usage_status':'complete','response_model':'provider-model','state':'succeeded'}


def ledger(logs=None,purged=lambda:False):
    logs=logs or FakeLogs();logs.insert_running({'round_id':'exec1','conv_id':'conv1'})
    return RequestLedger('exec1','conv1',logs,purged,config_binding(dict(_defaults(),_package_id='package-a'))),logs


def test_requests_shared_identity_and_attempts_persist_once_and_reopen():
    l,logs=ledger();l.identity('question1','user1');l.step('task_prep',[],preparation=True)
    l.record(record());l.bind_tasks(['T1','T2']);l.record(record())
    l.step('generate',['T2']);l.record(record('request2'))
    l.record(record('request3')) # actual compatibility attempt, same logical step
    got=deepcopy(logs.get_round('exec1')['llm_requests'])
    assert [r['request_id'] for r in got['requests']]==['request1','request2','request3']
    assert got['requests'][0]['task_ids']==['T1','T2'] and got['requests'][0]['relation']=='execution_preparation'
    assert got['requests'][1]['task_ids']==['T2'] and got['requests'][1]['step_id']==got['requests'][2]['step_id']
    assert got['identity']=={'exec_id':'exec1','conv_id':'conv1','logical_round_id':'question1','user_msg_id':'user1'}
    assert got['coverage']=='in_progress'
    assert l.finish('completed')['coverage']=='complete'
    l.step('check',['T2']);l.record(record('late'))
    assert len(l.snapshot()['requests'])==3


def test_bound_package_prompt_and_schema_are_frozen_no_current_refill(monkeypatch):
    accepted=dict(_defaults(),_package_id='bound-a',prompts={'task_prep':'customized original'})
    bound=config_binding(accepted)
    accepted['prompts']['task_prep']='edited later'
    monkeypatch.setattr(settings,'TASK_PREP_PROMPT','new default')
    assert bound['package_id']=='bound-a' and bound['schemas']['task_prep']=='task-prep-v2'
    assert bound['prompt_sha256']['task_prep']!=config_binding(accepted)['prompt_sha256']['task_prep']
    assert 'customized original' not in str(bound) and bound['package_sha256']


def test_purge_and_close_prevent_late_writes_and_failure_keeps_known_lower_bound():
    flag={'purged':False};l,logs=ledger(purged=lambda:flag['purged'])
    l.step('check',['T1']);l.record(record());flag['purged']=True;logs.delete_conv('conv1')
    l.record(record('late'));l.finish('cancelled')
    assert logs.rows=={}
    l,logs=ledger();l.step('generate',['T1']);l.record(record())
    logs.update_round=lambda *_:False
    l.record(dict(record('request2'),usage_status='partial',usage={'input_tokens':3,'output_tokens':None,'total_tokens':None}))
    assert len(l.snapshot()['requests'])==2 and l.snapshot()['persistence']=='partial'
    assert len(logs.get_round('exec1')['llm_requests']['requests'])==1


def test_new_fields_are_written_and_decoded_but_old_rows_stay_unknown():
    from app.logs import RUNTIME_COLUMNS,LogStore,sanitize_runtime_fields
    assert dict(RUNTIME_COLUMNS)['llm_requests']=='JSON NULL'
    b=config_binding(dict(_defaults(),_package_id='pack1'))
    got=sanitize_runtime_fields({'config_package_id':'pack1','config_binding':b,'llm_requests':{'requests':[record()]}})
    assert got['config_package_id']=='pack1'
    row=LogStore._decode(got)
    assert row['config_binding']['package_id']=='pack1' and row['llm_requests']['requests'][0]['request_id']=='request1'
    assert LogStore._decode({'round_id':'old'}).get('config_binding') is None

from tests.test_m5_orchestration import env, _router_json, _prep_json, _task, _gap, _events, FakePipeline  # noqa:F401


def test_actual_http_flow_binds_shared_preparation_reduced_scope_and_refresh_identity(env,monkeypatch):
    import json,httpx
    from app import main
    from app.models_ext import ModelClients
    from app.router import ConversationRouter
    from app.tasks import TaskPreparer
    from app.evidence import EvidenceChecker
    from app.pipeline import Pipeline
    from test_llm_usage import Lines
    actual=ModelClients();pipe=FakePipeline();base=Pipeline(None,actual,lambda:{})
    pipe.rewrite=base.rewrite;pipe.stream_answer=base.stream_answer
    monkeypatch.setattr(main,'models',actual);monkeypatch.setattr(main,'router',ConversationRouter(actual))
    monkeypatch.setattr(main,'task_preparer',TaskPreparer(actual));monkeypatch.setattr(main,'pipeline',pipe)
    monkeypatch.setattr(main,'evidence_checker',EvidenceChecker(actual));monkeypatch.setattr(settings,'DEEPSEEK_API_KEY','test-only')
    request_payloads=[]
    responses=[_router_json('knowledge_query',False),_prep_json([
        _task('T1','查退款',gap_ids=['G1']),_task('T2','解释VIP规则')],gaps=[_gap('G1',['T1'],clue='缺少渠道')]),
        json.dumps({'schema_version':'rewrite-v4','status':'ready','query_task_ids':['T2'],'standalone_query':'VIP规则','same_topic':False,
                    'named_feature_ids':[],'response_constraint':'','missing_context':[],'confidence':0.9}),
        '好的。',json.dumps({'check_status':'pass','issues':[],'conflict':False})]
    def handler(req):
        payload=json.loads(req.content);request_payloads.append(payload);content=responses.pop(0)
        usage={'prompt_tokens':10,'completion_tokens':2,'total_tokens':12}
        if payload['stream']:
            return httpx.Response(200,stream=Lines([{'id':'stream-request','model':'real-response-model','choices':[{'delta':{'content':content}}]},
                                                  {'usage':usage,'choices':[]},'[DONE]']))
        return httpx.Response(200,json={'id':'server-'+str(len(request_payloads)),'model':'real-response-model','usage':usage,
                                       'choices':[{'message':{'content':content}}]})
    original=httpx.AsyncClient
    monkeypatch.setattr('app.models_ext.httpx.AsyncClient',lambda **kw:original(transport=httpx.MockTransport(handler),**kw))
    cid=env['client'].post('/api/kb/conversations',json={'title':'usage fixture'}).json()['id']
    for i in (1,2):
        if i==2:responses.extend([_router_json('ack',False)])
        body={'conversation_id':cid,'round_id':'http-flow-'+str(i),'query':'查退款，解释VIP规则'}
        if i==2:body.update(op_type='refresh',logical_round_id=logical)
        response=env['client'].post('/api/kb/ask',json=body)
        events=_events(response.text)
        completed=[d for e,d in events if e=='done']
        assert completed, response.text
        done=completed[-1]
        row=env['logs'].get_round(body['round_id']);usage=row['llm_requests']
        assert usage['coverage']=='complete' and usage['identity']['exec_id']==body['round_id']
        if i==1:
            logical=done['logical_round_id'];ids=[r['request_id'] for r in usage['requests']]
            assert [r['stage'] for r in usage['requests']]==['router','task_prep','rewrite','generate','check']
            assert [r['task_ids'] for r in usage['requests']]==[['T1','T2'],['T1','T2'],['T2'],['T2'],['T2']]
            assert all(r['usage']['total_tokens']==12 and r['response_model']=='real-response-model' for r in usage['requests'])
            assert row['config_binding']['package_id']==row['config_package_id']
        else:
            assert usage['identity']['logical_round_id']==logical
            assert len(usage['requests'])==1 and usage['requests'][0]['request_id'] not in ids
    assert not responses and len(request_payloads)==6


def test_failed_actual_http_without_saved_answer_keeps_request_and_question(env,monkeypatch):
    import httpx
    from app import main
    from app.models_ext import ModelClients
    from app.router import ConversationRouter
    actual=ModelClients();monkeypatch.setattr(main,'router',ConversationRouter(actual))
    monkeypatch.setattr(settings,'DEEPSEEK_API_KEY','test-only');monkeypatch.setattr(main,'SAVE_RETRY_DELAYS',())
    monkeypatch.setattr(main.msgs,'append_assistant',lambda *a,**k:(_ for _ in ()).throw(OSError('controlled message failure')))
    original=httpx.AsyncClient
    monkeypatch.setattr('app.models_ext.httpx.AsyncClient',lambda **kw:original(transport=httpx.MockTransport(lambda r:httpx.Response(503,
        json={'model':'failure-model','usage':{'prompt_tokens':7,'completion_tokens':0,'total_tokens':7}})),**kw))
    cid=env['client'].post('/api/kb/conversations',json={'title':'failed fixture'}).json()['id']
    response=env['client'].post('/api/kb/ask',json={'conversation_id':cid,'round_id':'failed-http','query':'VIP规则'})
    assert any(e=='error' for e,d in _events(response.text))
    row=env['logs'].get_round('failed-http');requests=row['llm_requests']['requests']
    assert row['msg_save']=='failed' and row['assistant_msg_id'] is None
    assert row['user_msg_id'] and row['logical_round_id'] and row['exec_state']=='failed'
    assert len(requests)==1 and requests[0]['stage']=='router' and requests[0]['usage']['total_tokens']==7
    assert requests[0]['state']=='failed' and row['llm_requests']['coverage']=='complete'


def test_flow_cancellation_keeps_actual_request_with_unknown_usage_and_does_not_restart(env,monkeypatch):
    import asyncio,json,httpx
    from fastapi import Request
    from app import main
    from app.models_ext import ModelClients
    from app.router import ConversationRouter
    class Slow(httpx.AsyncByteStream):
        async def __aiter__(self):
            await asyncio.sleep(100)
            yield b'{}'
    attempts={'count':0}
    def handler(req):
        attempts['count']+=1
        return httpx.Response(200,stream=Slow())
    actual=ModelClients();monkeypatch.setattr(main,'router',ConversationRouter(actual));monkeypatch.setattr(settings,'DEEPSEEK_API_KEY','test-only')
    original=httpx.AsyncClient
    monkeypatch.setattr('app.models_ext.httpx.AsyncClient',lambda **kw:original(transport=httpx.MockTransport(handler),**kw))
    cid=env['client'].post('/api/kb/conversations',json={'title':'cancel fixture'}).json()['id']
    req=Request({'type':'http','headers':[]});req.state.account={'id':main.auth.repo.get_account_by_username('alice')['id']}
    run={}
    async def consume():
        async for _ in main._ask_flow(req,{'conversation_id':cid,'round_id':'cancel-http','query':'VIP规则'},run):pass
    async def stop():
        with __import__('pytest').raises(asyncio.TimeoutError):await asyncio.wait_for(consume(),timeout=.05)
    asyncio.run(stop())
    row=env['logs'].get_round('cancel-http');requests=row['llm_requests']['requests']
    assert len(requests)==1 and attempts['count']==1
    assert requests[0]['state']=='cancelled' and requests[0]['usage']['total_tokens'] is None
    assert requests[0]['missing_reason']=='cancelled' and row['llm_requests']['coverage']=='partial'
    assert row['runtime_save']=='partial' and row.get('assistant_msg_id') is None
