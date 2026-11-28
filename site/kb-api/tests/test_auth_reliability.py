"""退出、改密、认证故障及完整来源边界；预期来自本轮修复约定。"""
from __future__ import annotations

import json
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app import auth_store, main, settings
from tests.test_auth_m1 import COOKIE, _login, harness  # noqa: F401


def unavailable(*args, **kwargs):
    raise RuntimeError("simulated auth storage failure")


@pytest.mark.parametrize("username", ["admin", "missing-review-user"])
@pytest.mark.parametrize("after_expiry", [-1, 0, 1])
def test_login_lock_expiry_restarts_fail_count(harness, username, after_expiry):
    client, store = harness
    start = datetime(2026, 10, 11, 0, 0, 0)
    store.set_now(start)
    for _ in range(5):
        assert _login(client, username, "wrong").status_code == 401
    expires = start + timedelta(minutes=15)
    store.set_now(expires + timedelta(seconds=after_expiry))
    rejected = _login(client, username, "wrong")
    assert rejected.status_code == 401
    lock = store.repo.get_lock(username)
    if after_expiry < 0:
        assert rejected.json()["message"] == auth_store.LOGIN_LOCK_MSG
        assert lock["fail_count"] == 5
        assert lock["locked_until"] == expires
    else:
        assert rejected.json()["message"] == auth_store.LOGIN_FAIL_MSG
        assert lock["fail_count"] == 1
        assert lock["locked_until"] is None


def test_expired_lock_requires_five_new_failures_and_success_clears_count(harness):
    client, store = harness
    start = datetime(2026, 10, 11, 0, 0, 0)
    for cycle in range(2):
        now = start + timedelta(minutes=15 * cycle)
        store.set_now(now)
        for count in range(1, 6):
            rejected = _login(client, "admin", "wrong")
            assert rejected.status_code == 401
            assert rejected.json()["message"] == auth_store.LOGIN_FAIL_MSG
            lock = store.repo.get_lock("admin")
            assert lock["fail_count"] == count
            assert lock["locked_until"] == (now + timedelta(minutes=15) if count == 5 else None)
        locked = _login(client, "admin", "secret")
        assert locked.status_code == 401 and locked.json()["message"] == auth_store.LOGIN_LOCK_MSG
    store.set_now(start + timedelta(minutes=30))
    assert _login(client, "admin", "secret").status_code == 200
    lock = store.repo.get_lock("admin")
    assert lock["fail_count"] == 0 and lock["locked_until"] is None


def test_logout_failure_keeps_cookie_and_can_retry(harness, monkeypatch):
    client, store = harness
    assert _login(client, "admin", "secret").status_code == 200
    sid = client.cookies.get(COOKIE)
    revoke = store.repo.revoke_session
    monkeypatch.setattr(store.repo, "revoke_session", unavailable)
    failed = client.post("/api/kb/auth/logout")
    assert failed.status_code == 503
    assert failed.json()["ok"] is False
    assert "set-cookie" not in failed.headers
    assert store.get_live_account(sid) is not None
    monkeypatch.setattr(store.repo, "revoke_session", revoke)
    assert client.post("/api/kb/auth/logout").status_code == 200
    assert store.get_live_account(sid) is None
    assert client.post("/api/kb/auth/logout").status_code == 200


@pytest.mark.parametrize("operation", ["get_session", "get_account", "get_role", "get_role_perms"])
def test_auth_read_failure_is_503_without_clearing_credentials(harness, monkeypatch, operation):
    client, store = harness
    assert _login(client, "admin", "secret").status_code == 200
    monkeypatch.setattr(store.repo, operation, unavailable)
    for path in ("/api/kb/auth/me", "/api/kb/auth/admin-gate", "/api/kb/conversations"):
        response = client.get(path)
        assert response.status_code == 503
        assert response.json()["code"] == "auth_unavailable"
        assert "set-cookie" not in response.headers


def test_public_health_survives_auth_read_failure(harness, monkeypatch):
    client, store = harness
    assert _login(client, "admin", "secret").status_code == 200
    monkeypatch.setattr(store.repo, "get_session", unavailable)
    monkeypatch.setattr(main, "_health", lambda: {"index_ready": False})
    assert client.get("/api/kb/health").status_code == 200


