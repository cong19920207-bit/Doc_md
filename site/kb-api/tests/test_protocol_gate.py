# -*- coding: utf-8 -*-
"""CHK17: assertions and exact-revision gate, synthetic persisted fixtures only."""
import asyncio,json
from copy import deepcopy
import pytest
from app import settings
from app.config_store import ConfigStore,ConfigConflict
from app.prompt_compatibility import build_candidate,freeze_candidate
from app.test_runs import TestBook as Book,TestError,fingerprint
from app.request_ledger import config_binding
from test_task_check import prep,task


def fixture(tmp_path,assertions=None):
    store=ConfigStore(tmp_path/'cfg.json');store.save_draft(build_candidate(store.accept_config()),0)
    cfg=store.test_config();book=Book(tmp_path/'book.json')
    case=book.add_case({'input':'解释VIP，避免重复','critical':True,'slot':'task_prep',
        'assertions':assertions or {'schema_ok':True,'task_expectations':[{'task_id':'T1','goal_contains':'VIP','target_kind':'none'}],
        'history_requirements':[],'response_constraint_contains':'重复'}})
    binding=config_binding(cfg);body=prep([task('T1','解释VIP',constraints=['避免重复'])],response_constraint='避免重复')
    row={'id':'run-1','actor':'test-actor','case_id':case['id'],'case_version':case['version'],'input':case['input'],
         'mode':'slot','slot':'task_prep','assertions':case['assertions'],'status':'done','passed':True,'schema_ok':True,
         'config':cfg,'config_hash':fingerprint(cfg),'against_rev':cfg['draft_rev'],'stale':False,'simulated':False,
         'snapshot':{'messages':[],'hash':fingerprint([])},'materials':[],'usage':{'calls':1,'estimated_tokens':10},
         'output':json.dumps(body,ensure_ascii=False),'result':body,'covered_slots':['task_prep'],
         'execution_facts':{'round_id':'exec-1','conv_id':'test-conv','config_binding':binding,
            'llm_requests':{'ver':'llm-requests-v1','domain':'test','coverage':'complete','persistence':'saved',
                'identity':{'exec_id':'exec-1','conv_id':'test-conv','logical_round_id':'run-1','user_msg_id':'run-1:input'},
                'requests':[{'request_id':'observed-1','state':'succeeded','http_status':200,'provider':'controlled.invalid',
                    'started_at':'2026-10-09T01:00:00','ended_at':'2026-10-09T01:00:01','stage':'task_prep',
                    'step_id':'exec-1:1','schema':'task-prep-v2','prompt_sha256':binding['prompt_sha256']['task_prep'],'task_ids':['T1']}]}},
         'production_write':False}
    book.runs[row['id']]=row;book.save();return book,store,row


def test_structured_assertions_are_server_evaluated_and_persisted(tmp_path):
    book,store,row=fixture(tmp_path)
    async def execute(_):return {k:deepcopy(v) for k,v in row.items() if k not in ('id','case_id','case_version','input')}
    book.bind_executor(execute)
    async def go():
        accepted=book.start({'case_id':row['case_id']},'test-actor',store.test_config())
        await asyncio.gather(*list(book._tasks));return book.get(accepted['id'])
    result=asyncio.run(go());assert result['passed'] is True
    assert all(result['assertion_results'].values())
    assert Book(book.path).get(result['id'])['assertion_results']==result['assertion_results']


@pytest.mark.parametrize('change',['simulated','flag_only','wrong_case_version','wrong_assertions','wrong_result','wrong_config','wrong_binding','partial','no_http','wrong_prompt','duplicate_id','budget','config_preview'])
def test_gate_rejects_unqualified_evidence_even_with_passed_true(tmp_path,change):
    book,store,row=fixture(tmp_path,{'schema_ok':True})
    if change=='config_preview':row['purpose']='config_preview'
    elif change=='simulated':row['simulated']=True
    elif change=='flag_only':row.update(output='bad-json',result={},schema_ok=True)
    elif change=='wrong_case_version':row['case_version']='old-version'
    elif change=='wrong_assertions':row['assertions']={'contains':'anything'}
    elif change=='wrong_result':row['schema_ok']=False;row['output']='{}'
    elif change=='wrong_config':row['config_hash']='other'
    elif change=='wrong_binding':row['execution_facts']['config_binding']['draft_rev']=99
    elif change=='partial':row['execution_facts']['llm_requests']['coverage']='partial'
    elif change=='no_http':row['execution_facts']['llm_requests']['requests']=[]
    elif change=='wrong_prompt':row['execution_facts']['llm_requests']['requests'][0]['prompt_sha256']='other'
    elif change=='duplicate_id':row['execution_facts']['llm_requests']['requests']*=2
    elif change=='budget':row['usage']['calls']=row['config']['test_budget']['calls']+1
    assert book.gate(store.draft_rev)[0] is not None


