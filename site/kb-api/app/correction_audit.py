"""Read-only correction inspection, scoped to surviving conversations."""
import json
from datetime import datetime, timezone

from fastapi import APIRouter, Request

from . import listing

EXECUTIONS = ("kb_qa_input_revisions r JOIN kb_qa_input_executions e USING(input_revision_id) "
              "WHERE r.input_id=i.input_id")
DISPLAYED = "EXISTS(SELECT 1 FROM kb_qa_input_events v WHERE v.input_id=i.input_id AND v.kind='displayed')"
STATE = "IF(i.state='waiting' AND i.expires_at<=UTC_TIMESTAMP(6),'expired',i.state)"


def inputs_page(store, filters):
    cutoff = filters.get('cutoff') or datetime.now(timezone.utc).isoformat(timespec='microseconds')
    end = datetime.fromisoformat(cutoff.replace('Z','+00:00'))
    if end.tzinfo is not None:
        end = end.astimezone(timezone.utc).replace(tzinfo=None)
    size = listing.page_size(filters.get('page_size'))
    where = ['c.purged_at IS NULL','i.received_at<=%s']
    args = [end]
    def term(name, condition):
        value = filters.get(name)
        if value:
            where.append(condition)
            args.append(value)
    for key, col in [('conversation_id','conversation_id'),('input_id','input_id')]:
        term(key, 'i.'+col+'=%s')
    term('state', STATE+'=%s')
    term('raw', 'LOCATE(%s,i.raw_text)>0')
    for key,col in [('exec_id','exec_id'),('revision_id','input_revision_id'),('message_id','user_msg_id')]:
        if key=='revision_id':
            term(key, 'EXISTS(SELECT 1 FROM kb_qa_input_revisions r WHERE r.input_id=i.input_id AND r.input_revision_id=%s)')
        else:
            term(key, 'EXISTS(SELECT 1 FROM '+EXECUTIONS+' AND e.'+col+'=%s)')
    for key,field in [('release_id','release_id'),('mode','mode'),('outcome','outcome')]:
        term(key, "JSON_UNQUOTE(JSON_EXTRACT(i.detection,'$."+field+"'))=%s")
    if filters.get('displayed') in ('yes','no'):
        where.append(('' if filters['displayed']=='yes' else 'NOT ')+DISPLAYED)
    if filters.get('started') in ('yes','no'):
        where.append(('' if filters['started']=='yes' else 'NOT ')+'EXISTS(SELECT 1 FROM '+EXECUTIONS+')')
    if filters.get('candidate'):
        where.append("EXISTS(SELECT 1 FROM kb_qa_input_spans s JOIN JSON_TABLE(s.snapshot,'$.candidates[*]' "
                     "COLUMNS(t VARCHAR(255) PATH '$.text')) j ON TRUE WHERE s.input_id=i.input_id AND "
                     "(LOCATE(%s,JSON_UNQUOTE(JSON_EXTRACT(s.snapshot,'$.original')))>0 OR LOCATE(%s,j.t)>0))")
        args.extend([filters['candidate']]*2)
    for key,field in [('rule','rule_id'),('term','term_id')]:
        term(key, "EXISTS(SELECT 1 FROM kb_qa_input_spans s JOIN JSON_TABLE(s.snapshot,'$.matches[*]' "
             "COLUMNS(t VARCHAR(128) PATH '$."+field+"')) j ON TRUE WHERE s.input_id=i.input_id AND j.t=%s)")
    term('decision', "EXISTS(SELECT 1 FROM kb_qa_input_revisions r JOIN JSON_TABLE(r.decisions,'$[*]' "
                     "COLUMNS(a VARCHAR(32) PATH '$.action')) j ON TRUE WHERE r.input_id=i.input_id AND j.a=%s)")
    rng=listing.day_range(filters.get('since'), filters.get('until'))
    if rng:
        where.extend(['i.received_at>=%s','i.received_at<%s'])
        args.extend([rng['start_utc'],rng['end_utc']])
    cursor=listing.decode_cursor(filters.get('cursor'))
    if cursor:
        where.append('(i.received_at,i.input_id)<(%s,%s)')
        args.extend(cursor)
    sql = ("SELECT i.input_id,i.conversation_id,i.received_at,LEFT(i.raw_text,160) AS excerpt,"
           +STATE+" AS state,i.detection,"+DISPLAYED+" AS displayed,"
           "(SELECT COUNT(*) FROM "+EXECUTIONS+") AS execution_count,"
           "(SELECT GROUP_CONCAT(DISTINCT j.t ORDER BY j.t SEPARATOR '、') FROM kb_qa_input_spans s "
           "JOIN JSON_TABLE(s.snapshot,'$.candidates[*]' COLUMNS(t VARCHAR(255) PATH '$.text')) j ON TRUE "
           "WHERE s.input_id=i.input_id) AS candidates "
           "FROM kb_qa_inputs i JOIN kb_conversations c ON c.id=i.conversation_id WHERE "
           +' AND '.join(where)+' ORDER BY i.received_at DESC,i.input_id DESC LIMIT %s')
    with store.connect() as conn,conn.cursor() as cur:
        cur.execute(sql, (*args,size+1))
        rows=cur.fetchall()
    page,more=rows[:size], len(rows)>size
    for row in page:
        row['detection']=json.loads(row['detection'])
    nxt=listing.encode_cursor(page[-1]['received_at'],page[-1]['input_id']) if more else None
    return listing.envelope(page, next_cursor=nxt, has_more=more, time_field='输入接收时间',
                            data_cutoff=cutoff, note='总数未统计', selected_exec=filters.get('exec_id'))


