"""Run two real service startups against a dedicated correction_test_* MySQL fixture."""
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import subprocess
import sys
from uuid import uuid4

import pytest


def test_old_volume_two_starts_and_concurrent_receipts(tmp_path):
    from app import settings
    from app.input_store import InputStore

    database = os.environ.get('KB_CORRECTION_MYSQL_TEST_DATABASE')
    if not database:
        pytest.skip('requires a correction_test_* MySQL fixture')
    assert database.startswith('correction_test_') and settings.MYSQL_DATABASE == database
    assert settings.MYSQL_HOST in ('127.0.0.1', 'localhost')
    facts = InputStore()
    base = Path(__file__).resolve().parents[1]
    sql = (base / 'sql' / 'init.sql').read_text().split('-- BEGIN input correction schema')[0]
    run = uuid4().hex[:12]
    owner, conv, old_msg = 'actor-' + run, 'conv-' + run, 'msg-' + run
    old_text = ' 旧消息：ＶＩＰ😀\n第二行 '
    raw = '🐞虫子多少钱？ '
    span = dict(start_cp=1, end_cp=3, original='虫子', candidates=['充值'],
                strategy='isolated', reason='合成位置样例')
    with facts.connect() as conn, conn.cursor() as cur:
        sql = '\n'.join(line for line in sql.splitlines() if not line.lstrip().startswith('--'))
        for statement in sql.split(';'):
            if statement.strip().upper().startswith('CREATE TABLE'):
                cur.execute(statement)
        cur.execute("INSERT INTO kb_conversations(id,account_id,title,created_at,updated_at,last_seq) "
                    "VALUES(%s,%s,'fixture',NOW(),NOW(),1)", (conv, owner))
        cur.execute("INSERT INTO kb_conv_messages(id,conv_id,seq,round_id,round_seq,role,content,created_at) "
                    "VALUES(%s,%s,1,%s,1,'user',%s,NOW())", (old_msg, conv, 'old-' + run, old_text))

    def start():
        # Exercise the actual lifespan, omitting unrelated vector/model indexing.
        script = """import asyncio
from app import main
async def no_index():
    pass
main._startup_all = no_index
async def start():
    async with main.lifespan(main.app):
        pass
asyncio.run(start())
"""
        env = dict(os.environ, KB_AUTH_MEMORY='0', DATA_DIR=str(tmp_path), DASHSCOPE_API_KEY='', DEEPSEEK_API_KEY='')
        subprocess.run([sys.executable, '-c', script], env=env, cwd=base, check=True, timeout=60)

    def counts():
        with facts.connect() as conn, conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) n, COUNT(DISTINCT round_id) rounds FROM kb_conv_messages WHERE conv_id=%s", (conv,))
            msg = cur.fetchone()
            cur.execute("SELECT COUNT(*) n FROM qa_rounds WHERE conv_id=%s", (conv,))
            return msg['n'], msg['rounds'], cur.fetchone()['n']

    def verify_legacy():
        old = facts.message_input(old_msg)
        assert (old['id'], old['conv_id'], old['content']) == (old_msg, conv, old_text)
        assert old['collection_status'] == 'legacy_uncollected' and old['input_id'] is None

    start()
    verify_legacy()
    assert counts() == (1, 1, 0)

    def send():
        return facts.receive(owner, conv, 'send-1', raw, detection={'release_id': 'fixture-A'}, spans=[span])

    with pytest.raises(ValueError, match='invalid_original_range'):
        facts.receive(owner, conv, 'send-1', raw, spans=[dict(span, end_cp=2)])
    with facts.connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT COUNT(*) n FROM kb_qa_inputs WHERE conversation_id=%s", (conv,))
        assert cur.fetchone()['n'] == 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        ids = list(pool.map(lambda _: send(), range(8)))
    assert len(set(ids)) == 1
    input_id = ids[0]
    facts.event(input_id, 'display-1', 'displayed', owner, {'client': 'one'})
    facts.event(input_id, 'display-1', 'displayed', owner, {'client': 'two'})
    with pytest.raises(ValueError, match='request_text_conflict'):
        facts.receive(owner, conv, 'send-1', 'different')
    start()
    assert send() == input_id
    verify_legacy()
    stored = facts.read(input_id)
    assert stored['raw_text'] == raw and stored['account_id'] == owner
    assert stored['spans'] == [span] and stored['detection'] == {'release_id': 'fixture-A'}
    assert stored['revisions'] == [] and stored['executions'] == []
    assert [e['kind'] for e in stored['events']] == ['received', 'candidates_generated', 'displayed']
    assert stored['events'][-1]['details'] == {'client': 'one'}
    assert counts() == (1, 1, 0)
    print(f'old conversation={conv} message={old_msg} input={input_id} replay={send()} '
          f'events=3 new_messages=0 new_rounds=0 new_executions=0')