def test_route_alone_cannot_cover_new_protocol_and_consumers(tmp_path):
    book,store,row=fixture(tmp_path,{'schema_ok':True})
    # A valid isolated parse is not a semantic assertion about the changed protocol.
    assert book.gate(store.draft_rev)[0] is None
    blocked,_=book.gate(store.draft_rev,store.test_config(),store._package_body())
    assert blocked and '协议' in blocked


def test_case_materials_are_immutable_and_part_of_case_version(tmp_path):
    book=Book(tmp_path/'book.json');material=[{'content':'公开合成规则'}]
    case=book.add_case({'input':'谢谢','assertions':{'route':'ack'},'materials':material})
    other=book.add_case({'input':'谢谢','assertions':{'route':'ack'},'materials':[{'content':'另一公开规则'}]})
    assert case['version']!=other['version'] and case['materials']==material
    cfg=ConfigStore(tmp_path/'cfg.json').test_config()
    book.bind_executor(lambda _:None)
    async def go():
        with pytest.raises(TestError):book.start({'case_id':case['id'],'materials':[{'content':'改材料'}]},'actor',cfg)
    asyncio.run(go())


def test_source_message_change_invalidates_gate_and_redacts_copy(tmp_path):
    book,store,row=fixture(tmp_path,{'schema_ok':True})
    source={'owner':'owner','clear_seq':0,'messages':[{'id':'old-answer','content':'公开合成旧版本'}]}
    book.bind_sources(lambda _:source);row['source_conv']='source';row['snapshot']=book._copy_source('source',['old-answer'])
    assert book.gate(store.draft_rev)[0] is None
    source['messages'][0]['content']='公开合成更正版本'
    assert book.gate(store.draft_rev)[0] is not None
    assert book.get(row['id'])['execution_facts']=={} and book.get(row['id'])['output']==''


@pytest.mark.parametrize('assertions',[{'task_expectations':'bad'},{'query_task_ids':[1]},{'history_references':[{'message_id':'only'}]},
 {'consumer_task_ids':{'invented':['T1']}},{'response_constraint_contains':''}])
def test_invalid_structured_assertions_are_rejected(tmp_path,assertions):
    with pytest.raises(TestError):Book(tmp_path/'book.json').add_case({'input':'test','assertions':assertions})


def qualified_current_protocol(tmp_path):
    book,store,row=fixture(tmp_path,{'schema_ok':True})
    # Controlled unit fixture for a previously declared, unchanged protocol.
    store.extra.update(prompts=deepcopy(row['config']['prompts']),protocol_bundle=deepcopy(row['config']['protocol_bundle']))
    store.packages[store.package_id]=store._package_body();store.save()
    store.release_gate=book.gate
    assert book.gate(store.draft_rev,store.test_config(),store._package_body())[0] is None
    return book,store,row


def fixed_temperature_evidence(book, store, template):
    """Controlled persisted unit fixtures for the new fixed-suite requirements."""
    from app.config_test_plan import build_plan
    from app.config_store import enabled_texts
    cfg = store.test_config()
    plan = build_plan(book, cfg, store._package_body())
    for case in plan['cases']:
        if not case.get('fixed'):
            continue
        row = deepcopy(template)
        row.update(id=case['id'] + '-run', case_id=case['id'], case_version=case['version'],
                   input=case['input'], mode=case['mode'], slot=case['slot'], materials=case['materials'],
                   assertions=case['assertions'], purpose='config_suite', plan_id=plan['plan_id'],
                   config=cfg, config_hash=fingerprint(cfg), against_rev=cfg['draft_rev'],
                   output=enabled_texts(cfg, 'ack')[0], route='ack')
        row['execution_facts']['config_binding'] = config_binding(cfg)
        request = row['execution_facts']['llm_requests']['requests'][0]
        request.update(stage='router', schema='router-v1', prompt_sha256=config_binding(cfg)['prompt_sha256']['router'])
        # Use the runtime's declared schema identity, not a test-invented alias.
        request['schema'] = config_binding(cfg)['schemas']['router']
        book.runs[row['id']] = row


