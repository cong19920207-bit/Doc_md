# -*- coding: utf-8 -*-
"""Server-side semantic assertions and observed, exact-revision release evidence.

This validates persisted facts, not model business truth or client passed flags.
"""
import json
import math
import re
from decimal import Decimal

BASIC = {'route','refused','schema_ok','contains','error','check_status','pool_output','nonempty','number_unit','recall_disabled'}
STRUCTURED = {'task_expectations','history_requirements','history_references','response_constraint_contains',
              'query_task_ids','execute_task_ids','completed_task_ids','consumer_task_ids','recall_result'}
CONSUMERS = {'rewrite','retrieve','generate','check','repair','conversation'}
REF_FIELDS = {'message_id','exec_id','round_id','version_no','content_scope'}
TASK_FIELDS = {'task_id','goal_contains','mode','check','scope_contains','target_kind','target_text_contains','constraints_contains'}


def _ids(value):
    return isinstance(value,list) and len(value)<=6 and all(isinstance(x,str) and x for x in value) and len(set(value))==len(value)


def validate_assertions(assertions):
    if not isinstance(assertions,dict) or not assertions or set(assertions)-BASIC-STRUCTURED:
        raise ValueError('需要已注册的路由、结构、任务、历史身份或执行范围断言')
    for key,value in assertions.items():
        if key == 'number_unit' and (not isinstance(value, dict) or set(value) != {'value', 'unit'}
                or type(value['value']) not in (int, float) or not math.isfinite(value['value'])
                or not isinstance(value['unit'], str) or not value['unit'].strip() or len(value['unit']) > 12):
            raise ValueError('数值断言需要有限数值和明确单位')
        if key == 'check_status' and value not in ('pass', 'fail'):raise ValueError('核验断言需 pass 或 fail')
        if key == 'pool_output' and value not in ('ack', 'scope'):raise ValueError('话术断言需 ack 或 scope')
        if key == 'nonempty' and value is not True:raise ValueError('非空断言需 true')
        if key == 'recall_disabled' and value is not True:raise ValueError('停用追溯断言需 true')
        if key=='recall_result':
            if (not isinstance(value,dict) or set(value)!={'stop_reasons','empty_sources'}
                    or not isinstance(value['stop_reasons'],list) or not value['stop_reasons']
                    or any(x not in ('not_found','no_progress','ready','needs_clarification') for x in value['stop_reasons'])
                    or not isinstance(value['empty_sources'],bool)):
                raise ValueError('历史查找结果断言需合法终止原因与空来源标记')
        if key in ('schema_ok','refused') and not isinstance(value,bool):raise ValueError('布尔断言格式不正确')
        if key in ('route','error','contains','response_constraint_contains') and (not isinstance(value,str) or not value.strip()):
            raise ValueError('文本断言不能为空')
        if key in ('query_task_ids','execute_task_ids','completed_task_ids') and not _ids(value):raise ValueError('任务集合格式不正确')
        if key=='consumer_task_ids' and (not isinstance(value,dict) or not value or set(value)-CONSUMERS or not all(_ids(v) for v in value.values())):
            raise ValueError('消费者范围断言格式不正确')
        if key=='task_expectations':
            if not isinstance(value,list) or not value or len(value)>6:raise ValueError('任务断言格式不正确')
            for task in value:
                if not isinstance(task,dict) or set(task)-TASK_FIELDS or not isinstance(task.get('task_id'),str):raise ValueError('任务断言格式不正确')
                if any(not isinstance(v,str) or not v for k,v in task.items() if k!='constraints_contains'):raise ValueError('任务断言格式不正确')
                if 'constraints_contains' in task and (not isinstance(task['constraints_contains'],list) or not all(isinstance(x,str) and x for x in task['constraints_contains'])):
                    raise ValueError('表达约束断言格式不正确')
        if key in ('history_requirements','history_references'):
            if not isinstance(value,list) or len(value)>20:raise ValueError('历史断言格式不正确')
            for h in value:
                if not isinstance(h,dict):raise ValueError('历史断言格式不正确')
                if key=='history_requirements':
                    if set(h)-{'purpose','required_scope','task_ids'} or not h.get('purpose') or not h.get('required_scope') or not _ids(h.get('task_ids')):
                        raise ValueError('历史要求断言需完整用途/范围/任务集合')
                else:
                    if set(h)!=REF_FIELDS or any(not isinstance(h[k],str) or not h[k] for k in REF_FIELDS-{'version_no'}) or not isinstance(h['version_no'],int) or isinstance(h['version_no'],bool) or h['version_no']<=0:
                        raise ValueError('历史身份断言需消息/执行/回合/版本/读取范围')


