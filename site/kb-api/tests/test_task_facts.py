# -*- coding: utf-8 -*-
import json
from copy import deepcopy

from app.task_facts import TaskFacts
from app.logs import LogStore, sanitize_runtime_fields
from app.tasks import settle
from test_task_check import prep, task, gap, historical


def test_chk07_initial_is_immutable_and_final_scope_matches_consumers():
    body = prep([task('T1', '查退款'), task('T2', '解释VIP')])
    facts = TaskFacts()
    facts.begin({'route': 'knowledge_query', 'requires_history': False}, body)
    body['tasks'][0]['goal'] = '被后来改动'
    state = settle(prep([task('T1', '查退款', gap_ids=['G1']), task('T2', '解释VIP')],
                        information_gaps=[gap('user_condition')]))
    facts.observe('history_binding', state)
    facts.consume('retrieve', ['T2'])
    facts.consume('generate', ['T2'])
    result = facts.finish({'biz_result': 'partial', 'exec_state': 'completed', 'check_status': 'pass',
                           'msg_save': 'saved', 'runtime_save': 'saved'}, None, True)
    assert result['initial']['tasks'][0]['goal'] == '查退款'
    assert result['final']['effective_task_ids'] == ['T2']
    assert result['final']['consumers'] == {'retrieve': ['T2'], 'generate': ['T2']}
    statuses = {t['task_id']: t['completion'] for t in result['final']['tasks']}
    assert statuses == {'T1': 'uncompleted', 'T2': 'completed'}
    assert result['changes'][0]['stage'] == 'history_binding'


def test_chk07_ready_task_without_generation_or_failed_check_is_not_completed():
    for consumers, check in ((False, 'pass'), (True, 'fail'), (True, 'error')):
        facts = TaskFacts()
        facts.begin({'requires_history': False}, prep())
        facts.observe('settle', settle(prep()))
        if consumers:
            facts.consume('generate', ['T1'])
        result = facts.finish({'biz_result': 'answered', 'exec_state': 'completed', 'check_status': check,
                               'msg_save': 'saved', 'runtime_save': 'saved'}, 'check_fail', True)
        assert result['final']['tasks'][0]['completion'] == 'uncompleted'
        assert result['final']['stop_reason'] == 'check_fail'


def test_chk07_bound_body_is_not_persisted_but_identity_and_range_are():
    body = historical()
    secret = '历史原文正文不得复制进任务核验字段' * 80
    body['history_requirements'][0]['resolution'] = {'status': 'resolved', 'reason': None,
        'references': [{'message_id': 'm1', 'exec_id': 'e1', 'round_id': 'r1', 'version_no': 1,
                        'text': secret, 'role': 'assistant', 'content_scope': 'full', 'range': [0, len(secret)],
                        'total_chars': len(secret), 'question': {'message_id': 'u1', 'text': '原问句'}}]}
    facts = TaskFacts()
    facts.begin({'requires_history': False}, body)
    facts.observe('binding', settle(body))
    result = facts.finish({'exec_state': 'failed', 'check_status': 'not_run'}, 'retrieve_fail', True)
    assert secret not in json.dumps(result, ensure_ascii=False)
    ref = result['final']['history_requirements'][0]['resolution']['references'][0]
    assert ref['message_id'] == 'm1' and ref['range'] == [0, len(secret)]
    assert 'text' not in ref and 'text' not in ref['question']


def test_chk07_old_rows_do_not_get_invented_facts_and_logstore_roundtrip_is_json():
    assert LogStore._decode({'schema_ver': None}).get('task_check') is None
    value = {'ver': 'task-check-v1', 'initial': None, 'changes': [], 'final': None}
    encoded = sanitize_runtime_fields({'task_check': value})
    assert json.loads(encoded['task_check']) == value
    assert LogStore._decode(dict(encoded, schema_ver=2))['task_check'] == value
