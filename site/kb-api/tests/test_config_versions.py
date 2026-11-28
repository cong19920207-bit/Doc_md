"""版本编号、发布说明归属和按权限读取精确历史快照。"""
import pytest

from app import main
from app.config_store import ConfigStore
from tests.test_auth_m1 import harness, _login  # noqa: F401
from tests.test_m3_admin_base import _role_user


def published_store(tmp_path):
    store = ConfigStore(tmp_path / 'config.json')
    initial = store.package_id
    store.save_draft({'temperature': 0.3}, store.draft_rev)
    first = store.publish(store.draft_rev, 'op1', '第一次修改温度')['package_id']
    store.save_draft({'temperature': 0.4}, store.draft_rev)
    second = store.publish(store.draft_rev, 'op2', '第二次修改温度')['package_id']
    return store, [initial, first, second]


def test_number_order_reason_and_exact_predecessor_survive_restart(tmp_path):
    store, ids = published_store(tmp_path)
    before = store.path.read_bytes()
    versions = store.snapshot()['versions']
    assert [v['id'] for v in versions] == ids[::-1]
    assert [v['number'] for v in versions] == [3, 2, 1]
    assert [v['reason'] for v in versions] == ['第二次修改温度', '第一次修改温度', None]
    assert [v['status'] for v in versions] == ['current', 'historical', 'historical']
    detail = store.version_detail(ids[-1])
    assert detail['version']['previous_id'] == ids[-2]
    assert detail['before']['temperature'] == 0.3
    assert detail['after']['temperature'] == 0.4
    assert store.version_detail(ids[0])['before'] is None
    assert ConfigStore(store.path).snapshot()['versions'] == versions
    assert store.path.read_bytes() == before, 'reading legacy data must not migrate or rewrite it'


def test_only_successful_publication_allocates_number(tmp_path):
    store, ids = published_store(tmp_path)
    versions = store.snapshot()['versions']
    store.save_draft({'temperature': 0.5}, store.draft_rev)
    store.discard(store.draft_rev)
    assert store.snapshot()['versions'] == versions
    store.save_draft({'temperature': 0.6}, store.draft_rev)
    store.release_gate = lambda *args: ('关键用例未通过', [])
    with pytest.raises(ValueError, match='关键用例未通过'):
        store.publish(store.draft_rev, 'op3', '不得通过')
    assert store.snapshot()['versions'] == versions
    store.release_gate = None
    result = store.publish(store.draft_rev, 'op3', '第三次修改')
    assert store.publish(store.draft_rev, 'op3', '重试') == result
    assert [v['number'] for v in store.snapshot()['versions']] == [4, 3, 2, 1]


def test_historical_missing_prompts_are_not_reconstructed_from_current_defaults(tmp_path):
    store, ids = published_store(tmp_path)
    store.history[0]['data']['prompts'] = {}
    store.packages[ids[0]]['prompts'] = {}
    assert store.version_detail(ids[0])['after']['prompts'] == {}
    with pytest.raises(KeyError):
        store.version_detail('missing')


@pytest.mark.parametrize('perms,prompt_visible,config_visible', [
    (['配置查看'], False, True), (['Prompt查看'], True, False),
    (['配置查看', 'Prompt查看'], True, True),
])
def test_detail_filters_both_snapshots(harness, monkeypatch, tmp_path, perms, prompt_visible, config_visible):
    client, auth = harness
    store, ids = published_store(tmp_path)
    monkeypatch.setattr(main, 'config_store', store)
    user = _role_user(auth, '版本阅读者', perms)
    assert _login(client, user, 'pw').status_code == 200
    before = store.path.read_bytes()
    response = client.get('/api/kb/config/versions/' + ids[-1])
    assert response.status_code == 200
    for snapshot in (response.json()['before'], response.json()['after']):
        assert ('system_prompt' in snapshot) == prompt_visible
        assert ('prompts' in snapshot) == prompt_visible
        assert ('temperature' in snapshot) == config_visible
        assert ('pools' in snapshot) == config_visible
    assert client.get('/api/kb/config/versions/missing').status_code == 404
    assert store.path.read_bytes() == before


def test_detail_requires_login_and_view_permission(harness, monkeypatch, tmp_path):
    client, auth = harness
    store, ids = published_store(tmp_path)
    monkeypatch.setattr(main, 'config_store', store)
    url = '/api/kb/config/versions/' + ids[-1]
    assert client.get(url).status_code == 401
    user = _role_user(auth, '无配置权限', ['知识问答'])
    assert _login(client, user, 'pw').status_code == 200
    assert client.get(url).status_code == 403
