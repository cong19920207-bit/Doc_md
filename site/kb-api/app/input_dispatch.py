"""Accept a revision and persist a dispatch in the same MySQL transaction."""
from __future__ import annotations

from contextlib import contextmanager
from datetime import timedelta
import json

from .auth_store import use_memory_auth
from .conv_store import RUN_LEASE_SEC
from .input_store import encoded
from .logs import RUNTIME_SCHEMA_VER
from .util import uid


def permit_at_commit(cur,account,session_id,live_permission):
    if use_memory_auth():
        return live_permission()
    cur.execute("SELECT a.role_id,r.is_super FROM kb_accounts a JOIN kb_roles r ON r.id=a.role_id "
                "JOIN kb_sessions s ON s.account_id=a.id WHERE a.id=%s AND a.enabled=1 AND s.id=%s "
                "AND s.revoked_at IS NULL AND s.expires_at>UTC_TIMESTAMP(6) FOR SHARE",(account,session_id))
    row=cur.fetchone()
    if not row or row['is_super']:
        return bool(row)
    cur.execute("SELECT role_id FROM kb_role_permissions WHERE role_id=%s AND perm_code=%s FOR SHARE",
                (row['role_id'],'知识问答'))
    return bool(cur.fetchone())


def accept(store,account,session_id,conv,ident,revision,config,live_permission):
    with store.owned(account,conv,ident) as (cur,row,conversation):
        if not permit_at_commit(cur,account,session_id,live_permission):
            raise PermissionError('知识问答权限已失效')
        cur.execute("SELECT r.* FROM kb_qa_input_revisions r WHERE input_id=%s AND input_revision_id=%s",(ident,revision))
        selected=cur.fetchone()
        if not selected:
            raise ValueError('无有效定稿')
        cur.execute("SELECT exec_id FROM kb_qa_input_dispatch WHERE input_id=%s AND request_key='first'",(ident,))
        prior=cur.fetchone()
        if prior:
            return prior['exec_id']
        if row['state']!='finalized':
            raise ValueError('输入未处于待受理状态')
        now=store.clock()
        if conversation['save_block_exec_id']:
            raise ValueError('上一条回答待补存')
        if conversation['run_exec_id'] and conversation['run_until'] and conversation['run_until']>=now:
            raise ValueError('会话忙，请重试')
        snapshot=config()
        package=snapshot['_package_id']
        deadline=now+timedelta(seconds=RUN_LEASE_SEC)
        seq=conversation['last_seq']+1
        exec_id,msg_id,round_id=uid('qi'),uid('m'),uid('lr')
        cur.execute("UPDATE kb_conversations SET last_seq=%s,run_exec_id=%s,run_until=%s,updated_at=%s WHERE id=%s",
                    (seq,exec_id,deadline,now,conv))
        cur.execute("INSERT INTO kb_conv_messages(id,conv_id,seq,round_id,round_seq,exec_id,role,content,client_request_id,created_at) "
                    "VALUES(%s,%s,%s,%s,%s,%s,'user',%s,%s,%s)",(msg_id,conv,seq,round_id,seq,exec_id,row['raw_text'],row['request_id'],now))
        _record_round(cur,exec_id,conv,now,selected['effective_text'],account,round_id,'send',msg_id,row['request_id'],package)
        _dispatch(cur,exec_id,revision,msg_id,round_id,package,ident,'first',snapshot,now,deadline)
        cur.execute("UPDATE kb_qa_inputs SET state='accepted' WHERE input_id=%s",(ident,))
        store._event(cur,ident,'first-accept','accepted',account,{'exec_id':exec_id,'input_revision_id':revision,'package':package})
        return exec_id


def _record_round(cur,exec_id,conv,now,query,account,round_id,op_type,msg_id,request_key,package):
    cur.execute("INSERT INTO qa_rounds(round_id,conv_id,created_at,updated_at,original_query,status,user_id,"
                "schema_ver,logical_round_id,op_type,user_msg_id,exec_state,check_status,msg_save,runtime_save,"
                "client_request_id,config_package_id) VALUES(%s,%s,%s,%s,%s,'running',%s,%s,%s,%s,%s,"
                "'running','not_run','pending','partial',%s,%s)",(exec_id,conv,now,now,query,account,
                RUNTIME_SCHEMA_VER,round_id,op_type,msg_id,request_key,package))


