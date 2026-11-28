# -*- coding: utf-8 -*-
from copy import deepcopy
import pytest
from app.usage_query import summarize_usage


def request(rid,stage='generate',tokens=(17,3,20),tasks=('T1','T2')):
    return {'ver':'llm-request-v1','request_id':rid,'step_id':'step-'+rid,'stage':stage,'task_ids':list(tasks),
            'usage':dict(zip(('input_tokens','output_tokens','total_tokens'),tokens)),
            'details':{'prompt_cache_hit_tokens':10},'response_model':'provider-m','state':'succeeded'}


def source(eid,requests,coverage='complete',domain='production',**extra):
    row={'round_id':eid,'conv_id':'conv','logical_round_id':'question','user_msg_id':'user',
         'schema_ver':2,'created_at':'2026-10-09 01:00:00.000','status':'success','runtime_save':'saved'}
    row['llm_requests']={'ver':'llm-requests-v1','domain':domain,'coverage':coverage,'persistence':'saved',
        'identity':{'exec_id':eid,'conv_id':'conv','logical_round_id':'question','user_msg_id':'user'},'requests':requests}
    row.update(extra);return row


def frozen_rows():
    r1=request('R1')
    return [source('E1',[r1,deepcopy(r1)]),source('E2',[request('R2')],op_type='refresh'),
            source('E3',[request('R3','check',(5,None,None),('T1',))],exec_state='failed'),
            source('E4',[request('R4','generate',(7,0,7),('T1',))],exec_state='interrupted'),
            source('E5',[request('R5','router',(2,1,3),())],assistant_msg_id=None,msg_save='failed'),
            {'round_id':'E6','conv_id':'conv','schema_ver':None},
            source('E7',[request('R6','generate',(2,None,None),('T1',))],coverage='in_progress',runtime_save='partial'),
            source('TEST',[request('TEST-R')],domain='test')]


def test_frozen_objects_shared_reference_resend_failure_cancel_no_version_and_unknown():
    got=summarize_usage(frozen_rows())
    assert set(got['source_exec_ids'])=={'E1','E2','E3','E4','E5','E6','E7'}
    assert set(got['request_ids'])=={'R1','R2','R3','R4','R5','R6'}
    assert got['known_subtotal']=={'input_tokens':50,'output_tokens':7,'total_tokens':50}
    assert got['request_count']==6 and got['duplicate_references']==1 and not got['complete']
    assert got['unknown_execution_count']==1 and got['domain_excluded_rows']==1
    assert got['field_known_counts']=={'input_tokens':6,'output_tokens':4,'total_tokens':4}
    by={r['request_id']:r for r in got['requests']}
    assert (by['R1']['exec_id'],by['R1']['step_id'],by['R1']['task_ids'])==('E1','step-R1',['T1','T2'])
    assert by['R3']['usage']=={'input_tokens':5,'output_tokens':None,'total_tokens':None}
    assert by['R5']['exec_id']=='E5' # no saved version still present
    assert got['other_units']['estimated_tokens'] is None


def test_same_count_and_total_with_wrong_request_id_fails_frozen_identity_reconciliation():
    rows=frozen_rows();rows[1]['llm_requests']['requests'][0]['request_id']='wrong-R2'
    got=summarize_usage(rows)
    assert got['request_count']==6 and got['known_subtotal']['total_tokens']==50
    assert set(got['request_ids'])!={'R1','R2','R3','R4','R5','R6'}
    # Same token quantity cannot pass the frozen object oracle.
    assert ('E2','R2') not in {(r['exec_id'],r['request_id']) for r in got['requests']}


def test_conflicting_shared_identity_and_unreliable_source_are_unknown_not_counted():
    a=source('E1',[request('same')]);b=source('E2',[request('same')])
    got=summarize_usage([a,b])
    assert not got['complete'] and got['request_ids']==[] and got['identity_conflicts']==['same']
    assert got['known_subtotal']['total_tokens'] is None
    bad=source('E3',[request('R3')]);bad['llm_requests']['identity']['user_msg_id']='other-question'
    got=summarize_usage([bad]);assert got['unknown_execution_count']==1 and got['request_count']==0


