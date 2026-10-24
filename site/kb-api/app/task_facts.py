# -*- coding: utf-8 -*-
"""Short verifiable task facts; no historical body or private reasoning."""
from copy import deepcopy


def short(value, limit=240):
    text = str(value or '')
    return text[:limit] + ('…' if len(text) > limit else '')


def reference(value):
    result = {k: deepcopy(value.get(k)) for k in ('message_id', 'exec_id', 'round_id', 'version_no',
                                                'content_scope', 'range', 'total_chars')}
    if value.get('question'):
        result['question'] = {'message_id': value['question'].get('message_id')}
    return result


def snapshot(body):
    body = body or {}
    tasks = []
    for t in body.get('tasks') or []:
        target = t.get('target') or {}
        tasks.append({k: deepcopy(t.get(k)) for k in ('task_id', 'mode', 'check', 'depends_on', 'gap_ids',
                                                     'history_requirement_ids', 'will_execute', 'already_delivered')})
        tasks[-1].update(goal=short(t.get('goal')), scope=short(t.get('scope')),
                         constraints=[short(c) for c in t.get('constraints') or []],
                         reason=short(t.get('reason') or t.get('query_blocked_reason') or t.get('recall_reason')),
                         target={k: short(target.get(k)) if k == 'text' else target.get(k)
                                 for k in ('kind', 'text', 'history_requirement_id')})
        tasks[-1]['already_delivered'] = t['task_id'] in (body.get('delivered_task_ids') or [])
    histories = []
    for h in body.get('history_requirements') or []:
        resolution = h.get('resolution') or {}
        histories.append({k: deepcopy(h.get(k)) for k in ('requirement_id', 'task_ids', 'purpose', 'required', 'required_scope', 'gap_id')})
        histories[-1].update(source={'kind': h['source']['kind'], 'quote': short(h['source']['quote'])},
            target={k: short(v) if k == 'clue' else v for k, v in h['target'].items()},
            resolution={'status': resolution.get('status'), 'reason': short(resolution.get('reason')),
                        'references': [reference(r) for r in resolution.get('references') or []]})
    return {'tasks': tasks, 'history_requirements': histories,
            'information_gaps': [{k: short(g.get(k)) if k == 'clue' else deepcopy(g.get(k))
                                  for k in ('gap_id', 'task_ids', 'type', 'required', 'status', 'candidates', 'clue')}
                                 for g in body.get('information_gaps') or []],
            'answer_groups': [{k: deepcopy(g.get(k)) for k in ('group_id', 'task_ids', 'policy')}
                              for g in body.get('answer_groups') or []],
            'response_constraint': short(body.get('response_constraint')),
            'excluded': [{'text': short(e.get('text')), 'reason': short(e.get('reason'))}
                         for e in body.get('excluded') or []],
            'outcome': body.get('outcome'), 'effective_task_ids': list(body.get('execute_task_ids') or [])}


class TaskFacts:
    def __init__(self):
        self.initial, self.current = None, None
        self.changes, self.consumer_calls, self.consumers = [], [], {}

    def begin(self, router, body=None):
        self.initial = snapshot(body) if body is not None else {}
        self.initial['router'] = {k: router.get(k) for k in ('route', 'requires_history')}
        self.current = snapshot(body) if body is not None else None

    def observe(self, stage, body):
        latest = snapshot(body)
        if self.current != latest:
            self.changes.append(dict(stage=stage, facts=deepcopy(latest)))
        self.current = latest

    def consume(self, stage, task_ids):
        self.consumers[stage] = list(task_ids)
        self.consumer_calls.append({'stage': stage, 'task_ids': list(task_ids)})

    def record(self):
        return {'ver': 'task-check-v1', 'initial': deepcopy(self.initial),
                'changes': deepcopy(self.changes), 'consumer_calls': deepcopy(self.consumer_calls), 'final': None}

    def finish(self, statuses, stop_reason, used_knowledge):
        if self.initial is None:
            return None
        result = self.record()
        final = deepcopy(self.current or snapshot(None))
        delivered = (statuses.get('exec_state') == 'completed'
                     and statuses.get('biz_result') in ('answered', 'partial', 'conflict')
                     and (statuses.get('check_status') == 'pass' if used_knowledge else True))
        completed = set(self.consumers.get('generate' if used_knowledge else 'conversation') or []) if delivered else set()
        for t in final['tasks']:
            t['completion'] = 'completed' if t['task_id'] in completed else 'previously_delivered' if t.get('already_delivered') else 'uncompleted'
            if t['completion'] == 'uncompleted' and not t.get('reason'):
                t['reason'] = short(stop_reason or '未进入成功交付的执行范围')
        final.update(consumers=deepcopy(self.consumers), consumer_calls=deepcopy(self.consumer_calls),
                     completed_task_ids=sorted(completed), statuses=deepcopy(statuses),
                     stop_reason=short(stop_reason), used_knowledge_rag=bool(used_knowledge))
        result['final'] = final
        return result