def lookup(store, conv, kind, target):
    targets={
        'input':('kb_qa_inputs i','i.input_id'),
        'revision':('kb_qa_inputs i JOIN kb_qa_input_revisions r USING(input_id)','r.input_revision_id'),
        'message':('kb_qa_inputs i JOIN kb_qa_input_revisions r USING(input_id) JOIN kb_qa_input_executions e USING(input_revision_id)','e.user_msg_id'),
        'execution':('kb_qa_inputs i JOIN kb_qa_input_revisions r USING(input_id) JOIN kb_qa_input_executions e USING(input_revision_id)','e.exec_id'),
    }
    if kind not in targets or not target:
        raise ValueError('须指定一种有效目标和标识')
    table,column=targets[kind]
    with store.connect(autocommit=False) as conn,conn.cursor() as cur:
        cur.execute('SELECT id FROM kb_conversations WHERE id=%s AND purged_at IS NULL FOR SHARE',(conv,))
        if not cur.fetchone():
            return None
        cur.execute('SELECT i.input_id FROM '+table+' WHERE i.conversation_id=%s AND '+column+'=%s LIMIT 1',(conv,target))
        match=cur.fetchone()
        if not match:
            legacy = {'message':("kb_conv_messages","id"," AND role='user'"), 'execution':("qa_rounds","round_id","")}.get(kind)
            if legacy:
                table,col,extra=legacy
                cur.execute('SELECT 1 FROM '+table+' WHERE conv_id=%s AND '+col+'=%s'+extra,(conv,target))
                if cur.fetchone():
                    return {'collection_status':'legacy_uncollected','conversation_id':conv,'target_id':target,'target_type':kind}
            return None
        record=store._read(cur,match['input_id'])
    if record['state']=='waiting' and record['expires_at'] and record['expires_at']<=store.clock():
        record['state']='expired'
    record.update(collection_status='collected',target_type=kind,target_id=target)
    if kind=='execution':
        record['executions']=[e for e in record['executions'] if e['exec_id']==target]
        rid=record['executions'][0]['input_revision_id']
        record['revisions']=[r for r in record['revisions'] if r['input_revision_id']==rid]
    elif kind=='revision':
        record['revisions']=[r for r in record['revisions'] if r['input_revision_id']==target]
        record['executions']=[e for e in record['executions'] if e['input_revision_id']==target]
    return record


def audit_router(store, permitted, record_read):
    router=APIRouter(prefix='/api/kb/admin/input-corrections')
    def guarded(request, target, fetch):
        if not permitted(request.state.account,'对话审计'):
            return listing.error(403,'需要对话审计权限','forbidden')
        try:
            data=fetch()
            if data is None:
                return listing.error(404,'目标不存在或不可见','not_found')
            if not record_read(request, target):
                return listing.error(503,'审计暂不可用','audit_unavailable')
            return data
        except ValueError as exc:
            return listing.error(400,str(exc),'invalid_request')
        except Exception:
            return listing.error(503,'纠错记录读取失败，请重试','read_failed')
    @router.get('')
    def page(request: Request):
        return guarded(request,'correction-list',lambda:inputs_page(store,request.query_params))
    @router.get('/lookup')
    def detail(request: Request, conversation_id: str, target_type: str, target_id: str):
        return guarded(request,target_id,lambda:lookup(store,conversation_id,target_type,target_id))
    return router