def _dispatch(cur,exec_id,revision,msg_id,round_id,package,ident,key,snapshot,now,deadline):
    cur.execute("INSERT INTO kb_qa_input_executions VALUES(%s,%s,%s,%s,%s,'accepted',JSON_OBJECT('retrieval',JSON_OBJECT('state','not_reached')))",
                (exec_id,revision,msg_id,round_id,package))
    cur.execute("INSERT INTO kb_qa_input_dispatch VALUES(%s,%s,%s,'pending',%s,%s,%s)",
                (exec_id,ident,key,encoded(snapshot),now,deadline))


def regenerate(store,account,session_id,conv,logical,request_key,config,live_permission):
    with store.connect(autocommit=False) as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM kb_conversations WHERE id=%s AND account_id=%s AND hidden_at IS NULL "
                    "AND purged_at IS NULL FOR UPDATE",(conv,account))
        conversation=cur.fetchone()
        if not conversation:
            raise LookupError('会话不可用')
        if not permit_at_commit(cur,account,session_id,live_permission):
            raise PermissionError
        cur.execute("SELECT q.round_id,q.logical_round_id FROM qa_rounds q JOIN kb_conv_messages u ON q.user_msg_id=u.id WHERE q.conv_id=%s AND q.client_request_id=%s "
                    "AND q.op_type='refresh' AND u.round_seq>%s",(conv,request_key,conversation['clear_seq']))
        prior=cur.fetchone()
        if prior:
            if prior['logical_round_id']!=logical:
                raise ValueError('重试标识已用于其他问题')
            return {'exec_id':prior['round_id'],'existing':True}
        cur.execute("SELECT COUNT(*) n FROM kb_conv_clears WHERE conv_id=%s",(conv,))
        if store._current(cur,conv,cur.fetchone()['n']):
            raise ValueError('请先处理本会话待确认或待受理的问题')
        now=store.clock()
        if conversation['save_block_exec_id']:
            raise ValueError('上一条回答待补存')
        if conversation['run_exec_id'] and conversation['run_until'] and conversation['run_until']>=now:
            raise ValueError('会话忙，请稍后重试')
        cur.execute("SELECT u.*,r.input_id,r.input_revision_id,r.effective_text FROM kb_conv_messages u "
                    "LEFT JOIN kb_qa_input_executions e ON e.exec_id=u.exec_id "
                    "LEFT JOIN kb_qa_input_revisions r ON r.input_revision_id=e.input_revision_id "
                    "WHERE u.conv_id=%s AND u.round_id=%s AND u.role='user' AND u.round_seq>%s "
                    "AND EXISTS(SELECT 1 FROM kb_conv_messages a WHERE a.conv_id=u.conv_id AND a.round_id=u.round_id "
                    "AND a.role='assistant')",(conv,logical,conversation['clear_seq']))
        user=cur.fetchone()
        if not user:
            raise LookupError('未找到要重新生成的回答')
        exec_id=uid('qr')
        snapshot=config()
        deadline=now+timedelta(seconds=RUN_LEASE_SEC)
        cur.execute("UPDATE kb_conversations SET run_exec_id=%s,run_until=%s WHERE id=%s",(exec_id,deadline,conv))
        _record_round(cur,exec_id,conv,now,user['effective_text'] or user['content'],account,logical,'refresh',
                      user['id'],request_key,snapshot['_package_id'])
        if user['input_id']:
            _dispatch(cur,exec_id,user['input_revision_id'],user['id'],logical,snapshot['_package_id'],
                      user['input_id'],'refresh:'+request_key,snapshot,now,deadline)
            store._event(cur,user['input_id'],'refresh:'+request_key,'regenerated',account,{'exec_id':exec_id})
        conn.commit()
        return {'exec_id':exec_id,'user':user,'config':snapshot,'deadline':deadline}


def recoverable(store):
    with store.connect() as conn,conn.cursor() as cur:
        cur.execute("SELECT exec_id FROM kb_qa_input_dispatch WHERE phase IN ('pending','external') ORDER BY accepted_at")
        return [row['exec_id'] for row in cur.fetchall()]


