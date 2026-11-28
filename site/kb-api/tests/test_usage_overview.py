# -*- coding: utf-8 -*-
from copy import deepcopy
from types import SimpleNamespace
from fastapi.testclient import TestClient
from tests.test_m4_admin_observe import env  # noqa:F401
from tests.test_m3_admin_base import _role_user
from tests.test_usage_query import frozen_rows, source, request


def test_overview_aggregate_and_drill_same_scope_identity_no_private_data(env,monkeypatch):
    from app import main
    seen=[];rows=frozen_rows()
    monkeypatch.setattr(env['logs'],'usage_rows',lambda **scope:seen.append(scope) or rows,raising=False)
    ov=env['admin'].get('/api/kb/admin/overview',params={'since':'2026-10-09','until':'2026-10-09'}).json()
    usage=ov['actual_usage'];assert usage['known_subtotal']=={'input_tokens':50,'output_tokens':7,'total_tokens':50}
    assert usage['request_count']==6 and not usage['complete']
    assert not any(k in usage for k in ('source_exec_ids','request_ids','requests','executions','unknown_executions','identity_conflicts'))
    assert 'E1' not in str(ov) and 'R1' not in str(ov)
    drill=env['admin'].get('/api/kb/rounds/usage',params=ov['usage_query']).json()
    assert seen[-1]==seen[-2] and set(drill['source_exec_ids'])=={'E1','E2','E3','E4','E5','E6','E7'}
    assert set(drill['request_ids'])=={'R1','R2','R3','R4','R5','R6'} and drill['known_subtotal']==usage['known_subtotal']
    # Exact ownership and missing facts match, not merely totals.
    assert next(r for r in drill['requests'] if r['request_id']=='R3')['usage']=={'input_tokens':5,'output_tokens':None,'total_tokens':None}
    username=_role_user(env['auth'],'stats only',['数据概览'],'stats-reader')
    reader=TestClient(main.app);reader.post('/api/kb/auth/login',json={'username':username,'password':'pw'})
    assert reader.get('/api/kb/admin/overview').status_code==200
    assert reader.get('/api/kb/rounds/usage').status_code==403
    monkeypatch.setattr(env['logs'],'usage_rows',lambda **_:(_ for _ in ()).throw(OSError('usage source unavailable')))
    fail=env['admin'].get('/api/kb/admin/overview').json()
    assert fail['usage_error'] and fail['actual_usage'] is None
    assert fail['sections']  # existing metrics remain available; failure is not a complete 0


def test_test_domain_separate_same_scope_old_unknown_and_target_permissions(env,monkeypatch):
    from app import main
    actor=env['auth'].repo.get_account_by_username('admin')['id']
    r=source('TEST-E',[request('TEST-R')],domain='test')
    run={'id':'test-run','created_at':'2026-10-09T01:00:00','status':'done','actor':actor,
         'execution_facts':r,'usage':{'calls':2,'estimated_tokens':99}}
    old={'id':'test-old','created_at':'2026-10-09T02:00:00','status':'failed','actor':actor}
    runs={run['id']:run,old['id']:old}
    monkeypatch.setattr(main,'test_book',SimpleNamespace(runs=runs,get=lambda rid:deepcopy(runs[rid])))
    monkeypatch.setattr(env['logs'],'usage_rows',lambda **_:(_ for _ in ()).throw(AssertionError('test domain cannot read production SQL')),raising=False)
    ov=env['admin'].get('/api/kb/admin/overview',params={'domain':'test','since':'2026-10-09','until':'2026-10-09'}).json()
    assert ov['actual_usage']['request_count']==1 and ov['actual_usage']['known_subtotal']['total_tokens']==20
    assert ov['actual_usage']['unknown_execution_count']==1 and not ov['actual_usage']['complete']
    assert 'TEST-E' not in str(ov) and 'TEST-R' not in str(ov)
    detail=env['admin'].get('/api/kb/admin/test-runs/usage',params=ov['usage_query']).json()
    assert set(detail['request_ids'])=={'TEST-R'} and set(detail['source_exec_ids'])=={'TEST-E','test-old'}
    assert next(x for x in detail['executions'] if x['exec_id']=='TEST-E')['test_run_id']=='test-run'
    username=_role_user(env['auth'],'stats test only',['数据概览'],'test-stats-reader')
    reader=TestClient(main.app);reader.post('/api/kb/auth/login',json={'username':username,'password':'pw'})
    assert reader.get('/api/kb/admin/overview?domain=test').status_code==200
    assert reader.get('/api/kb/admin/test-runs/usage').status_code==403
    empty=env['admin'].get('/api/kb/admin/overview',params={'domain':'test','since':'2026-10-08','until':'2026-10-08'}).json()
    assert empty['actual_usage']['status']=='no_data' and empty['actual_usage']['request_count']==0