def _sources(row):
    facts=row.get('execution_facts') or {};checked=facts.get('task_check') or {}
    latest=checked.get('final') or next((c['facts'] for c in reversed(checked.get('changes') or []) if c.get('facts')),checked.get('initial') or {})
    body=None;rewrite=None;schema=row.get('schema_ok')
    try:
        from .tasks import parse_task_prep
        from .pipeline import parse_rewrite_v3
        from .router import parse_router_output
        if row.get('mode')=='slot' and row.get('slot')=='router':parse_router_output(row.get('output') or '');schema=True
        elif row.get('mode')=='slot' and row.get('slot')=='task_prep':body=parse_task_prep(row.get('output') or '');schema=True
        elif row.get('mode')=='slot' and row.get('slot')=='rewriter':rewrite=parse_rewrite_v3(row.get('output') or '',['T1']);schema=True
        elif facts.get('task_prep'):
            # Source Runtime stores the parsed declaration and its short task
            # snapshot, not the raw model JSON. Require its recorded version and
            # complete snapshot fields; never infer missing query task identities.
            initial=checked.get('initial') or {}
            source=facts['task_prep']
            if not source.get('valid'):raise ValueError('invalid source preparation')
            declaration={k:initial[k] for k in ('tasks','excluded','information_gaps','response_constraint','history_requirements','answer_groups')}
            declaration['schema_version']=source.get('ver')
            body=parse_task_prep(json.dumps(declaration,ensure_ascii=False))
        if row.get('mode')=='chain' and facts.get('rewrite',{}).get('schema_version'):
            rewrite=parse_rewrite_v3(json.dumps(facts['rewrite'],ensure_ascii=False),list((checked.get('final') or {}).get('effective_task_ids') or []))
    except Exception:schema=False
    return facts,latest,body,rewrite,schema


