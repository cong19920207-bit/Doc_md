"""配置页草稿试问：受控执行器只替代模型边界，不访问生产服务。"""
from copy import deepcopy

import pytest

from app import main, settings
from app.config_store import ConfigStore
from app.test_runs import TestBook as Book
from tests.test_auth_m1 import _login, harness  # noqa: F401
from tests.test_m3_admin_base import _role_user


@pytest.fixture
def preview(harness, monkeypatch, tmp_path):
    client, auth = harness
    store = ConfigStore(tmp_path / 'config.json')
    book = Book(tmp_path / 'tests.json')
    observed = []

    async def execute(row):
        observed.append(deepcopy(row['config']))
        return {'output': '草稿回答', 'result': {}, 'error': None,
                'schema_ok': True, 'usage': {'calls': 0, 'estimated_tokens': 0}}

    book.bind_executor(execute)
    store.release_gate = book.gate
    store.on_draft_saved = book.mark_stale
    monkeypatch.setattr(main, 'config_store', store)
    monkeypatch.setattr(main, 'test_book', book)
    assert _login(client, 'admin', 'secret').status_code == 200
    return client, auth, store, book, observed


def request(client, rev=0, **extra):
    return client.post('/api/kb/admin/test-runs', json={
        'purpose': 'config_preview', 'input': '这条规则是什么？', 'rev': rev, **extra})


def test_preview_requires_a_saved_draft(preview):
    client, _, _, book, observed = preview
    response = request(client)
    assert response.status_code == 409
    assert response.json()['code'] == 'draft_conflict'
    assert not book.runs and not observed


@pytest.mark.parametrize('rev', [None, True, '1', 1.0, 0, 2])
def test_preview_requires_exact_integer_revision(preview, rev):
    client, _, store, book, _ = preview
    store.save_draft({'recall_k': 12})
    assert request(client, rev).status_code == 409
    assert not book.runs


def test_preview_binds_complete_draft_and_runs_real_knowledge_chain(preview):
    client, _, store, book, _ = preview
    live = store.accept_config()
    store.save_draft({'recall_k': 12, 'prompts': {'check': settings.CHECK_PROMPT + '\n草稿约束。'}})
    response = request(client, store.draft_rev)
    assert response.status_code == 202
    row = response.json()
    assert row['purpose'] == 'config_preview'
    assert row['mode'] == 'chain' and row['real_knowledge'] is True
    assert row['config']['recall_k'] == 12
    assert row['config']['rerank_n'] == live['rerank_n']
    assert row['config']['prompts']['check'].endswith('草稿约束。')
    assert not row['case_id'] and not row['assertions'] and not row['source_conv']
    assert store.accept_config() == live
    run = client.get('/api/kb/admin/test-runs/' + row['id']).json()
    assert run['purpose'] == 'config_preview'
    blocked = client.post('/api/kb/config/publish', json={
        'rev': store.draft_rev, 'op_id': 'preview-is-not-a-gate', 'reason': '草稿试问'})
    assert blocked.status_code == 400
    assert blocked.json()['code'] == 'release_blocked'
    assert store.accept_config() == live
    assert Book(book.path).get(row['id'])['purpose'] == 'config_preview'


@pytest.mark.parametrize('extra', [
    {'case_id': 'fake'}, {'mode': 'slot'}, {'slot': 'check'},
    {'materials': []}, {'simulate_tool': True}, {'real_knowledge': False},
    {'conv_id': 'production'}, {'assertions': {'schema_ok': True}},
])
def test_preview_cannot_override_execution_policy(preview, extra):
    client, _, store, book, _ = preview
    store.save_draft({'recall_k': 12})
    assert request(client, store.draft_rev, **extra).status_code == 400
    assert not book.runs


def test_preview_checks_real_knowledge_permission_even_when_not_in_request(preview):
    client, auth, store, book, _ = preview
    store.save_draft({'recall_k': 12})
    username = _role_user(auth, '仅调试', ['Prompt调试', 'Prompt查看', '配置查看'])
    assert _login(client, username, 'pw').status_code == 200
    assert request(client, store.draft_rev).status_code == 403
    assert not book.runs


def test_discard_restores_live_values_and_keeps_old_preview_as_history(preview):
    client, _, store, book, _ = preview
    live = store.snapshot()
    store.save_draft({'recall_k': 12, 'prompts': {'check': settings.CHECK_PROMPT + '\n草稿。'},
                      'ack_pool': [{'text': '草稿话术', 'enabled': True}]})
    rev = store.draft_rev
    run = request(client, rev).json()
    response = client.post('/api/kb/config/discard', json={'rev': rev})
    assert response.status_code == 200
    view = response.json()
    assert view['draft'] is None and view['draft_rev'] > rev
    assert view['package_id'] == live['package_id']
    assert view['published'] == live['published']
    assert view['prompts'] == live['published_prompts'] and view['pools'] == live['pools']
    assert book.get(run['id'])['stale'] is True
    assert request(client, view['draft_rev']).status_code == 409


def test_legacy_debug_still_supports_no_draft_and_slot_mode(preview):
    client, _, _, _, _ = preview
    response = client.post('/api/kb/admin/test-runs', json={'input': '你好', 'mode': 'slot', 'slot': 'router'})
    assert response.status_code == 202
    assert response.json()['mode'] == 'slot'
    assert response.json()['real_knowledge'] is False
