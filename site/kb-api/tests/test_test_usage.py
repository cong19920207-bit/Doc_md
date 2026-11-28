# -*- coding: utf-8 -*-
"""CHK16: actual HTTP boundary facts in isolated persisted test execution."""
import asyncio,json
from copy import deepcopy
from pathlib import Path
import httpx,pytest
from app import main,settings
from app.admin_test_runtime import execute
from app.models_ext import ModelClients
from app.test_runs import TestBook as Book
from app.usage_query import summarize_usage,test_usage_sources as usage_sources
from app.config_store import ConfigStore
from app.prompt_compatibility import build_candidate
from test_llm_usage import Lines
from test_task_check import prep,task


def configure(monkeypatch,tmp_path,handler):
    monkeypatch.setattr(settings,'DEEPSEEK_API_KEY','test-only')
    actual=ModelClients(); original=httpx.AsyncClient
    monkeypatch.setattr('app.models_ext.httpx.AsyncClient',lambda **kw:original(transport=httpx.MockTransport(handler),**kw))
    async def embed(texts):return [[1.,0.] for _ in texts]
    async def rerank(query,documents,top_n):return list(range(min(top_n,len(documents))))
    monkeypatch.setattr(actual,'embed',embed);monkeypatch.setattr(actual,'rerank',rerank)
    store=ConfigStore(tmp_path/'config.json');store.save_draft(build_candidate(store.accept_config()),0)
    book=Book(tmp_path/'book.json')
    book.bind_executor(lambda row:execute(row,actual,None,main._ask_flow))
    return book,store.test_config()


def ordinary(content,usage=True):
    body={'id':'provider-id','model':'response-model','choices':[{'message':{'content':content}}]}
    if usage:body['usage']={'prompt_tokens':10,'completion_tokens':2,'total_tokens':12}
    return httpx.Response(200,json=body)


def test_single_http_persist_reopen_unknown_and_exact_binding(monkeypatch,tmp_path):
    calls=[]
    def handler(req):calls.append(req);return ordinary(json.dumps(prep()),usage=False)
    book,cfg=configure(monkeypatch,tmp_path,handler)
    async def go():
        row=book.start({'input':'解释VIP','slot':'task_prep'},'debug-actor',cfg)
        await asyncio.gather(*list(book._tasks));return book.get(row['id'])
    row=asyncio.run(go());reopened=Book(book.path).get(row['id'])
    assert row==reopened and row['status']=='done'
    facts=row['execution_facts'];ledger=facts['llm_requests']
    assert ledger['domain']=='test' and ledger['coverage']=='complete'
    assert ledger['identity']['exec_id']==facts['round_id']
    assert ledger['identity']['logical_round_id'] and ledger['identity']['user_msg_id']
    assert len(ledger['requests'])==1 and ledger['requests'][0]['task_ids']==['T1']
    assert ledger['requests'][0]['stage']=='task_prep' and ledger['requests'][0]['usage']['total_tokens'] is None
    assert ledger['requests'][0]['response_model']=='response-model'
    assert row['usage']['estimated_tokens']>0 and row['usage']['actual_tokens'] is None
    assert facts['config_binding']['draft_rev']==cfg['draft_rev']
    assert facts['config_binding']['protocol_bundle_sha256']
    assert facts['task_check']['final'] is None # isolated prep is not completed answer
    summary=summarize_usage(usage_sources([row]),domain='test')
    assert summary['request_count']==1 and summary['known_subtotal']['total_tokens'] is None
    assert summarize_usage(usage_sources([row]))['request_count']==0
    assert len(calls)==1