def test_test_source_revocation_removes_actual_facts_from_persisted_projection(tmp_path):
    from app.test_runs import TestBook
    from app.usage_query import test_usage_sources,summarize_usage
    book=TestBook(tmp_path/'book.json')
    row={'id':'t1','source_conv':'deleted-source','created_at':'2026-10-09T01:00:00','status':'done',
         'execution_facts':source('test-exec',[request('private-request')],domain='test')}
    book.runs['t1']=row;book.save()
    assert summarize_usage(test_usage_sources([book.get('t1')]),domain='test')['request_count']==1
    book.invalidate('deleted-source')
    reread=TestBook(tmp_path/'book.json').get('t1')
    assert not reread['execution_facts']
    summary=summarize_usage(test_usage_sources([reread]),domain='test')
    assert summary['request_ids']==[] and not summary['complete'] and summary['known_subtotal']['total_tokens'] is None


def test_overview_stage_totals_use_deduplicated_requests_and_keep_partial_fields():
    from app.usage_query import summarize_usage, aggregate_usage
    data = aggregate_usage(summarize_usage(frozen_rows()))
    assert 'by_stage' in data
    stages = {row['stage']: row for row in data['by_stage']}
    assert stages['generate']['request_count'] == 4
    assert stages['generate']['known_subtotal'] == {'input_tokens': 43, 'output_tokens': 6, 'total_tokens': 47}
    assert not stages['generate']['complete']
    assert stages['check']['known_subtotal'] == {'input_tokens': 5, 'output_tokens': None, 'total_tokens': None}
    assert stages['router']['known_subtotal'] == {'input_tokens': 2, 'output_tokens': 1, 'total_tokens': 3}
    assert sum(row['request_count'] for row in stages.values()) == 6
    assert not any(identity in str(data) for identity in ('step-R1', '"E1"', "'E1'", '"R1"', "'R1'", 'provider-m'))


def test_overview_unknown_stage_is_grouped_without_exposing_arbitrary_labels():
    from app.usage_query import summarize_usage, aggregate_usage
    data = aggregate_usage(summarize_usage([source('secret-exec', [request('secret-request', 'private-label')])]))
    assert 'by_stage' in data
    assert data['by_stage'][0]['stage'] == 'other'
    assert 'private-label' not in str(data) and 'secret-' not in str(data)


def test_overview_activity_projects_only_dates_counts_and_separates_domains(env, monkeypatch):
    monkeypatch.setattr(env['logs'], 'usage_rows', lambda **_: frozen_rows(), raising=False)
    data = env['admin'].get('/api/kb/admin/overview', params={'since':'2026-10-09','until':'2026-10-09'}).json()
    assert 'activity' in data
    assert data['activity']['items'] == [{'date':'2026-10-09','count':6}]
    assert data['actual_usage']['by_stage']
    assert 'step-R1' not in str(data) and "'E1'" not in str(data) and "'R1'" not in str(data)
    monkeypatch.setattr(env['logs'], 'usage_rows', lambda **_: (_ for _ in ()).throw(OSError('read failed')))
    failed = env['admin'].get('/api/kb/admin/overview').json()
    assert failed['activity'] is None and failed['usage_error']


def test_activity_uses_local_calendar_last_seven_days_and_excludes_rejected_legacy():
    from datetime import datetime
    from app import overview
    assert hasattr(overview, 'activity_series'), 'daily activity projection is not implemented'
    rows = [
        source('before-midnight', [], created_at='2026-10-08 15:59:59'),
        source('midnight', [], created_at='2026-10-08 16:00:00'),
        source('last', [], created_at='2026-10-09 15:59:59'),
        source('after', [], created_at='2026-10-09 16:00:00'),
        source('rejected', [], logical_round_id=None, created_at='2026-10-09 01:00:00'),
        source('legacy', [], schema_ver=None, created_at='2026-10-09 01:00:00'),
        source('wrong-domain', [], domain='test', created_at='2026-10-09 01:00:00'),
    ]
    got = overview.activity_series(rows, datetime(2026,10,2,16), datetime(2026,10,9,16), 'Asia/Shanghai')
    assert len(got['items']) == 7
    assert got['items'][-2:] == [{'date':'2026-10-08','count':1},{'date':'2026-10-09','count':2}]
    assert all(row['count']==0 for row in got['items'][:-2])
    assert not any('midnight' in str(x) or 'last' in str(x) for x in got.values())