def test_password_revoke_failure_rolls_back_password(harness, monkeypatch):
    client, store = harness
    assert _login(client, "admin", "secret").status_code == 200
    sid = client.cookies.get(COOKIE)
    revoke = store.repo.revoke_account_sessions
    monkeypatch.setattr(store.repo, "revoke_account_sessions", unavailable)
    # 不把 Starlette 的未处理异常当成断言失败的替代品。
    fault_client = TestClient(main.app, raise_server_exceptions=False)
    failed = fault_client.post("/api/kb/auth/password", headers={"Cookie": COOKIE + "=" + sid},
                               json={"old_password": "secret", "new_password": "new-secret"})
    assert failed.status_code == 503
    assert "set-cookie" not in failed.headers
    monkeypatch.setattr(store.repo, "revoke_account_sessions", revoke)
    assert store.get_live_account(sid) is not None
    assert _login(client, "admin", "secret").status_code == 200
    assert _login(client, "admin", "new-secret").status_code == 401


def test_login_cannot_create_session_after_password_changed_during_verification(harness, monkeypatch):
    client, store = harness
    account = store.hydrate_account(store.repo.get_account_by_username("admin"))
    before_audits = {row["id"] for row in store.list_audits()}
    verify = auth_store.verify_password
    changed = False

    def verify_with_password_change(password, stored):
        nonlocal changed
        valid = verify(password, stored)
        if password == "secret" and valid and not changed:
            changed = True
            assert store.change_password(account, "secret", "new-secret")["ok"]
        return valid

    monkeypatch.setattr(auth_store, "verify_password", verify_with_password_change)
    rejected = client.post("/api/kb/auth/login", headers={"X-Forwarded-For": "198.51.100.7"},
                           json={"username": "admin", "password": "secret"})
    assert rejected.status_code == 401
    assert "set-cookie" not in rejected.headers
    audits = [row for row in store.list_audits() if row["id"] not in before_audits]
    failures = [row for row in audits if row["action"] == "login_fail"]
    assert len(failures) == 1
    failure = failures[0]
    assert failure["actor_id"] == account["id"]
    assert failure["actor_username"] == "admin"
    assert failure["ip"] == "198.51.100.7"
    assert failure["created_at"]
    assert failure["result"] == "failed"
    assert failure["detail"].get("reason")
    assert not any(row["action"] == "login_success" for row in audits)
    dumped = json.dumps(failure, ensure_ascii=False, default=str)
    assert "secret" not in dumped
    assert account["password_hash"] not in dumped
    assert store.repo.get_account(account["id"])["password_hash"] not in dumped
    assert _login(client, "admin", "new-secret").status_code == 200


@pytest.mark.parametrize("origin,expected", [
    ("http://testserver", 200),
    ("http://testserver:80", 200),
    ("http://testserver:9999", 403),
    ("https://testserver", 403),
    ("http://testserver.evil.example", 403),
    ("null", 403),
    ("http://testserver:broken", 403),
    ("http://testserver@evil.example", 403),
])
def test_write_origin_checks_scheme_host_and_port(harness, origin, expected):
    client, _ = harness
    response = client.post("/api/kb/auth/login", headers={"Origin": origin},
                           json={"username": "admin", "password": "secret"})
    assert response.status_code == expected


def test_trusted_origin_is_exact_and_referer_keeps_its_path(harness, monkeypatch):
    client, _ = harness
    monkeypatch.setattr(settings, "TRUSTED_ORIGINS", ("https://public.example:8443",))
    for header, source, expected in [
        ("Origin", "https://public.example:8443", 200),
        ("Origin", "https://public.example:9443", 403),
        ("Origin", "http://public.example:8443", 403),
        ("Referer", "http://testserver/login/?next=%2F", 200),
        ("Referer", "http://testserver:9999/login/", 403),
    ]:
        response = client.post("/api/kb/auth/login", headers={header: source},
                               json={"username": "admin", "password": "secret"})
        assert response.status_code == expected
    assert _login(client, "admin", "secret").status_code == 200  # 继续兼容无来源脚本。


def test_nonstandard_http_port_is_a_valid_same_origin(harness):
    _, _store = harness
    client = TestClient(main.app, base_url="http://localhost:18765")
    response = client.post("/api/kb/auth/login", headers={"Origin": "http://localhost:18765"},
                           json={"username": "admin", "password": "secret"})
    assert response.status_code == 200
