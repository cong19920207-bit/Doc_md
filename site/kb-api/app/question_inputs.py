"""User-scoped correction lifecycle. Conversation lock serializes mutations with clear/hide."""
from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timedelta
import json

from . import correction_detection, correction_settings, correction_notice
from .correction_match import CONTINUATION
from .input_store import InputStore, encoded
from .util import uid


class OpenQuestion(ValueError):
    def __init__(self, card):
        self.card = card
        super().__init__('这个会话已有待处理问题')


class QuestionInputs(InputStore):
    def __init__(self,connect=None,clock=datetime.utcnow):
        super().__init__(connect)
        self.clock=clock

    @contextmanager
    def owned(self,account,conv,ident):
        with self.connect(autocommit=False) as conn,conn.cursor() as cur:
            cur.execute('SELECT * FROM kb_conversations WHERE id=%s AND account_id=%s '
                        'AND hidden_at IS NULL AND purged_at IS NULL FOR UPDATE',(conv,account))
            conversation=cur.fetchone()
            if not conversation:
                raise LookupError('会话不可用')
            cur.execute("SELECT i.*, e.details AS receipt FROM kb_qa_inputs i JOIN kb_qa_input_events e "
                        "ON e.input_id=i.input_id AND e.action_key='receive' WHERE i.input_id=%s AND i.conversation_id=%s "
                        "AND i.account_id=%s FOR UPDATE",(ident,conv,account))
            row=cur.fetchone()
            if not row:
                raise LookupError('输入不可用')
            cur.execute('SELECT COUNT(*) n FROM kb_conv_clears WHERE conv_id=%s',(conv,))
            if cur.fetchone()['n']!=json.loads(row['receipt']).get('clear_count',0):
                raise LookupError('输入已随会话清空')
            if row['state']=='waiting' and self.clock()>=row['expires_at']:
                cur.execute("UPDATE kb_qa_inputs SET state='expired' WHERE input_id=%s",(ident,))
                self._event(cur,ident,'expiry','expired','system',{})
                row['state']='expired'
            yield cur,row,conversation
            conn.commit()

    @staticmethod
    def public(facts):
        spans=[dict(ordinal=i,start_cp=s['start_cp'],end_cp=s['end_cp'],original=s['original'],action=s['action'],
                    candidates=[{k:c[k] for k in ('term_id','text','label','changes') if k in c} for c in s['candidates']])
               for i,s in enumerate(facts['spans'])]
        revision=facts['revisions'][-1] if facts['revisions'] else None
        def utc(d):
            return d.isoformat()+'Z' if d else None
        return {'input_id':facts['input_id'],'conversation_id':facts['conversation_id'],'raw_text':facts['raw_text'],'client_request_id':facts['request_id'],
                'state':facts['state'],'spans':spans,'model_unavailable':facts['detection'].get('model')=='unavailable','received_at':utc(facts['received_at']),
                'wait_started_at':utc(facts['wait_started_at']),'expires_at':utc(facts['expires_at']),
                'displayed':any(e['kind']=='displayed' for e in facts['events']),
                'correction_notice':correction_notice.notice(revision, facts['spans'], detection=facts['detection']) if facts['state'] in ('finalized','accepted') else None,
                'revision':{k:revision[k] for k in ('input_revision_id','effective_text','source','decisions','actor_id')} if revision else None,
                'exec_id':next((e['details'].get('exec_id') for e in facts['events'] if e['kind']=='accepted'),None),
                'user_msg_id':facts['executions'][0]['user_msg_id'] if facts['executions'] else None}

    @staticmethod
    def _history(cur,conv,boundary):
        cur.execute("SELECT u.id AS user_msg_id,a.id AS assistant_msg_id,r.input_revision_id,"
                    "COALESCE(r.effective_text,u.content) AS effective_text FROM kb_conv_messages u "
                    "JOIN kb_conv_messages a ON a.conv_id=u.conv_id AND a.round_id=u.round_id AND a.role='assistant' "
                    "AND a.is_current=1 AND a.completeness='complete' AND a.source<>'migrated_ltd' "
                    "LEFT JOIN kb_qa_input_executions e ON e.exec_id=u.exec_id "
                    "LEFT JOIN kb_qa_input_revisions r ON r.input_revision_id=e.input_revision_id "
                    "WHERE u.conv_id=%s AND u.round_seq>%s AND u.role='user' AND u.source<>'migrated_ltd' "
                    "ORDER BY u.seq DESC LIMIT 3",(conv,boundary))
        return [dict(x,complete=True,conversation_id=conv) for x in reversed(cur.fetchall())]

    def _current(self, cur, conv, clear_count, *, include_accepted=False):
        # All callers already hold the owning conversation row lock. A range lock here
        # would also lock the gap for unrelated new conversations.
        states = ('received', 'waiting', 'finalized', 'accepted', 'expired', 'cancelled', 'abandoned') if include_accepted else ('received', 'waiting', 'finalized')
        cur.execute("SELECT i.input_id,i.state,i.expires_at FROM kb_qa_inputs i JOIN kb_qa_input_events e "
                    "ON e.input_id=i.input_id AND e.action_key='receive' WHERE i.conversation_id=%s AND i.state IN %s "
                    "AND JSON_EXTRACT(e.details,'$.clear_count')=%s ORDER BY i.received_at DESC,e.event_no DESC LIMIT 1",
                    (conv, states, clear_count))
        row = cur.fetchone()
        if row and row['state'] == 'waiting' and self.clock() >= row['expires_at']:
            cur.execute("UPDATE kb_qa_inputs SET state='expired' WHERE input_id=%s", (row['input_id'],))
            self._event(cur, row['input_id'], 'expiry', 'expired', 'system', {})
            row['state'] = 'expired'
            return row if include_accepted else None
        return row

    def current(self, account, conv):
        with self.connect(autocommit=False) as conn, conn.cursor() as cur:
            cur.execute("SELECT id FROM kb_conversations WHERE id=%s AND account_id=%s AND hidden_at IS NULL "
                        "AND purged_at IS NULL FOR UPDATE", (conv, account))
            if not cur.fetchone():
                raise LookupError('会话不可用')
            cur.execute("SELECT COUNT(*) n FROM kb_conv_clears WHERE conv_id=%s", (conv,))
            row = self._current(cur, conv, cur.fetchone()['n'], include_accepted=True)
            card = self.public(self._read(cur, row['input_id'])) if row else None
            conn.commit()
            return card

    def return_state(self,account,conv):
        with self.connect(autocommit=False) as conn, conn.cursor() as cur:
            cur.execute("SELECT clear_seq FROM kb_conversations WHERE id=%s AND account_id=%s AND hidden_at IS NULL "
                        "AND purged_at IS NULL FOR UPDATE",(conv,account))
            row=cur.fetchone()
            if not row:
                raise LookupError('会话不可用')
            cur.execute("SELECT COUNT(*) n FROM kb_conv_clears WHERE conv_id=%s",(conv,))
            epoch=cur.fetchone()['n']
            cur.execute("SELECT MAX(a.happened_at) last_action FROM kb_qa_inputs i JOIN kb_qa_input_events e "
                        "ON e.input_id=i.input_id AND e.action_key='receive' JOIN kb_qa_input_events a "
                        "ON a.input_id=i.input_id WHERE i.conversation_id=%s AND JSON_EXTRACT(e.details,'$.clear_count')=%s "
                        "AND a.actor_id=%s AND a.kind IN ('received','finalized','cancelled','abandoned','manual_retry','regenerated')",
                        (conv,epoch,account))
            action=cur.fetchone()['last_action']
            cur.execute("SELECT MAX(CASE WHEN q.op_type IN ('send','refresh') THEN q.created_at END) asked, MAX(CASE WHEN q.exec_state='completed' THEN q.finished_at END) finished "
                        "FROM qa_rounds q JOIN kb_conv_messages u ON u.conv_id=q.conv_id AND u.id=q.user_msg_id "
                        "WHERE q.conv_id=%s AND u.round_seq>%s AND u.source<>'migrated_ltd'",(conv,row['clear_seq']))
            history=cur.fetchone()
            active=max((t for t in (action,history['asked'],history['finished']) if t),default=None)
            now=self.clock()
            latest=self._current(cur,conv,epoch)
            pending=latest['input_id'] if latest and latest['state']=='waiting' else None
            conn.commit()
            return {'conversation_id':conv,'new_conversation':bool(active and now-active>timedelta(hours=2)),
                    'active_at':active.isoformat()+'Z' if active else None,'waiting_input_id':pending}

    def prepare(self,lexicon,account,conv,request_id,raw,replace_waiting=None,legacy_round=None):
        def guard(cur, clear_count):
            prior = self._current(cur, conv, clear_count)
            if prior and prior['state'] == 'waiting' and prior['input_id'] == replace_waiting:
                cur.execute("UPDATE kb_qa_inputs SET state='cancelled' WHERE input_id=%s", (replace_waiting,))
                self._event(cur, replace_waiting, 'replace:'+request_id, 'cancelled', account,
                            {'reason':'send_new_question','next_request_id':request_id})
            elif prior:
                raise OpenQuestion(self.public(self._read(cur, prior['input_id'])))
            elif replace_waiting:
                raise ValueError('原待确认问题状态已变化，请刷新后再发送')
        ident=self.receive(account,conv,request_id,raw,before_insert=guard)
        # A connection-scoped lock serializes retries of this input across workers. The
        # conversation transaction is released during inference and ownership is rechecked at freeze.
        with self.connect() as guard_conn, guard_conn.cursor() as guard_cur:
            # Stay below the connection read timeout on every individual wait.
            for _ in range(8):
                guard_cur.execute("SELECT GET_LOCK(%s, 2) AS acquired", ('kb-detect-' + ident,))
                if guard_cur.fetchone()['acquired'] == 1:
                    break
            else:
                return self.restore(account, conv, ident)
            with self.owned(account, conv, ident) as (cur, row, conversation):
                if legacy_round:
                    self._event(cur,ident,'legacy-send','legacy_upgrade',account,{'page_round':legacy_round})
                if row['state'] != 'received':
                    return self.public(self._read(cur, ident))
                history = self._history(cur, conv, conversation['clear_seq']) if CONTINUATION.search(raw) else []
            result = correction_detection.detect(lexicon, raw, conversation_id=conv, history=history)
            with self.owned(account, conv, ident) as (cur, row, _):
                if row['state'] != 'received':
                    return self.public(self._read(cur, ident))
                for span in result['spans']:
                    for candidate in span['candidates']:
                        candidate['term_id'] = uid('option')
                self._spans(cur,ident,raw,result['spans'])
                detection=result['detection']
                cur.execute('UPDATE kb_qa_inputs SET detection=%s WHERE input_id=%s',(encoded(detection),ident))
                self._event(cur,ident,'detection','detection_'+detection['mode'],'system',detection)
                if result['spans']:
                    self._event(cur,ident,'matches','candidates_generated','system',{'release_id':detection['release_id']})
                if any(s['action']=='suggest' for s in result['spans']):
                    hours=correction_settings.read(lexicon)['wait_hours']['value']
                    start=self.clock()
                    cur.execute("UPDATE kb_qa_inputs SET state='waiting',wait_started_at=%s,expires_at=%s WHERE input_id=%s",
                                (start,start+timedelta(hours=hours),ident))
                else:
                    decisions=[{'ordinal':i,'action':'auto' if s['action']=='auto' else 'protected',
                                'term_id':s['candidates'][0]['term_id'] if s['action']=='auto' else None}
                               for i,s in enumerate(result['spans'])]
                    source='auto' if any(x['action']=='auto' for x in decisions) else 'original'
                    self.finalize(cur,ident,result['preview'],source,'system',decisions,'auto-finalize')
                return self.public(self._read(cur,ident))

    def finalize(self,cur,ident,text,source,actor,decisions,key):
        revision=uid('ir')
        cur.execute('INSERT INTO kb_qa_input_revisions(input_revision_id,input_id,effective_text,source,actor_id,decisions) '
                    'VALUES(%s,%s,%s,%s,%s,%s)',(revision,ident,text,source,actor,encoded(decisions)))
        cur.execute("UPDATE kb_qa_inputs SET state='finalized' WHERE input_id=%s",(ident,))
        self._event(cur,ident,key,'finalized',actor,{'input_revision_id':revision,'decisions':decisions})

    def restore(self,account,conv,ident):
        with self.owned(account,conv,ident) as (cur,row,_):
            return self.public(self._read(cur,ident))

    def display(self,account,conv,ident,key):
        with self.owned(account,conv,ident) as (cur,row,_):
            if row['state']=='waiting':
                self._event(cur,ident,'display:'+key,'displayed',account,{})
            return self.public(self._read(cur,ident))

    def decide(self,account,conv,ident,body):
        with self.owned(account,conv,ident) as (cur,row,_):
            facts=self._read(cur,ident)
            if row['state']!='waiting':
                return self.public(facts)
            mode=body['mode']
            key='decision:'+body['action_id']
            if mode=='cancel':
                cur.execute("UPDATE kb_qa_inputs SET state='cancelled' WHERE input_id=%s",(ident,))
                self._event(cur,ident,key,'cancelled',account,{})
            else:
                raw=row['raw_text']
                spans=facts['spans']
                choices=body['choices']
                allowed={str(i) for i,s in enumerate(spans) if s['action']=='suggest'}
                if choices.keys()-allowed:
                    raise ValueError('选择位置与当前输入不符')
                if mode=='edit' and not (body.get('text') or '').strip():
                    raise ValueError('请填写完整问句')
                parts=[]
                decisions=[]
                pos=0
                for i,span in enumerate(spans):
                    chosen=None
                    original=span['original']
                    choice=choices.get(str(i))
                    if mode=='edit':
                        action='edited'
                    elif mode=='original':
                        action='kept'
                    elif span['action']=='keep':
                        action='protected'
                    elif span['action']=='auto':
                        chosen=span['candidates'][0]
                        action='auto'
                    elif choice is None or choice=='skip':
                        action='skipped'
                    elif choice=='keep':
                        action='kept'
                    else:
                        chosen=next((c for c in span['candidates'] if c['term_id']==choice),None)
                        if chosen is None:
                            raise ValueError('候选不属于这个位置')
                        action='selected'
                    parts.extend([raw[pos:span['start_cp']],chosen['text'] if chosen else original])
                    pos=span['end_cp']
                    decisions.append({'ordinal':i,'action':action,'term_id':chosen['term_id'] if chosen else None})
                parts.append(raw[pos:])
                text=body['text'] if mode=='edit' else ''.join(parts)
                self.finalize(cur,ident,text,mode,account,decisions,key)
            return self.public(self._read(cur,ident))

    def abandon(self,account,conv,ident,key):
        with self.owned(account,conv,ident) as (cur,row,_):
            if row['state']=='finalized':
                cur.execute("UPDATE kb_qa_inputs SET state='abandoned' WHERE input_id=%s",(ident,))
                self._event(cur,ident,'abandon:'+key,'abandoned',account,{})
            return self.public(self._read(cur,ident))

    def filter_legacy(self, conv, messages):
        # The original page assigns q / u / r IDs in order during the same click.
        # A matching completed historical answer always keeps its pair, even when its text repeats.
        with self.connect() as conn, conn.cursor() as cur:
            cur.execute("SELECT i.raw_text,i.request_id,e.details FROM kb_qa_inputs i JOIN kb_qa_input_events e "
                        "ON e.input_id=i.input_id AND e.action_key='legacy-send' WHERE i.conversation_id=%s",(conv,))
            receipts=cur.fetchall()
        if not receipts:
            return messages
        def stamp(value,prefix):
            parts=str(value or '').split('-')
            if len(parts)==3 and parts[0]==prefix:
                try:
                    return int(parts[1],36)
                except ValueError:
                    pass
            return None
        ignored=set()
        for receipt in receipts:
            round_id=json.loads(receipt['details'])['page_round']
            start,end=stamp(receipt['request_id'],'q'),stamp(round_id,'r')
            for index,message in enumerate(messages):
                if not isinstance(message,dict) or message.get('role')!='user' or message.get('text')!=receipt['raw_text']:
                    continue
                answer=messages[index+1] if index+1<len(messages) else {}
                if not isinstance(answer,dict):
                    continue
                if answer.get('round_id')==round_id and answer.get('role') in ('assistant','system'):
                    ignored.update((index,index+1))
                elif not answer or answer.get('role')=='user':
                    sent=stamp(message.get('id'),'u')
                    if None not in (start,end,sent) and start<=sent<=end:
                        ignored.add(index)
        return [m for index,m in enumerate(messages) if index not in ignored]

    def audit_read(self,conv,ident):
        with self.connect(autocommit=False) as conn,conn.cursor() as cur:
            cur.execute('SELECT id FROM kb_conversations WHERE id=%s AND purged_at IS NULL FOR SHARE',(conv,))
            if not cur.fetchone():
                return None
            cur.execute('SELECT input_id FROM kb_qa_inputs WHERE conversation_id=%s AND input_id=%s',(conv,ident))
            return self._read(cur,ident) if cur.fetchone() else None
