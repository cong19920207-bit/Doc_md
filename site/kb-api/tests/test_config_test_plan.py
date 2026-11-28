"""Fixed configuration plans: server selection, immutable inputs, exact draft evidence."""
from copy import deepcopy

import pytest

from app import main, settings
from app.test_runs import fingerprint
from tests.test_config_preview import preview, harness  # noqa: F401


def plan(client, rev):
    return client.get('/api/kb/config/test-plan', params={'rev': rev})


def test_plan_is_read_only_and_requires_exact_saved_draft(preview):
    client, _, store, book, observed = preview
    assert plan(client, 0).status_code == 409
    store.save_draft({'temperature': .3})
    assert plan(client, 0).status_code == 409
    before = store._state()
    response = plan(client, store.draft_rev)
    assert response.status_code == 200
    data = response.json()
    assert data['rev'] == store.draft_rev and data['plan_id']
    assert data['changes'] == [{'id': 'temperature', 'category': '参数', 'label': 'temperature'}]
    assert any(g['id'] == 'temperature' for g in data['groups'])
    assert len(data['cases']) >= 2
    assert not book.runs and not observed and store._state() == before


def test_plan_keeps_every_original_critical_case_and_deduplicates_groups(preview):
    client, _, store, book, _ = preview
    core = book.add_case({'id': 'existing', 'title': '原发布必测', 'critical': True,
                          'input': '谢谢', 'mode': 'chain', 'assertions': {'route': 'ack'}})
    original = deepcopy(book.cases)
    store.save_draft({'temperature': .3, 'ack_pool': [{'text': '好的。', 'enabled': True}]})
    data = plan(client, store.draft_rev).json()
    assert core['id'] in [c['id'] for c in data['cases']]
    assert len({c['id'] for c in data['cases']}) == len(data['cases'])
    assert book.cases == original
    assert {g['id'] for g in data['groups']} >= {'base', 'temperature', 'ack_pool'}
    assert all(c['expectation'] for c in data['cases'])


def test_prompt_retrieval_and_phrase_changes_match_different_fixed_suites(preview):
    client, _, store, book, _ = preview
    store.save_draft({'prompts': {'check': settings.CHECK_PROMPT + '\n检查依据。'},
                      'recall_k': 12, 'scope_pool': [{'text': '请问产品相关问题。', 'enabled': True}]})
    data = plan(client, store.draft_rev).json()
    assert {g['id'] for g in data['groups']} >= {'check', 'retrieval', 'scope_pool'}
    assert {c['category'] for c in data['changes']} == {'Prompt', '参数', '话术'}
    assert any(c['slot'] == 'check' for c in data['cases'])
    assert any(c['assertions'].get('pool_output') == 'scope' for c in data['cases'])
    assert any(c['materials'] for c in data['cases'])


def test_suite_run_cannot_override_plan_or_fixed_question(preview):
    client, _, store, book, _ = preview
    store.save_draft({'temperature': .3})
    data = plan(client, store.draft_rev).json()
    body = {'purpose': 'config_suite', 'rev': data['rev'], 'plan_id': data['plan_id'], 'case_id': data['cases'][0]['id']}
    for extra in ({'input': '替换问题'}, {'simulate_tool': True}, {'materials': []}, {'plan_id': 'old'}, {'case_id': 'unknown'}):
        assert client.post('/api/kb/admin/test-runs', json={**body, **extra}).status_code in (400, 409)
    assert not book.runs
    response = client.post('/api/kb/admin/test-runs', json=body)
    assert response.status_code == 202
    row = response.json()
    assert row['input'] == data['cases'][0]['input'] and row['plan_id'] == data['plan_id']
    assert row['against_rev'] == store.draft_rev and row['config_hash'] == fingerprint(store.test_config())
    assert not row['simulated'] and not row['production_write']
    store.save_draft({'temperature': .4}, store.draft_rev)
    assert client.post('/api/kb/admin/test-runs', json=body).status_code == 409


def test_missing_original_cases_still_blocks_release(preview):
    client, _, store, book, _ = preview
    store.save_draft({'temperature': .3})
    data = plan(client, store.draft_rev).json()
    assert data['blocked'] and '关键用例' in data['blocked']
    assert not client.get('/api/kb/config/release-check', params={'rev': store.draft_rev}).json()['ready']


def test_plan_mapping_covers_all_editable_roles(preview):
    client, _, store, book, _ = preview
    from app.prompts import list_slots
    for role in [r for r in list_slots({}) if r['connected']]:
        store.save_draft({'prompts': {role['id']: role['text'] + '\n保持当前职责。'}}, store.draft_rev)
        data = plan(client, store.draft_rev).json()
        assert role['id'] in {g['id'] for g in data['groups']}
        assert data['cases']


def test_fixed_catalog_is_versioned_valid_and_does_not_change_between_reads():
    from app.config_test_plan import catalog
    from app.test_assertions import validate_assertions
    first, second = catalog(), catalog()
    assert first == second
    for rows in first.values():
        for case in rows:
            validate_assertions(case['assertions'])


