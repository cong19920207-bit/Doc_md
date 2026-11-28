"""旧草稿可显式补齐协议，保留原文；新修订仍须通过原发布门禁。"""
import pytest

from app import main
from app.config_store import ConfigStore, ConfigConflict
from app.prompt_compatibility import compatibility_error, AFFECTED
from app.test_runs import TestBook as Book
from tests.test_auth_m1 import harness, _login  # noqa: F401
from tests.test_m3_admin_base import _role_user


def legacy(tmp_path):
    store = ConfigStore(tmp_path / 'config.json')
    store.save_draft({'temperature': 0.3, 'prompts': {'task_prep':'保留定制正文 tasks excluded information_gaps response_constraint', 'rewriter':'保留术语 standalone_query missing_context ready', 'recall':'保留历史 search read handoff clarify finish round_ids'},
                      'ack_pool': [{'text': '保留话术', 'enabled': True}]}, 0)
    return store


def test_candidate_preserves_all_original_content_and_does_not_activate(tmp_path):
    store = legacy(tmp_path)
    before, live = store.test_config(), store.accept_config()
    assert store.snapshot()['compatibility']['ok'] is False
    result = store.prepare_candidate(1)
    candidate = store.test_config()
    assert result['draft_rev'] == 2 and result['compatibility']['ok'] is True
    assert compatibility_error(candidate) is None
    assert store.accept_config() == live
    for key in before:
        if key not in ('draft_rev', 'prompts', 'protocol_bundle'):
            assert candidate[key] == before[key], key
    for slot, text in before['prompts'].items():
        assert candidate['prompts'][slot].startswith(text)
        if slot not in AFFECTED: assert candidate['prompts'][slot] == text
    assert ConfigStore(store.path).test_config() == candidate
    assert store.prepare_candidate(2)['draft_rev'] == 2, 'repeated preparation must not duplicate text or bump revision'


@pytest.mark.parametrize('rev', [0, True, '1', 1.0, None])
def test_candidate_requires_exact_revision(tmp_path, rev):
    store = legacy(tmp_path)
    before = store.path.read_bytes()
    with pytest.raises(ConfigConflict): store.prepare_candidate(rev)
    assert store.path.read_bytes() == before


def test_candidate_requires_draft_and_write_failure_rolls_back(tmp_path, monkeypatch):
    store = ConfigStore(tmp_path / 'config.json')
    with pytest.raises(ConfigConflict): store.prepare_candidate(0)
    store = legacy(tmp_path)
    before, raw = store.test_config(), store.path.read_bytes()
    def fail(): raise OSError('disk full')
    monkeypatch.setattr(store, 'save', fail)
    with pytest.raises(OSError): store.prepare_candidate(1)
    assert store.test_config() == before and store.path.read_bytes() == raw


def test_release_check_uses_original_exact_package_gate_and_never_publishes(tmp_path):
    store = legacy(tmp_path)
    store.release_gate = Book(tmp_path / 'book.json').gate
    assert store.release_check(1)['ready'] is False
    assert '协议' in store.release_check(1)['message']
    store.prepare_candidate(1)
    raw = store.path.read_bytes()
    result = store.release_check(2)
    assert result['ready'] is False and '关键用例' in result['message']
    assert store.path.read_bytes() == raw and store.package_id == 'pkg-base'
    with pytest.raises(ConfigConflict): store.release_check(1)


def test_release_check_can_report_pass_without_consuming_revision_or_version(tmp_path):
    store = legacy(tmp_path);store.prepare_candidate(1)
    observed=[]
    def gate(rev, candidate, previous):
        observed.append((rev, candidate, previous));return None, ['非关键项未覆盖']
    store.release_gate=gate
    result=store.release_check(2)
    assert result['ready'] is True and result['warnings']==['非关键项未覆盖']
    assert observed[0][0]==2 and observed[0][1]==store.test_config()
    assert observed[0][2]=={k:v for k,v in store.accept_config().items() if k!='_package_id'}
    assert len(store.snapshot()['versions'])==1 and store.draft_rev==2


def test_endpoint_prepares_candidate_but_original_gate_still_blocks_publish(harness, monkeypatch, tmp_path):
    client, auth = harness
    store = legacy(tmp_path)
    book = Book(tmp_path / 'book.json')
    store.release_gate, store.on_draft_saved = book.gate, book.mark_stale
    monkeypatch.setattr(main, 'config_store', store)
    assert client.get('/api/kb/config/release-check?rev=1').status_code == 401
    assert client.post('/api/kb/config/prepare-candidate', json={'rev': 1}).status_code == 401
    assert _login(client, 'admin', 'secret').status_code == 200
    response = client.post('/api/kb/config/prepare-candidate', json={'rev': 1})
    assert response.status_code == 200 and response.json()['draft_rev'] == 2
    check = client.get('/api/kb/config/release-check?rev=2')
    assert check.status_code == 200 and check.json()['ready'] is False
    assert client.get('/api/kb/config/release-check?rev=1').status_code == 409
    assert client.post('/api/kb/config/prepare-candidate', json={'rev': 1}).status_code == 409
    result = client.post('/api/kb/config/publish', json={'rev': 2, 'reason': '未测试不能发布', 'op_id': 'candidate-test'})
    assert result.status_code == 400 and '关键用例' in result.json()['message']
    assert store.package_id == 'pkg-base' and store.draft is not None


@pytest.mark.parametrize('perms', [['配置查看','Prompt查看','Prompt编辑'], ['配置查看','配置编辑'], ['Prompt查看']])
def test_candidate_permissions_and_preflight_redaction(harness, monkeypatch, tmp_path, perms):
    client, auth = harness
    store = legacy(tmp_path)
    monkeypatch.setattr(main, 'config_store', store)
    user = _role_user(auth, '受限编辑', perms)
    assert _login(client, user, 'pw').status_code == 200
    before = store.path.read_bytes()
    view = client.get('/api/kb/config').json()
    assert bool(view['compatibility']) == ('Prompt查看' in perms)
    precheck = client.get('/api/kb/config/release-check?rev=1')
    assert precheck.status_code == (200 if '配置查看' in perms and 'Prompt查看' in perms else 403)
    assert client.post('/api/kb/config/prepare-candidate', json={'rev': 1}).status_code == 403
    assert store.path.read_bytes() == before
