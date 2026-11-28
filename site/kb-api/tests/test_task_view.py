# -*- coding: utf-8 -*-
from app.exec_view import build, referenced_msg_ids
from app.task_facts import TaskFacts
from app.tasks import settle
from test_task_check import prep, task, gap
from tests.test_m4_admin_observe import env  # noqa: F401
from tests.test_m3_admin_base import _role_user
from fastapi.testclient import TestClient


def view_text(row):
    return '\n'.join(i['label'] + '：' + i['text'] for g in build(row)['groups'] for i in g['items'])


def test_chk11_old_and_initial_only_are_unknown_not_final_success():
    assert '任务核验：旧版未记录' in view_text({'schema_ver': 2, 'task_prep': {'tasks': [{'check': 'ready'}]}})
    facts = TaskFacts()
    facts.begin({'requires_history': False}, prep())
    text = view_text({'schema_ver': 2, 'task_check': facts.record()})
    assert '原始初判' in text and '最终核验：未记录最终事实' in text
    assert '已完成 T1' not in text


def test_chk11_completed_and_pending_show_real_scope_dependencies_and_reasons():
    facts = TaskFacts()
    facts.begin({'requires_history': False}, prep())
    state = settle(prep([task('T1', '查退款', gap_ids=['G1']), task('T2', '解释VIP')],
                        information_gaps=[dict(gap('user_condition'), clue='缺少渠道')]))
    facts.observe('rewrite', state)
    facts.consume('generate', ['T2'])
    result = facts.finish({'exec_state': 'completed', 'biz_result': 'partial', 'check_status': 'pass'}, None, True)
    text = view_text({'schema_ver': 2, 'task_check': result})
    assert '未完成 T1' in text and '已完成 T2' in text
    assert '最终执行范围：T2' in text and 'G1' in text and '缺少渠道' in text
    assert len(build({'task_check': result})['groups']) == 7


def test_chk11_bound_history_reference_ids_are_expandable_without_copying_body():
    row = {'task_check': {'ver': 'task-check-v1', 'initial': {}, 'changes': [], 'final': {
        'tasks': [], 'history_requirements': [{'requirement_id': 'H1', 'purpose': 'verification', 'task_ids': ['T1'],
            'target': {'kind': 'answer', 'message_id': 'long-message-id'},
            'resolution': {'status': 'resolved', 'references': [{'message_id': 'long-message-id', 'exec_id': 'old-exec',
                'round_id': 'old-round', 'version_no': 1, 'content_scope': 'fragment', 'range': [20, 80],
                'question': {'message_id': 'old-user'}}]}}]}}}
    assert referenced_msg_ids(row) == {'long-message-id', 'old-user'}
    text = view_text(row)
    assert 'long-message-id' in text and 'old-exec' in text and '版本1' in text and '片段' in text


def test_chk11_system_failure_and_unknown_final_do_not_imply_all_tasks_done():
    facts = TaskFacts()
    facts.begin({'requires_history': False}, prep())
    facts.observe('settle', settle(prep()))
    result = facts.finish({'exec_state': 'failed', 'check_status': 'error', 'runtime_save': 'saved'}, 'check_fail', True)
    text = view_text({'schema_ver': 2, 'task_check': result})
    assert '未完成 T1' in text and 'check_fail' in text


def test_chk11_task_target_body_separately_permissioned_and_revocation_is_immediate(env):
    cid = env['user'].post('/api/kb/conversations', json={'title': 'fixture'}).json()['id']
    old_user = env['msgs'].append_user(cid, '旧问题', None, 'old-e')
    answer = env['msgs'].append_assistant(cid, old_user, 'old-e', '历史原文', 'complete')
    row = {'round_id': 'detail-e', 'conv_id': cid, 'schema_ver': 2,
           'task_check': {'ver': 'task-check-v1', 'initial': {}, 'changes': [], 'final': {'tasks': [],
                'history_requirements': [{'resolution': {'references': [{'message_id': answer['id'],
                    'exec_id': 'old-e', 'round_id': old_user['round_id'], 'version_no': 1}]}}]}}}
    env['logs'].rows['detail-e'] = row
    role = env['auth'].create_custom_role('核验阅读', ['进管理模块', '问答明细'])
    env['auth'].create_user('task-reader', 'pw', role['id'])
    reader = TestClient(main_app())
    assert reader.post('/api/kb/auth/login', json={'username': 'task-reader', 'password': 'pw'}).status_code == 200
    detail = reader.get('/api/kb/rounds/detail-e')
    assert detail.status_code == 200 and '历史原文' not in detail.text
    assert detail.json()['view']['context_message_ids'] == [answer['id']]
    url = '/api/kb/rounds/detail-e/context/' + answer['id']
    assert reader.get(url).status_code == 403
    env['auth'].set_custom_role_perms(role['id'], ['进管理模块', '问答明细', '对话审计'])
    assert reader.get(url).json()['message']['content'] == '历史原文'
    env['auth'].set_custom_role_perms(role['id'], ['进管理模块', '问答明细'])
    assert reader.get(url).status_code == 403
    env['msgs'].purge_conv(cid)
    assert env['admin'].get(url).status_code == 404


def main_app():
    from app.main import app
    return app
