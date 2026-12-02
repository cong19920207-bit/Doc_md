"""User-facing notices derived from a specific revision and retrieval observation."""
import json


def notice(revision, spans, retrieved=False, detection=None):
    prefix = '本次只做了词库检查' if (detection or {}).get('model') == 'unavailable' else None
    if not revision or revision.get('source') == 'original':
        return prefix
    phrases = []
    if revision['source'] == 'edit':
        phrases.append('用户自行编辑了完整问句')
    else:
        for decision in revision['decisions']:
            action = decision['action']
            if action not in ('selected', 'auto'):
                continue
            span = spans[decision['ordinal']]
            term = next(c for c in span['candidates'] if c['term_id'] == decision['term_id'])
            if term.get('query_text'):
                phrases.append(f'按你的选择，此处「{span["original"]}」按「{term["query_text"]}」理解')
                continue
            who = '按你的选择' if action == 'selected' else '已自动修正'
            phrases.append(f'{who}，将「{span["original"]}」改为「{term["text"]}」')
    if not phrases:
        return prefix
    verb = '检索' if retrieved else '理解'
    if prefix:
        phrases.insert(0, prefix)
    return '。'.join(phrases) + f'。本次按「{revision["effective_text"]}」{verb}。'


def for_executions(store, conversation_id, exec_ids):
    if not exec_ids:
        return {}
    with store.connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT e.exec_id,e.facts,r.effective_text,r.source,r.decisions,i.detection,s.snapshot "
                    "FROM kb_qa_input_executions e JOIN kb_qa_input_revisions r USING(input_revision_id) "
                    "JOIN kb_qa_inputs i ON i.input_id=r.input_id "
                    "LEFT JOIN kb_qa_input_spans s ON s.input_id=i.input_id "
                    "WHERE i.conversation_id=%s AND e.exec_id IN %s ORDER BY e.exec_id,s.ordinal",
                    (conversation_id, tuple(exec_ids)))
        groups = {}
        for row in cur.fetchall():
            eid = row['exec_id']
            if eid not in groups:
                row['decisions'] = json.loads(row['decisions'])
                sent = json.loads(row['facts']).get('retrieval', {}).get('state') == 'sent'
                groups[eid] = (row, [], sent, json.loads(row['detection']))
            if row['snapshot']:
                groups[eid][1].append(json.loads(row['snapshot']))
    return {eid: notice(*args) for eid, args in groups.items()}
