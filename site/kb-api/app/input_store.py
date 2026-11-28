"""Immutable question receipts, their frozen suggestions and independently keyed actions."""
from __future__ import annotations

import json
import logging
from contextlib import contextmanager

import pymysql
from pathlib import Path

from .msg_store import MysqlMsgRepo
from .util import uid


def encoded(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False)


def decoded(row, *fields):
    result = dict(row)
    for field in fields:
        result[field] = json.loads(result[field])
    return result


class InputStore:
    def __init__(self, connect=None):
        self.connect = connect or MysqlMsgRepo()._conn

    @contextmanager
    def surviving_conversation(self, conv_id):
        with self.connect(autocommit=False) as conn, conn.cursor() as cur:
            cur.execute('SELECT id FROM kb_conversations WHERE id=%s AND purged_at IS NULL FOR SHARE',(conv_id,))
            yield bool(cur.fetchone())

    def ensure_schema(self):
        sql = (Path(__file__).resolve().parents[1] / 'sql' / 'init.sql').read_text('utf-8')
        schema = sql.split('-- BEGIN input correction schema\n', 1)[1].split('-- END input correction schema', 1)[0]
        try:
            with self.connect() as conn, conn.cursor() as cur:
                for statement in schema.strip().rstrip(';').split(';'):
                    cur.execute(statement)
        except pymysql.MySQLError as exc:
            logging.getLogger(__name__).warning("Input storage schema unavailable: %s", type(exc).__name__)
            return False
        return True

    @staticmethod
    def _event(cur, input_id, key, kind, actor, details):
        cur.execute(
            "INSERT INTO kb_qa_input_events(input_id,action_key,kind,actor_id,details) "
            "VALUES(%s,%s,%s,%s,%s) ON DUPLICATE KEY UPDATE event_no=event_no",
            (input_id, key, kind, actor, encoded(details)),
        )

    def event(self, input_id, key, kind, actor, details):
        with self.connect() as conn, conn.cursor() as cur:
            self._event(cur, input_id, key, kind, actor, details)

    @staticmethod
    def _spans(cur,input_id,raw_text,spans):
        for ordinal, span in enumerate(spans):
            start, end = span['start_cp'], span['end_cp']
            if not 0 <= start < end <= len(raw_text) or raw_text[start:end] != span['original']:
                raise ValueError('invalid_original_range')
            cur.execute("INSERT INTO kb_qa_input_spans(input_id,ordinal,start_cp,end_cp,snapshot) "
                        "VALUES(%s,%s,%s,%s,%s)", (input_id, ordinal, start, end, encoded(span)))

    def receive(self, account_id, conversation_id, request_id, raw_text, *, detection=None, spans=(), before_insert=None):
        if not request_id or len(request_id) > 64 or not raw_text.strip():
            raise ValueError('invalid_input')
        with self.connect(autocommit=False) as conn, conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM kb_conversations WHERE id=%s AND account_id=%s "
                "AND hidden_at IS NULL AND purged_at IS NULL FOR UPDATE", (conversation_id, account_id),
            )
            if not cur.fetchone():
                raise LookupError('conversation_unavailable')
            cur.execute("SELECT input_id,raw_text FROM kb_qa_inputs WHERE conversation_id=%s AND request_id=%s",
                        (conversation_id, request_id))
            previous = cur.fetchone()
            if previous:
                if previous['raw_text'] != raw_text:
                    raise ValueError('request_text_conflict')
                return previous['input_id']
            cur.execute('SELECT COUNT(*) n FROM kb_conv_clears WHERE conv_id=%s', (conversation_id,))
            clear_count = cur.fetchone()['n']
            if before_insert:
                before_insert(cur, clear_count)
            input_id = uid('in')
            cur.execute(
                "INSERT INTO kb_qa_inputs(input_id,conversation_id,account_id,request_id,raw_text,state,detection) "
                "VALUES(%s,%s,%s,%s,%s,'received',%s)",
                (input_id, conversation_id, account_id, request_id, raw_text, encoded(detection or {})),
            )
            self._event(cur,input_id,'receive','received',account_id,{'clear_count':clear_count})
            self._spans(cur,input_id,raw_text,spans)
            if spans:
                self._event(cur, input_id, 'matches', 'candidates_generated', 'system', detection or {})
            conn.commit()
            return input_id

    def read(self, input_id):
        with self.connect(autocommit=False) as conn, conn.cursor() as cur:
            return self._read(cur,input_id)

    @staticmethod
    def _read(cur,input_id):
        cur.execute("SELECT * FROM kb_qa_inputs WHERE input_id=%s", (input_id,))
        row = cur.fetchone()
        if not row:
            return None
        result = decoded(row, 'detection')
        cur.execute("SELECT snapshot FROM kb_qa_input_spans WHERE input_id=%s ORDER BY ordinal", (input_id,))
        result['spans'] = [json.loads(r['snapshot']) for r in cur.fetchall()]
        cur.execute("SELECT * FROM kb_qa_input_events WHERE input_id=%s ORDER BY event_no", (input_id,))
        result['events'] = [decoded(r, 'details') for r in cur.fetchall()]
        cur.execute("SELECT * FROM kb_qa_input_revisions WHERE input_id=%s ORDER BY created_at,input_revision_id",
                    (input_id,))
        result['revisions'] = [decoded(r, 'decisions') for r in cur.fetchall()]
        cur.execute("SELECT e.* FROM kb_qa_input_executions e JOIN kb_qa_input_revisions r "
                    "ON r.input_revision_id=e.input_revision_id WHERE r.input_id=%s ORDER BY e.exec_id", (input_id,))
        result['executions'] = [decoded(r, 'facts') for r in cur.fetchall()]
        return result

    def message_input(self, message_id):
        with self.connect() as conn, conn.cursor() as cur:
            cur.execute("SELECT m.id,m.conv_id,m.content,r.input_id,r.input_revision_id,r.effective_text "
                        "FROM kb_conv_messages m LEFT JOIN kb_qa_input_executions e ON e.user_msg_id=m.id "
                        "LEFT JOIN kb_qa_input_revisions r ON r.input_revision_id=e.input_revision_id "
                        "WHERE m.id=%s AND m.role='user' ORDER BY r.created_at LIMIT 1", (message_id,))
            row = cur.fetchone()
            if row:
                row['collection_status'] = 'collected' if row['input_id'] else 'legacy_uncollected'
            return row
