# -*- coding: utf-8 -*-
from copy import deepcopy
from fastapi.testclient import TestClient
from tests.test_m4_admin_observe import env  # noqa:F401
from tests.test_m3_admin_base import _role_user
from tests.test_usage_query import source, request


def seed(env, monkeypatch):
    cid=env['user'].post('/api/kb/conversations',json={'title':'question attempts'}).json()['id']
    u=env['msgs'].append_user(cid,'same original question',None,'first')
    a1=env['msgs'].append_assistant(cid,u,'first','first answer','complete')
    a2=env['msgs'].append_assistant(cid,u,'refresh','second answer','complete',op_type='refresh',version_no=2,is_current=0)
    env['msgs'].adopt_version(cid,u['round_id'],a2['id'])
    rows=[]
    for eid,state,saved in [('first','completed','saved'),('refresh','completed','saved'),('failed','failed','failed'),('cancelled','interrupted','not_saved'),('no-answer','completed','failed')]:
        r=source(eid,[request('req-'+eid)],conv_id=cid,logical_round_id=u['round_id'],user_msg_id=u['id'],exec_state=state,msg_save=saved)
        r['llm_requests']['identity'].update(conv_id=cid,logical_round_id=u['round_id'],user_msg_id=u['id'])
        r['assistant_msg_id']=a1['id'] if eid=='first' else a2['id'] if eid=='refresh' else None
        rows.append(r);env['logs'].rows[eid]=r
    wrong=deepcopy(rows[-1]);wrong.update(round_id='wrong-user',user_msg_id='other-user')
    wrong['llm_requests']['identity'].update(exec_id='wrong-user',user_msg_id='other-user');rows.append(wrong)
    seen=[]
    monkeypatch.setattr(env['logs'],'usage_rows',lambda **scope:seen.append(scope) or rows,raising=False)
    return cid,u,a1,a2,rows,seen


def test_question_all_attempts_and_selected_old_version_exact_relationship(env,monkeypatch):
    cid,u,a1,a2,rows,seen=seed(env,monkeypatch)
    result=env['admin'].get('/api/kb/admin/conversations/'+cid)
    assert result.status_code==200
    g=result.json()['rounds'][0]
    assert set(x['exec_id'] for x in g['executions'])=={'first','refresh','failed','cancelled','no-answer'}
    assert len(g['versions'])==2 and [v['exec_id'] for v in g['versions']]==['first','refresh']
    assert [v['version_no'] for v in g['versions']]==[1,2] and g['current_msg_id']==a2['id']
    assert g['actual_usage']['request_count']==5 and g['actual_usage']['known_subtotal']['total_tokens']==100
    assert g['actual_usage']['request_ids']==['req-cancelled','req-failed','req-first','req-no-answer','req-refresh']
    assert g['executions_known'] and seen[-1]['conv_id']==cid
    cutoff=result.json()['usage_cutoff']
    repeat=env['admin'].get('/api/kb/admin/conversations/'+cid,params={'cutoff':cutoff})
    assert repeat.json()['usage_cutoff']==cutoff and repeat.json()['rounds'][0]['actual_usage']==g['actual_usage']
    # Choosing old answer preserves its actual source execution; it never adopts v2.
    old=env['admin'].get('/api/kb/rounds/'+g['versions'][0]['exec_id']).json()
    assert old['round_id']=='first' and old['assistant_msg_id']==a1['id']
    assert not __import__('app.main',fromlist=['_EXEC_TASKS'])._EXEC_TASKS


def test_question_source_failure_unknown_and_independent_target_permission(env,monkeypatch):
    from app import main
    cid,u,_,_,rows,_=seed(env,monkeypatch)
    username=_role_user(env['auth'],'audit only',['对话审计'],'question-auditor')
    reader=TestClient(main.app);reader.post('/api/kb/auth/login',json={'username':username,'password':'pw'})
    assert reader.get('/api/kb/admin/conversations/'+cid).status_code==200
    assert reader.get('/api/kb/rounds/failed').status_code==403
    role=env['auth'].repo.get_account_by_username(username)['role_id']
    env['auth'].set_custom_role_perms(role,['对话审计','问答明细'])
    assert reader.get('/api/kb/rounds/failed').status_code==200
    env['auth'].set_custom_role_perms(role,['对话审计'])
    assert reader.get('/api/kb/rounds/failed').status_code==403
    monkeypatch.setattr(env['logs'],'usage_rows',lambda **_:(_ for _ in ()).throw(OSError('unavailable')))
    failed=env['admin'].get('/api/kb/admin/conversations/'+cid).json()
    assert failed['usage_error'] and not failed['rounds'][0]['executions_known']
    assert failed['rounds'][0]['actual_usage'] is None and len(failed['rounds'][0]['versions'])==2
    monkeypatch.setattr(env['logs'],'usage_rows',lambda **_:[])  # old relationship not reconstructible
    legacy=env['admin'].get('/api/kb/admin/conversations/'+cid).json()['rounds'][0]
    assert not legacy['executions_known'] and legacy['actual_usage'] is None
    env['convs'].delete(env['convs'].admin_get(cid)['account_id'],cid)
    assert env['admin'].get('/api/kb/admin/conversations/'+cid).status_code==200
    env['convs'].mark_purged(cid)
    assert env['admin'].get('/api/kb/admin/conversations/'+cid).status_code==404