def evaluate_assertions(row,assertions):
    facts,latest,body,rewrite,schema=_sources(row)
    final=(facts.get('task_check') or {}).get('final') or {}
    checks={}
    for key,expected in assertions.items():
        if key=='schema_ok':actual=schema;ok=actual is expected
        elif key=='number_unit':
            text=re.sub(r'[*`_]', '', str(row.get('output') or ''))
            number=r'-?\d+(?:\.\d+)?'
            unit=re.escape(expected['unit'])
            values=re.findall(r'(?<![\d.])(' + number + r')\s*' + unit, text)
            negated=re.search(r'(?:不是|并非|不为|并不是|并不为)\s*' + number + r'\s*' + unit, text)
            ok=bool(values) and not negated and all(Decimal(v)==Decimal(str(expected['value'])) for v in values)
        elif key=='nonempty':ok=bool(str(row.get('output') or '').strip())
        elif key=='recall_disabled':
            requests=(facts.get('llm_requests') or {}).get('requests') or []
            ok=(row.get('mode')=='chain' and (row.get('config') or {}).get('history_recovery') is False
                and bool(requests) and all(r.get('stage')!='recall' for r in requests)
                and not any(e.get('event')=='stage' and (e.get('data') or {}).get('stage')=='recall' for e in row.get('events') or []))
        elif key=='check_status':ok=row.get('slot')=='check' and (row.get('result') or {}).get('check_status')==expected
        elif key=='pool_output':
            from .config_store import enabled_texts
            facts=row.get('execution_facts') or {};requests=(facts.get('llm_requests') or {}).get('requests') or []
            ok=(row.get('mode')=='chain' and row.get('route')=={'ack':'ack','scope':'out_of_scope'}[expected]
                and row.get('output') in enabled_texts(row.get('config'), expected)
                and bool(requests) and all(r.get('stage')=='router' for r in requests))
        elif key=='contains':ok=expected in str(row.get('output') or '')
        elif key=='recall_result':
            try:
                value=json.loads(row.get('output') or '')
                ok=(row.get('mode')=='slot' and row.get('slot')=='recall' and value.get('ver')=='recall-v1'
                    and value.get('stop_reason') in expected['stop_reasons'] and value.get('invalid') is None
                    and value.get('error') is None)
                if expected['empty_sources']:
                    ok=ok and value.get('sources')==[] and value.get('resolved')=={} and value.get('bound_sources')=={} and value.get('recovered_text')==''
            except (ValueError,TypeError,AttributeError):ok=False
        elif key=='route' and row.get('mode')=='slot' and row.get('slot')=='router':
            try:
                from .router import parse_router_output
                ok=parse_router_output(row.get('output') or '').get('route')==expected
            except Exception:ok=False
        elif key in BASIC:ok=row.get(key)==expected
        elif key=='response_constraint_contains':ok=expected in str((rewrite or body or {}).get('response_constraint') or '')
        elif key=='query_task_ids':ok=rewrite is not None and rewrite.get('query_task_ids')==expected
        elif key=='execute_task_ids':ok=bool(final) and final.get('effective_task_ids')==expected
        elif key=='completed_task_ids':ok=bool(final) and final.get('completed_task_ids')==expected
        elif key=='consumer_task_ids':ok=bool(final) and all((final.get('consumers') or {}).get(k)==v for k,v in expected.items())
        elif key=='history_requirements':
            actual=[{k:h.get(k) for k in ('purpose','required_scope','task_ids')} for h in (body or {}).get('history_requirements') or []]
            ok=body is not None and actual==expected
        elif key=='history_references':
            actual=[{k:r.get(k) for k in REF_FIELDS} for h in latest.get('history_requirements') or [] for r in (h.get('resolution') or {}).get('references') or []]
            ok=bool(latest) and sorted(actual,key=lambda x:json.dumps(x,sort_keys=True))==sorted(expected,key=lambda x:json.dumps(x,sort_keys=True))
        elif key=='task_expectations':
            tasks={t['task_id']:t for t in (body or {}).get('tasks') or []};ok=body is not None and set(tasks)=={t['task_id'] for t in expected}
            for e in expected:
                t=tasks.get(e['task_id']) or {};target=t.get('target') or {}
                for field,value in e.items():
                    if field=='task_id':continue
                    if field=='target_kind':hit=target.get('kind')==value
                    elif field=='target_text_contains':hit=value in str(target.get('text') or '')
                    elif field=='constraints_contains':hit=all(v in '；'.join(t.get('constraints') or []) for v in value)
                    elif field.endswith('_contains'):hit=value in str(t.get(field[:-9]) or '')
                    else:hit=t.get(field)==value
                    ok=ok and hit
        else:ok=False
        checks[key]=bool(ok)
    return checks


