"""Bind an explicit change of business object to a single previously answered task."""
import json
import re


# An explicit correction contains both the newly intended object and the rejected interpretation.
CORRECTION=re.compile(r"(?P<hint>.*?)我(?:刚才)?(?:说的|指的|的意思)(?:是|为)\s*(?P<new>[^，,。；;？?]+?)\s*[，,]\s*(?:我说的)?不是\s*(?P<old>[^，,。；;？?]+)[。？?]?$")


def resolve(store,account,conv,input_id,exec_id,user,query):
    match=CORRECTION.fullmatch(query.strip())
    if not match:
        return None
    old,new=(match[k].strip() for k in ('old','new'))
    if not old or not new or old==new:
        return None
    with store.owned(account,conv,input_id) as (cur,_,conversation):
        cur.execute("SELECT details FROM kb_qa_input_events WHERE input_id=%s AND action_key='amendment'",(input_id,))
        saved=cur.fetchone()
        if saved:
            return json.loads(saved['details'])
        cur.execute("SELECT a.round_id,a.exec_id,u.id AS user_msg_id,q.task_prep,e.input_revision_id "
                    "FROM kb_conv_messages a JOIN kb_conv_messages u ON u.conv_id=a.conv_id AND u.round_id=a.round_id AND u.role='user' "
                    "JOIN qa_rounds q ON q.round_id=a.exec_id LEFT JOIN kb_qa_input_executions e ON e.exec_id=u.exec_id "
                    "WHERE a.conv_id=%s AND a.role='assistant' AND a.is_current=1 AND a.completeness='complete' "
                    "AND a.round_seq>%s AND a.round_seq<%s ORDER BY a.round_seq DESC",(conv,conversation['clear_seq'],user['round_seq']))
        options=[]
        hint=match['hint'].strip('，,。 ：:')
        rounds=cur.fetchall()
        if re.search(r'上一(?:轮|题)|刚才那(?:轮|题)',hint):
            rounds=rounds[:1]
        explicit=re.search(r'[「“](.+?)[」”]',hint)
        for row in rounds:
            for task in (json.loads(row['task_prep'] or '{}').get('tasks') or []):
                goal=task.get('goal') or ''
                if old not in goal or (explicit and explicit[1] not in goal):
                    continue
                options.append(dict(target_exec_id=row['exec_id'],target_round_id=row['round_id'],
                                    target_user_msg_id=row['user_msg_id'],target_revision_id=row['input_revision_id'],
                                    task_id=task['task_id'],prior_goal=goal,corrected_goal=goal.replace(old,new)))
        if len(options)!=1:
            return {'status':'clarify','options':[o['prior_goal'] for o in options]}
        result=dict(options[0],status='bound',from_input_id=input_id,from_exec_id=exec_id,
                    previous_object=old,new_object=new,from_seq=user['seq'])
        store._event(cur,input_id,'amendment','task_amended',account,result)
        return result


def for_history(store,conv,before_seq,turns):
    if not turns:
        return {}
    identifiers=tuple(t['round_id'] for t in turns)
    with store.connect() as conn,conn.cursor() as cur:
        cur.execute("SELECT ev.details FROM kb_qa_input_events ev JOIN kb_qa_inputs i ON i.input_id=ev.input_id "
                    "WHERE i.conversation_id=%s AND ev.kind='task_amended' "
                    "AND JSON_UNQUOTE(JSON_EXTRACT(ev.details,'$.target_round_id')) IN %s "
                    "AND CAST(JSON_EXTRACT(ev.details,'$.from_seq') AS UNSIGNED)<%s ORDER BY ev.event_no",
                    (conv,identifiers,before_seq))
        result={}
        for row in cur.fetchall():
            item=json.loads(row['details'])
            result.setdefault(item['target_round_id'],{})[item['task_id']]=item
        return {key:list(values.values()) for key,values in result.items()}
