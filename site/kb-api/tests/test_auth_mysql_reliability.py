"""真实 MySQL 事务验收；只允许显式提供本轮创建的独立测试库。"""
from __future__ import annotations

import json
import os
import threading
from datetime import datetime, timedelta
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest

from app import settings
from app.auth_store import AuthStore, AuthUnavailable, MysqlAuthRepo, ROLE_USER_ID, verify_password


@pytest.fixture
def mysql_auth(monkeypatch):
    database = os.environ.get("KB_AUTH_MYSQL_TEST_DATABASE", "")
    if not database:
        pytest.skip("needs an isolated auth_fix_test_ MySQL database")
    assert database.startswith("auth_fix_test_"), "never run against the working database"
    for field, value in {
        "MYSQL_HOST": os.environ.get("KB_AUTH_MYSQL_TEST_HOST", "127.0.0.1"),
        "MYSQL_PORT": int(os.environ.get("KB_AUTH_MYSQL_TEST_PORT", "18772")),
        "MYSQL_USER": os.environ["KB_AUTH_MYSQL_TEST_USER"],
        "MYSQL_PASSWORD": os.environ["KB_AUTH_MYSQL_TEST_PASSWORD"],
        "MYSQL_DATABASE": database,
    }.items():
        monkeypatch.setattr(settings, field, value)
    store = AuthStore(MysqlAuthRepo())
    assert store.ensure_schema()
    store.bootstrap_if_empty("test-bootstrap", "test-only-password")
    name = "test-" + uuid4().hex[:12]
    account = store.create_account(name, "old-password", ROLE_USER_ID)
    return store, account


def test_mysql_expired_lock_requires_five_new_failures(mysql_auth):
    store, account = mysql_auth
    start = datetime(2026, 10, 11, 0, 0, 0)
    for cycle in range(2):
        now = start + timedelta(minutes=15 * cycle)
        store.set_now(now)
        for count in range(1, 6):
            rejected = store.login(account["username"], "wrong")
            assert rejected["status"] == 401 and not rejected["locked"]
            lock = store.repo.get_lock(account["username"])
            assert lock["fail_count"] == count
            assert lock["locked_until"] == (now + timedelta(minutes=15) if count == 5 else None)
        assert store.login(account["username"], "old-password")["locked"]
    store.set_now(start + timedelta(minutes=30))
    assert store.login(account["username"], "old-password")["ok"]
    lock = store.repo.get_lock(account["username"])
    assert lock["fail_count"] == 0 and lock["locked_until"] is None


def test_mysql_password_commit_revokes_all_sessions(mysql_auth):
    store, account = mysql_auth
    first = store.login(account["username"], "old-password")["session_id"]
    second = store.login(account["username"], "old-password")["session_id"]
    assert store.change_password(account, "old-password", "new-password")["ok"]
    assert store.get_live_account(first) is None
    assert store.get_live_account(second) is None
    assert not store.login(account["username"], "old-password")["ok"]
    assert store.login(account["username"], "new-password")["ok"]


def test_mysql_revoke_error_rolls_back_password_and_allows_retry(mysql_auth, monkeypatch):
    store, account = mysql_auth
    sid = store.login(account["username"], "old-password")["session_id"]
    connect = store.repo._conn

    def failing_connection():
        conn = connect()

        def reject_revoke(sql, before):
            if before and sql.startswith("UPDATE kb_sessions SET revoked_at"):
                # 在第二步由真实数据库报错，不需要修改服务器全局配置或创建触发器。
                with conn.cursor() as cur:
                    cur.execute("SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test revoke failure'")

        return ObservedConnection(conn, reject_revoke)

    with monkeypatch.context() as fault:
        fault.setattr(store.repo, "_conn", failing_connection)
        with pytest.raises(AuthUnavailable):
            store.change_password(account, "old-password", "new-password")
        current = store.repo.get_account(account["id"])
        assert verify_password("old-password", current["password_hash"])
        assert not verify_password("new-password", current["password_hash"])
        assert store.get_live_account(sid) is not None
    assert store.change_password(account, "old-password", "new-password")["ok"]
    assert store.get_live_account(sid) is None


class ObservedCursor:
    """只观察真实 SQL 时序，查询、事务和行锁均由 MySQL 执行。"""
    def __init__(self, cursor, observe):
        self.cursor, self.observe = cursor, observe

    def __enter__(self):
        self.cursor.__enter__()
        return self

    def __exit__(self, *args):
        return self.cursor.__exit__(*args)

    def __getattr__(self, name):
        return getattr(self.cursor, name)

    def execute(self, sql, args=None):
        self.observe(sql, before=True)
        result = self.cursor.execute(sql, args)
        self.observe(sql, before=False)
        return result


class ObservedConnection:
    def __init__(self, conn, observe):
        self.conn, self.observe = conn, observe

    def __enter__(self):
        self.conn.__enter__()
        return self

    def __exit__(self, *args):
        return self.conn.__exit__(*args)

    def __getattr__(self, name):
        return getattr(self.conn, name)

    def cursor(self):
        return ObservedCursor(self.conn.cursor(), self.observe)


def test_mysql_concurrent_old_password_login_cannot_survive_change(mysql_auth, monkeypatch):
    changing, account = mysql_auth
    sid = changing.login(account["username"], "old-password")["session_id"]
    before_audits = {row["id"] for row in changing.list_audits()}
    logging_in = AuthStore(MysqlAuthRepo())
    password_written, login_waiting, release = threading.Event(), threading.Event(), threading.Event()

    def observe_change(sql, before):
        if not before and sql.startswith("UPDATE kb_accounts SET password_hash"):
            password_written.set()
            assert release.wait(5), "test barrier timed out"

    def observe_login(sql, before):
        if before and "FOR UPDATE" in sql:
            login_waiting.set()

    change_conn, login_conn = changing.repo._conn, logging_in.repo._conn
    monkeypatch.setattr(changing.repo, "_conn", lambda: ObservedConnection(change_conn(), observe_change))
    monkeypatch.setattr(logging_in.repo, "_conn", lambda: ObservedConnection(login_conn(), observe_login))
    with ThreadPoolExecutor(max_workers=2) as pool:
        change = pool.submit(changing.change_password, account, "old-password", "new-password")
        try:
            assert password_written.wait(3)
            login = pool.submit(logging_in.login, account["username"], "old-password", "198.51.100.7")
            assert login_waiting.wait(3)
        finally:
            release.set()
        assert change.result(timeout=5)["ok"]
        assert login.result(timeout=5)["status"] == 401
    audits = [row for row in changing.list_audits() if row["id"] not in before_audits]
    failures = [row for row in audits if row["action"] == "login_fail"]
    assert len(failures) == 1
    failure = failures[0]
    assert failure["actor_id"] == account["id"]
    assert failure["actor_username"] == account["username"]
    assert failure["ip"] == "198.51.100.7"
    assert failure["created_at"]
    assert failure["result"] == "failed"
    assert failure["detail"].get("reason")
    assert not any(row["action"] == "login_success" for row in audits)
    dumped = json.dumps(failure, ensure_ascii=False, default=str)
    assert "old-password" not in dumped and "new-password" not in dumped
    assert account["password_hash"] not in dumped
    assert changing.repo.get_account(account["id"])["password_hash"] not in dumped
    assert changing.get_live_account(sid) is None
    assert logging_in.login(account["username"], "new-password")["ok"]