def test_missing_all_zero_and_empty_no_requests_are_distinct_and_no_total_inference():
    got=summarize_usage([source('E1',[request('R1',tokens=(0,0,0))])]);assert got['complete'] and got['known_subtotal']['total_tokens']==0
    got=summarize_usage([source('E2',[request('R2',tokens=(4,2,None))])]);assert not got['complete'] and got['known_subtotal']['total_tokens'] is None
    got=summarize_usage([{'round_id':'old'}]);assert got['known_subtotal']['input_tokens'] is None and not got['complete']
    got=summarize_usage([source('no-request',[])]);assert got['request_count']==0 and got['known_subtotal']['total_tokens']==0 and got['complete']
    got=summarize_usage([]);assert got['status']=='no_data' and not got['source_exec_ids']

from tests.test_m4_admin_observe import env  # noqa:F401
from tests.test_m3_admin_base import _role_user
from fastapi.testclient import TestClient


def test_usage_query_readonly_same_scope_permission_revocation_failure_and_test_domain(env,monkeypatch):
    from app import main
    seen=[]
    def read(**scope):seen.append(scope);return frozen_rows()
    monkeypatch.setattr(env['logs'],'usage_rows',read,raising=False)
    got=env['admin'].get('/api/kb/rounds/usage',params={'conv_id':'conv','logical_round_id':'question','since':'2026-10-09','until':'2026-10-09'})
    assert got.status_code==200 and got.json()['request_count']==6
    cutoff=got.json()['data_cutoff'];assert seen[-1]['cutoff']==cutoff
    repeat=env['admin'].get('/api/kb/rounds/usage',params={'conv_id':'conv','logical_round_id':'question','since':'2026-10-09','until':'2026-10-09','cutoff':cutoff})
    assert repeat.json()['request_ids']==got.json()['request_ids'] and seen[-1]==seen[-2]
    assert env['admin'].get('/api/kb/rounds/usage?domain=test').status_code==400
    assert env['admin'].get('/api/kb/rounds/usage?cutoff=invalid').status_code==400
    assert env['admin'].get('/api/kb/rounds/usage?cutoff=9999-01-01').status_code==400
    username=_role_user(env['auth'],'用量读者',['问答明细'],'usage-reader')
    reader=TestClient(main.app);reader.post('/api/kb/auth/login',json={'username':username,'password':'pw'})
    assert reader.get('/api/kb/rounds/usage').status_code==200
    role=env['auth'].repo.get_account_by_username(username)['role_id']
    env['auth'].set_custom_role_perms(role,['对话审计'])
    assert reader.get('/api/kb/rounds/usage').status_code==403
    monkeypatch.setattr(env['logs'],'usage_rows',lambda **_:(_ for _ in ()).throw(OSError('SQL source unavailable')))
    fail=env['admin'].get('/api/kb/rounds/usage');assert fail.status_code==503 and fail.json()['code']=='source_unavailable'
    assert not main._EXEC_TASKS # Reads dispatched no model/execution.


def test_execution_actual_usage_source_permission_purge_and_read_failure(env,monkeypatch):
    cid=env['user'].post('/api/kb/conversations',json={'title':'actual usage scope'}).json()['id']
    row=source('usage-detail',[request('req-detail')]);row['conv_id']=cid;row['llm_requests']['identity']['conv_id']=cid
    user=env['msgs'].append_user(cid,'fixture context',None,'old-context')
    answer=env['msgs'].append_assistant(cid,user,'old-context','fixture retained context','complete')
    row['assistant_msg_id']=answer['id']
    env['logs'].rows[row['round_id']]=row
    detail=env['admin'].get('/api/kb/rounds/usage-detail')
    assert detail.status_code==200 and detail.json()['actual_usage']['request_ids']==['req-detail']
    context='/api/kb/rounds/usage-detail/context/'+answer['id']
    assert env['admin'].get(context).status_code==200
    env['convs'].mark_purged(cid)
    assert env['admin'].get('/api/kb/rounds/usage-detail').status_code==404
    assert env['admin'].get(context).status_code==404
    env['logs'].last_error='fixture SQL unavailable';monkeypatch.setattr(env['logs'],'get_round',lambda _:None)
    assert env['admin'].get('/api/kb/rounds/usage-detail').status_code==503


def test_equal_start_time_preserves_persisted_real_attempt_order():
    # Clock precision can tie; random request IDs must not reorder HTTP fallback/steps.
    first=request('z-first',stage='generate');second=request('a-fallback',stage='generate')
    first.update(started_at='2026-10-09T01:00:00',step_id='same-step',state='failed')
    second.update(started_at='2026-10-09T01:00:00',step_id='same-step')
    got=summarize_usage([source('same-exec',[first,second])])
    assert got['request_ids']==['z-first','a-fallback']