def observed_evidence(row):
    """No positive gate without a complete persisted HTTP-attempt ledger.
    Missing provider token fields remain legitimate unknowns, not a gate bypass.
    """
    from .test_runs import fingerprint
    from .request_ledger import config_binding
    if row.get('simulated') or row.get('production_write') or row.get('facts_persistence_failed'):return False
    if row.get('status')!='done' and not (row.get('status')=='failed' and 'error' in (row.get('assertions') or {})):return False
    if row.get('error') in ('test_budget_exceeded','测试超出总截止','测试实际事实写入失败','测试结果写入失败'):return False
    cfg=row.get('config') or {};budget=cfg.get('test_budget') or {};usage=row.get('usage') or {}
    for k,v in (('calls',usage.get('calls')),('tokens',usage.get('estimated_tokens'))):
        if not isinstance(v,int) or isinstance(v,bool) or v<0 or not isinstance(budget.get(k),int) or v>budget[k]:return False
    stages=[e for e in row.get('events') or [] if e.get('event')=='stage']
    if len(stages)>budget.get('steps',0):return False
    if row.get('config_hash')!=fingerprint(cfg):return False
    snap=row.get('snapshot') or {}
    if snap.get('void') or snap.get('hash')!=fingerprint(snap.get('messages') or []):return False
    facts=row.get('execution_facts') or {};binding=facts.get('config_binding') or {};ledger=facts.get('llm_requests') or {}
    if binding!=config_binding(cfg):return False
    identity=ledger.get('identity') or {}
    if ledger.get('ver')!='llm-requests-v1' or ledger.get('domain')!='test' or ledger.get('coverage')!='complete' or ledger.get('persistence')!='saved':return False
    if identity.get('exec_id')!=facts.get('round_id') or identity.get('conv_id')!=facts.get('conv_id') or not identity.get('logical_round_id') or not identity.get('user_msg_id'):return False
    requests=ledger.get('requests') or [];seen=set()
    if not requests:return False
    for r in requests:
        rid=r.get('request_id');stage=r.get('stage');slot={'rewrite':'rewriter'}.get(stage,stage)
        if not rid or rid in seen or not str(r.get('step_id') or '').startswith(facts['round_id']+':'):return False
        seen.add(rid)
        if r.get('state') not in ('succeeded','failed') or not isinstance(r.get('http_status'),int) or not r.get('provider') or not r.get('started_at') or not r.get('ended_at'):return False
        if r.get('prompt_sha256')!=binding['prompt_sha256'].get(slot) or r.get('schema')!=binding['schemas'].get(stage) or not r.get('schema'):return False
    return True


def observed_slots(row):
    facts=row.get('execution_facts') or {}
    slots={{'rewrite':'rewriter'}.get(r.get('stage'),r.get('stage')) for r in (facts.get('llm_requests') or {}).get('requests') or []}
    if row.get('mode')=='chain':
        slots.add('chain')
        route=facts.get('route')
        if route in ('ack','out_of_scope'):slots.add({'ack':'ack_pool','out_of_scope':'scope_pool'}[route])
        # Stage entry alone is not an LLM attempt. Tool stages have no LLM
        # request record; the registered LLM roles must come from the ledger.
        slots.update(e.get('data',{}).get('stage') for e in row.get('events') or []
                     if e.get('event')=='stage' and e.get('data',{}).get('stage') in ('retrieve','rerank'))
    return slots


def protocol_profiles(row):
    a=row.get('assertions') or {};profiles=set();tasks=a.get('task_expectations') or []
    common={'schema_ok','task_expectations','history_requirements'}<=set(a) and a.get('schema_ok') is True
    if common and a['history_requirements']==[]:
        if tasks and all(t.get('target_kind')=='none' for t in tasks) and a.get('response_constraint_contains'):profiles.add('ordinary_input')
        if tasks and all(t.get('target_kind')=='current_input' and t.get('mode')=='核验' and t.get('target_text_contains') for t in tasks):profiles.add('current_verification')
    if a.get('schema_ok') is True and a.get('history_references') and a.get('history_requirements') and any(t.get('target_kind') in ('history_answer','history_clarification') for t in tasks):profiles.add('history_binding')
    if a.get('schema_ok') is True and a.get('query_task_ids') and a.get('response_constraint_contains'):profiles.add('rewrite_scope')
    if a.get('schema_ok') is True and a.get('execute_task_ids') and a.get('completed_task_ids') and {'rewrite','retrieve','generate','check'}<=set(a.get('consumer_task_ids') or {}) and 'history_references' in a:profiles.add('chain_scope')
    return profiles


def required_profiles(package,previous):
    from .prompts import slot_text
    new=package.get('protocol_bundle') or {};old=(previous or {}).get('protocol_bundle') or {};required=set()
    if new and any(new.get(k)!=old.get(k) for k in ('schemas','consumers')):
        return {'ordinary_input','current_verification','history_binding','rewrite_scope','chain_scope'}
    if slot_text('task_prep',package)!=slot_text('task_prep',previous or {}):required.update(('ordinary_input','current_verification','history_binding','chain_scope'))
    if slot_text('rewriter',package)!=slot_text('rewriter',previous or {}):required.update(('rewrite_scope','chain_scope'))
    if slot_text('recall',package)!=slot_text('recall',previous or {}):required.update(('history_binding','chain_scope'))
    return required