@contextmanager
def claim(store,exec_id):
    # Connection-owned lock is released by MySQL after a process crash.
    with store.connect() as conn,conn.cursor() as cur:
        cur.execute("SELECT GET_LOCK(%s,0) won",('qa-dispatch:'+exec_id,))
        if not cur.fetchone()['won']:
            yield None
            return
        cur.execute("SELECT d.*,r.effective_text,r.input_revision_id,r.decisions,r.source,e.user_msg_id,i.raw_text,i.detection,i.account_id,i.conversation_id,q.exec_state,q.op_type,q.logical_round_id "
                    "FROM kb_qa_input_dispatch d JOIN kb_qa_input_executions e ON e.exec_id=d.exec_id "
                    "JOIN kb_qa_input_revisions r ON r.input_revision_id=e.input_revision_id "
                    "JOIN kb_qa_inputs i ON i.input_id=d.input_id JOIN qa_rounds q ON q.round_id=d.exec_id "
                    "JOIN kb_conversations c ON c.id=i.conversation_id WHERE d.exec_id=%s AND c.purged_at IS NULL",(exec_id,))
        row=cur.fetchone()
        if not row or row['phase']=='done':
            yield None
            return
        row['config_snapshot']=json.loads(row['config_snapshot'])
        row['decisions']=json.loads(row['decisions'])
        row['detection']=json.loads(row['detection'])
        cur.execute('SELECT snapshot FROM kb_qa_input_spans WHERE input_id=%s ORDER BY ordinal',(row['input_id'],))
        row['spans']=[json.loads(s['snapshot']) for s in cur.fetchall()]
        cur.execute("SELECT * FROM kb_conv_messages WHERE id=%s",(row['user_msg_id'],))
        row['user_row']=cur.fetchone()
        yield row


def external(store,exec_id):
    with store.connect() as conn,conn.cursor() as cur:
        cur.execute("UPDATE kb_qa_input_dispatch SET phase='external' WHERE exec_id=%s AND phase='pending'",(exec_id,))
        if cur.rowcount!=1:
            raise RuntimeError('dispatch_already_started')


def record_facts(store, exec_id, **facts):
    """Only update a surviving binding. A late result cannot recreate a purged row."""
    with store.connect() as conn, conn.cursor() as cur:
        cur.execute("UPDATE kb_qa_input_executions e JOIN kb_qa_input_dispatch d USING(exec_id) JOIN kb_qa_inputs i ON i.input_id=d.input_id JOIN kb_conversations c ON c.id=i.conversation_id SET e.facts=JSON_MERGE_PATCH(e.facts,%s) WHERE e.exec_id=%s AND c.purged_at IS NULL",
                    (encoded(facts), exec_id))


def execution_facts(store, exec_id):
    with store.connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT e.exec_id,e.input_revision_id,e.config_version,e.status,e.facts "
                    "FROM kb_qa_input_executions e WHERE e.exec_id=%s", (exec_id,))
        row = cur.fetchone()
        if row:
            row['facts'] = json.loads(row['facts'])
        return row


def complete(store,exec_id,error=None):
    with store.connect(autocommit=False) as conn,conn.cursor() as cur:
        if error:
            state='failed' if error=='exec_timeout' else 'interrupted'
            cur.execute("UPDATE qa_rounds SET status=%s,exec_state=%s,error_type=%s,finished_at=UTC_TIMESTAMP(6),"
                        "updated_at=UTC_TIMESTAMP(6) WHERE round_id=%s AND exec_state='running'",
                        ('gen_fail' if state=='failed' else state,state,error,exec_id))
        cur.execute("UPDATE kb_qa_input_executions e JOIN qa_rounds q ON q.round_id=e.exec_id "
                    "SET e.status=q.exec_state, e.facts=JSON_SET(e.facts,'$.execution', JSON_OBJECT('route',q.route,'status',q.exec_state,'error',q.error_type,'check_status',q.check_status)) WHERE e.exec_id=%s",(exec_id,))
        cur.execute("UPDATE kb_qa_input_dispatch SET phase='done' WHERE exec_id=%s",(exec_id,))
        cur.execute("UPDATE kb_conversations SET run_exec_id=NULL,run_until=NULL WHERE run_exec_id=%s",(exec_id,))
        conn.commit()


def phase(store,exec_id):
    with store.connect() as conn,conn.cursor() as cur:
        cur.execute('SELECT phase FROM kb_qa_input_dispatch WHERE exec_id=%s',(exec_id,))
        row=cur.fetchone()
        return row['phase'] if row else None