def test_chain_http_actual_stages_and_reduced_task_scope_without_production_write(monkeypatch,tmp_path):
    replies=[json.dumps({'route':'knowledge_query','requires_history':False,'confidence':1,'reason':'查询'}),
             json.dumps(prep([task('T1','解释VIP')],response_constraint='短句')),
             json.dumps({'schema_version':'rewrite-v4','query_task_ids':['T1'],'status':'ready','standalone_query':'解释VIP',
                'response_constraint':'短句','missing_context':[],'confidence':1,'named_feature_ids':[],'same_topic':False}),
             '合成资料：VIP是付费身份。',json.dumps({'check_status':'pass','issues':[],'conflict':False})]
    def handler(req):
        content=replies.pop(0)
        if json.loads(req.content)['stream']:
            return httpx.Response(200,stream=Lines([{'model':'stream-model','choices':[{'delta':{'content':content}}]},
                {'usage':{'prompt_tokens':10,'completion_tokens':2,'total_tokens':12},'choices':[]},'[DONE]']))
        return ordinary(content)
    book,cfg=configure(monkeypatch,tmp_path,handler)
    before=deepcopy(main.msgs.repo.__dict__)
    source_writes=[]
    monkeypatch.setattr(main.logs,'insert_running',lambda *a:source_writes.append(('insert',a)))
    monkeypatch.setattr(main.logs,'update_round',lambda *a:source_writes.append(('update',a)))
    async def go():
        row=book.start({'input':'解释VIP','mode':'chain','materials':[{'content':'VIP是付费身份。','feature_id':'vip'}]},'debug-actor',cfg)
        await asyncio.gather(*list(book._tasks));return book.get(row['id'])
    row=asyncio.run(go());assert row['status']=='done',row.get('error')
    facts=row['execution_facts'];requests=facts['llm_requests']['requests']
    assert [r['stage'] for r in requests]==['router','task_prep','rewrite','generate','check']
    assert [r['task_ids'] for r in requests]==[['T1']]*5
    assert requests[3]['stream_done'] is True
    assert facts['task_check']['final']['completed_task_ids']==['T1']
    assert all(r['usage']['total_tokens']==12 for r in requests)
    assert summarize_usage(usage_sources([row]),domain='test')['known_subtotal']['total_tokens']==60
    assert before==main.msgs.repo.__dict__ and source_writes==[]
    assert row['production_write'] is False and row['knowledge_mode']=='synthetic_fixture'
    assert not replies


@pytest.mark.parametrize('stop',['timeout','cancel'])
def test_stopped_chain_persists_known_and_unknown_without_replay(monkeypatch,tmp_path,stop):
    calls=[]
    class Slow(httpx.AsyncByteStream):
        async def __aiter__(self):
            await asyncio.sleep(10);yield b'{}'
    def handler(req):
        calls.append(req)
        if len(calls)==1:return ordinary(json.dumps({'route':'knowledge_query','requires_history':False,'confidence':1,'reason':'查询'}))
        return httpx.Response(200,stream=Slow())
    book,cfg=configure(monkeypatch,tmp_path,handler)
    async def go():
        row=book.start({'input':'解释VIP','mode':'chain'},'debug-actor',cfg)
        while len(calls)<2:await asyncio.sleep(.005)
        if stop=='cancel':book.cancel(row['id'])
        await asyncio.gather(*list(book._tasks),return_exceptions=True)
        return book.get(row['id'])
    # Isolated test accepts a valid one-second deadline within existing bounds.
    cfg['test_budget']['timeout_seconds']=1
    row=asyncio.run(go());assert row['status']==('cancelled' if stop=='cancel' else 'failed')
    assert row['passed'] is False
    persisted=Book(book.path).get(row['id']);requests=persisted['execution_facts']['llm_requests']['requests']
    assert len(calls)==2 and len(requests)==2
    assert requests[0]['usage']['total_tokens']==12 and requests[1]['usage']['total_tokens'] is None
    assert requests[1]['state']=='cancelled'
    assert persisted['execution_facts']['llm_requests']['coverage']=='partial'
    summary=summarize_usage(usage_sources([persisted]),domain='test')
    assert summary['known_subtotal']['total_tokens']==12 and summary['status']=='partial'