def test_qualified_publish_write_failure_is_atomic_and_retry_is_idempotent(tmp_path,monkeypatch):
    book,store,row=qualified_current_protocol(tmp_path)
    before=store._state();disk=store.path.read_bytes();original=store.save
    monkeypatch.setattr(store,'save',lambda:(_ for _ in ()).throw(OSError('disk failure')))
    with pytest.raises(OSError):store.publish(store.draft_rev,'same-write','controlled unit test')
    assert store._state()==before and store.path.read_bytes()==disk and not store.publish_ops
    monkeypatch.setattr(store,'save',original)
    accepted_binding=deepcopy(row['execution_facts']['config_binding'])
    published=store.publish(store.draft_rev,'same-write','controlled unit test')
    assert store.publish(store.draft_rev,'same-write','retry')==published
    assert len(store.history)==1 and row['execution_facts']['config_binding']==accepted_binding
    assert ConfigStore(store.path).package_id==published['package_id']
    with pytest.raises(ConfigConflict):store.publish(store.draft_rev+1,'same-write','wrong revision')


def test_rollback_uses_only_prepared_tested_revision_without_inventing_another_revision(tmp_path):
    book,store,row=qualified_current_protocol(tmp_path)
    first=store.publish(1,'first','controlled unit test')['package_id']
    prior=store.accept_config();store.save_draft({'temperature':.3},1)
    cfg=store.test_config();row['config']=deepcopy(cfg);row['config_hash']=fingerprint(cfg);row['against_rev']=2
    row['execution_facts']['config_binding']=config_binding(cfg)
    fixed_temperature_evidence(book,store,row)
    second=store.publish(2,'second','controlled unit test')['package_id']
    before=store._state()
    with pytest.raises(ValueError,match='草稿'):store.rollback(first,'rollback',expected_rev=2)
    assert store._state()==before and store.package_id==second
    store.restore_draft(first,2);assert store.draft_rev==3
    cfg=store.test_config();row['config']=deepcopy(cfg);row['config_hash']=fingerprint(cfg);row['against_rev']=3
    row['execution_facts']['config_binding']=config_binding(cfg)
    fixed_temperature_evidence(book,store,row)
    rollback=store.rollback(first,'rollback',expected_rev=3)
    assert rollback['source_rev']==3 and store.draft_rev==3
    assert store.accept_config()['prompts']==prior['prompts'] and store.accept_config()['protocol_bundle']==prior['protocol_bundle']
    assert store.rollback(first,'rollback',expected_rev=3)==rollback
    with pytest.raises(ConfigConflict):store.rollback(first,'rollback',expected_rev=2)


def test_recall_prompt_change_requires_history_identity_and_chain_assertions(tmp_path):
    from app.test_assertions import required_profiles
    store=ConfigStore(tmp_path/'cfg.json')
    old=freeze_candidate(store.accept_config());new=deepcopy(old)
    new['prompts']['recall'] += '\n保留指定消息版本。'
    assert required_profiles(new,old)=={'history_binding','chain_scope'}


def test_claimed_covered_slots_cannot_cover_an_unobserved_changed_role(tmp_path):
    book,store,row=qualified_current_protocol(tmp_path)
    old=store._package_body();old['prompts']['repair']+='\n另一段历史正文'
    row['covered_slots']=['task_prep','repair','chain']
    assert book.gate(1,store.test_config(),old)[0]=='关键用例未覆盖受影响职责：repair'


def test_stage_event_cannot_replace_an_actual_llm_role_attempt(tmp_path):
    from app.test_assertions import observed_slots
    book,store,row=fixture(tmp_path)
    row['mode']='chain';row['events']=[{'event':'stage','data':{'stage':'repair'}}]
    assert 'repair' not in observed_slots(row)


@pytest.mark.parametrize('rev',[None,True,'1',1.0])
def test_gated_publish_requires_an_explicit_integer_revision(tmp_path,rev):
    book,store,row=qualified_current_protocol(tmp_path)
    before=store._state()
    with pytest.raises(ConfigConflict):store.publish(rev,'precise','controlled unit test')
    assert store._state()==before