def test_selected_fixed_checks_are_additive_to_original_gate(tmp_path):
    from tests.test_protocol_gate import qualified_current_protocol, fixed_temperature_evidence
    book, store, original = qualified_current_protocol(tmp_path)
    store.publish(1, 'first', 'unit fixture')
    store.save_draft({'temperature': .3}, 1)
    cfg = store.test_config()
    original.update(config=cfg, config_hash=fingerprint(cfg), against_rev=2)
    from app.request_ledger import config_binding
    original['execution_facts']['config_binding'] = config_binding(cfg)
    assert '同一固定输入' in store.release_check(2)['message']
    fixed_temperature_evidence(book, store, original)
    assert store.release_check(2)['ready']
    # New suite passes cannot substitute for the old mandatory evidence.
    original['passed'] = False
    assert not store.release_check(2)['ready']


@pytest.mark.parametrize('field,value', [('passed', False), ('stale', True), ('plan_id', 'old-plan'), ('case_version', 'old-case')])
def test_fixed_suite_rejects_failed_stale_or_mismatched_evidence(tmp_path, field, value):
    from tests.test_protocol_gate import qualified_current_protocol, fixed_temperature_evidence
    book, store, original = qualified_current_protocol(tmp_path)
    store.publish(1, 'first', 'unit fixture')
    store.save_draft({'temperature': .3}, 1)
    cfg = store.test_config()
    original.update(config=cfg, config_hash=fingerprint(cfg), against_rev=2)
    from app.request_ledger import config_binding
    original['execution_facts']['config_binding'] = config_binding(cfg)
    fixed_temperature_evidence(book, store, original)
    rows = [r for r in book.runs.values() if r.get('purpose') == 'config_suite']
    rows[0][field] = value
    assert not store.release_check(2)['ready']


def test_plan_requires_all_debug_view_permissions(preview):
    from tests.test_auth_m1 import _login
    from tests.test_m3_admin_base import _role_user
    client, auth, store, book, _ = preview
    store.save_draft({'temperature': .3})
    user = _role_user(auth, '仅查看', ['配置查看', 'Prompt查看'])
    _login(client, user, 'pw')
    assert plan(client, store.draft_rev).status_code == 403
    assert not book.runs


def test_debug_cannot_claim_fixed_plan_identity(preview):
    client, _, store, book, _ = preview
    store.save_draft({'temperature': .3})
    data = plan(client, store.draft_rev).json()
    response = client.post('/api/kb/admin/test-runs', json={
        'purpose': 'debug', 'input': '手动输入', 'rev': store.draft_rev, 'plan_id': data['plan_id']})
    assert response.status_code == 400 and not book.runs


@pytest.mark.parametrize('purpose', ['debug', 'config_suite'])
def test_plan_result_restore_rechecks_source_and_knowledge_permissions(preview, purpose):
    from tests.test_auth_m1 import _login
    from tests.test_m3_admin_base import _role_user
    client, auth, store, book, _ = preview
    store.save_draft({'temperature': .3})
    data = plan(client, store.draft_rev).json()
    user = _role_user(auth, '无知识读取', ['配置查看', 'Prompt查看', 'Prompt调试'])
    account = auth.repo.get_account_by_username(user)
    case = data['cases'][0]
    # Simulate an older persisted entry whose extra permissions were revoked.
    book.runs['restricted'] = dict(id='restricted', actor=str(account['id']), purpose=purpose,
        plan_id=data['plan_id'], case_id=case['id'], case_version=case['version'], config=store.test_config(),
        config_hash=fingerprint(store.test_config()), against_rev=store.draft_rev, stale=False,
        real_knowledge=True, status='done', passed=True, output='受限知识正文', snapshot={'messages': []})
    _login(client, user, 'pw')
    restored = plan(client, store.draft_rev)
    assert restored.status_code == 200
    assert '受限知识正文' not in restored.text
    assert all('latest' not in c for c in restored.json()['cases'])


@pytest.mark.parametrize('text,passed', [
    ('7天', True), ('退款期限为 **7天**。', True), ('期限7 天，超过期限不支持退款。', True),
    ('退款期限为70天。', False), ('退款期限是17天。', False), ('7天或17天。', False),
    ('退款期限不是7天。', False), ('并非7天。', False), ('7个月', False), ('7', False),
])
def test_fixed_numeric_assertion_matches_the_value_and_unit_not_a_substring(text, passed):
    from app.test_assertions import evaluate_assertions
    result = evaluate_assertions({'output': text}, {'number_unit': {'value': 7, 'unit': '天'}})
    assert result['number_unit'] is passed


def test_disabled_history_matches_disabled_branch_without_dropping_original_cases(preview):
    client, _, store, book, _ = preview
    original = book.add_case({'id': 'original-recall', 'title': '原追溯用例', 'input': '查找旧记录',
        'slot': 'recall', 'critical': True, 'assertions': {'schema_ok': True}})
    store.save_draft({'history_recovery': False})
    data = plan(client, store.draft_rev).json()
    assert original['id'] in {c['id'] for c in data['cases']}
    fixed = [c for c in data['cases'] if c.get('fixed')]
    assert len(fixed) == 1 and fixed[0]['mode'] == 'chain'
    assert fixed[0]['assertions']['recall_disabled'] is True
    assert book.cases[original['id']] == original