def test_compare_separates_material_and_exact_configuration(monkeypatch,tmp_path):
    book,cfg=configure(monkeypatch,tmp_path,lambda req:ordinary(json.dumps({'route':'ack','requires_history':False,'confidence':1,'reason':'确认'})))
    async def go():
        left=book.start({'input':'谢谢','materials':[{'content':'A'}]},'actor',cfg)
        other=deepcopy(cfg);other['temperature']=.5
        right=book.start({'input':'谢谢','materials':[{'content':'B'}]},'actor',other)
        await asyncio.gather(*list(book._tasks));return book.compare(left['id'],right['id'])
    result=asyncio.run(go())
    assert result['same_input'] is True and result['same_source'] is True
    assert result['same_materials'] is False and result['same_config'] is False
    assert result['left']['actual_usage']['request_count']==1
    assert result['right']['actual_usage']['request_count']==1


def test_source_revocation_during_call_cannot_restore_persisted_body_or_facts(monkeypatch,tmp_path):
    source={'messages':[{'id':'selected','conv_id':'original','seq':1,'round_seq':1,'round_id':'old-r','exec_id':'old-e',
                         'role':'user','content':'PRIVATE_SELECTED_SOURCE','created_at':'2026-10-01T00:00:00'}],
            'owner':'original-owner','hidden_at':None,'clear_seq':0}
    def handler(req):
        source['clear_seq']=1
        return ordinary(json.dumps({'route':'ack','requires_history':False,'confidence':1,'reason':'确认'}))
    book,cfg=configure(monkeypatch,tmp_path,handler);book.bind_sources(lambda cid:source)
    async def go():
        row=book.start({'input':'谢谢','conv_id':'original','message_ids':['selected']},'other-authorized-debugger',cfg)
        await asyncio.gather(*list(book._tasks));return book.get(row['id'])
    row=asyncio.run(go());reopened=Book(book.path).get(row['id'])
    assert row['snapshot']['messages']==[] and row['execution_facts']=={}
    assert row['rendered']==[] and row['passed'] is False
    assert 'PRIVATE_SELECTED_SOURCE' not in book.path.read_text()
    assert reopened['execution_facts']=={} and reopened['snapshot']['void']=='来源已清空'


def test_fact_persistence_failure_never_becomes_passed(monkeypatch,tmp_path):
    book,cfg=configure(monkeypatch,tmp_path,lambda req:ordinary(json.dumps({'route':'ack','requires_history':False,'confidence':1,'reason':'确认'})))
    case=book.add_case({'input':'谢谢','critical':True,'assertions':{'route':'ack'}})
    original=book.save
    def failed_save():
        if any(r.get('execution_facts',{}).get('llm_requests',{}).get('requests') for r in book.runs.values()):
            raise OSError('controlled atomic-save failure')
        original()
    monkeypatch.setattr(book,'save',failed_save)
    async def go():
        row=book.start({'case_id':case['id']},'actor',cfg)
        await asyncio.gather(*list(book._tasks));return book.get(row['id'])
    row=asyncio.run(go())
    assert row['passed'] is False and row['facts_persistence_failed'] is True
    assert row['status']=='failed'
    assert book.gate(cfg['draft_rev'])[0] is not None


def test_cancel_queued_before_start_is_persisted_and_issues_no_http(monkeypatch,tmp_path):
    calls=[]
    book,cfg=configure(monkeypatch,tmp_path,lambda req:calls.append(req))
    async def go():
        row=book.start({'input':'谢谢'},'actor',cfg)
        assert book.cancel(row['id']) is True
        await asyncio.gather(*list(book._tasks),return_exceptions=True)
        return book.get(row['id'])
    row=asyncio.run(go());assert row['status']=='cancelled' and row['passed'] is False
    assert not calls and Book(book.path).get(row['id'])['status']=='cancelled'
