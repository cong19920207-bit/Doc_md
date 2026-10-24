# -*- coding: utf-8 -*-
"""Read-only actual LLM request projection. Identity before arithmetic."""
from __future__ import annotations
import json
from copy import deepcopy

FIELDS=('input_tokens','output_tokens','total_tokens')


def _count(value):return isinstance(value,int) and not isinstance(value,bool) and value>=0


def _subtotal(records,complete):
    known={key:sum(_count((r.get('usage') or {}).get(key)) for r in records) for key in FIELDS}
    values={key:(sum(r['usage'][key] for r in records if _count(r['usage'].get(key))) if known[key]
                 else 0 if complete and not records else None) for key in FIELDS}
    return values,known


def summarize_usage(rows,domain='production',include_requests=True):
    sources={};candidates={};unknown=[];incomplete=set();excluded=0;duplicates=0;conflicts=set()
    for row in rows:
        eid=str(row.get('round_id') or '')
        data=row.get('llm_requests')
        if isinstance(data,dict) and data.get('domain') not in (None,domain):excluded+=1;continue
        sources[eid]=row
        identity=data.get('identity') if isinstance(data,dict) else None
        reqs=data.get('requests') if isinstance(data,dict) else None
        reliable=(isinstance(data,dict) and data.get('ver')=='llm-requests-v1' and data.get('domain')==domain
                  and isinstance(identity,dict) and identity.get('exec_id')==eid and identity.get('conv_id')==row.get('conv_id')
                  and isinstance(reqs,list))
        if reliable and reqs:
            reliable=all(identity.get(k) and identity[k]==row.get(k) for k in ('logical_round_id','user_msg_id'))
        if not reliable:
            unknown.append({'exec_id':eid,'reason':'legacy_unrecorded' if data is None else 'unreliable_identity'})
            incomplete.add(eid);continue
        if data.get('coverage')!='complete' or data.get('persistence')!='saved':incomplete.add(eid)
        for raw in reqs:
            if (not isinstance(raw,dict) or raw.get('ver')!='llm-request-v1'
                    or not all(isinstance(raw.get(k),str) and raw[k] for k in ('request_id','stage','step_id'))
                    or not isinstance(raw.get('task_ids'),list) or any(not isinstance(t,str) for t in raw['task_ids'])
                    or len(set(raw['task_ids']))!=len(raw['task_ids'])):
                incomplete.add(eid);unknown.append({'exec_id':eid,'reason':'unattributed_request'});continue
            r=deepcopy(raw);r.update(exec_id=eid,conv_id=row.get('conv_id'),logical_round_id=row.get('logical_round_id'),user_msg_id=row.get('user_msg_id'))
            rid=r['request_id'];prior=candidates.get(rid)
            if prior is not None:
                if json.dumps(prior,sort_keys=True,ensure_ascii=False)==json.dumps(r,sort_keys=True,ensure_ascii=False):duplicates+=1
                else:conflicts.add(rid);incomplete.update((eid,prior['exec_id']))
            else:candidates[rid]=r
    records=[r for rid,r in candidates.items() if rid not in conflicts]
    for r in records:
        raw=r.get('usage') or {}
        r['usage']={key:raw.get(key) if _count(raw.get(key)) else None for key in FIELDS}
        r['usage_status']='complete' if all(x is not None for x in r['usage'].values()) else 'partial' if any(x is not None for x in r['usage'].values()) else 'unknown'
        if r['usage_status']!='complete':
            r['missing_reason']=r.get('missing_reason') or 'usage_missing';incomplete.add(r['exec_id'])
    # Stable sort keeps persisted dispatch order when timestamp precision ties.
    records.sort(key=lambda r:(r['exec_id'],str(r.get('started_at') or '')))
    complete=not incomplete and not conflicts
    values,known=_subtotal(records,complete)
    executions=[]
    for eid,row in sorted(sources.items()):
        own=[r for r in records if r['exec_id']==eid];ok=eid not in incomplete
        v,k=_subtotal(own,ok)
        executions.append({'exec_id':eid,'conv_id':row.get('conv_id'),'logical_round_id':row.get('logical_round_id'),
                           'user_msg_id':row.get('user_msg_id'),'assistant_msg_id':row.get('assistant_msg_id'),
                           'exec_state':row.get('exec_state'),'msg_save':row.get('msg_save'),'created_at':str(row.get('created_at') or ''),
                           'request_ids':[r['request_id'] for r in own],'known_subtotal':v,'complete':ok})
        if row.get('test_run_id'): executions[-1]['test_run_id']=row['test_run_id']
    out={'ver':'actual-usage-v1','domain':domain,'status':'no_data' if not sources else 'complete' if complete else 'partial',
         'source_exec_ids':sorted(sources),'request_ids':[r['request_id'] for r in records],'request_count':len(records),
         'known_subtotal':values,'field_known_counts':known,'field_missing_counts':{k:len(records)-known[k] for k in FIELDS},
         'complete':complete,'unknown_execution_count':len({r['exec_id'] for r in unknown}),
         'incomplete_execution_count':len(incomplete),'unknown_executions':unknown,'identity_conflicts':sorted(conflicts),
         'duplicate_references':duplicates,'domain_excluded_rows':excluded,'executions':executions,
         'other_units':{'estimated_tokens':None,'note':'缓存分项已包含在供应商输入量内；估算与模型/工具调用次数不加入实际token'},
         'rule':'来源执行按同一created_at/数据域/筛选/截止；稳定请求ID去重，共享整次量不分摊；实际重发单独累计'}
    if include_requests:out['requests']=records
    return out


def aggregate_usage(summary):
    """Stats permission returns aggregates only, never request/execution/owner identities."""
    keys=('ver','domain','status','request_count','known_subtotal','field_known_counts','field_missing_counts',
          'complete','unknown_execution_count','incomplete_execution_count','domain_excluded_rows','other_units','rule')
    out = {k:deepcopy(summary[k]) for k in keys}
    stages = ('router','task_prep','rewrite','generate','check','repair','smalltalk','clarify','restate','recall','memory','other')
    groups = {}
    for request in summary.get('requests') or []:
        stage = request.get('stage')
        if stage == 'rewriter':
            stage = 'rewrite'
        if stage not in stages:
            stage = 'other'
        groups.setdefault(stage, []).append(request)
    out['by_stage'] = []
    for stage in stages:
        if stage not in groups:
            continue
        records = groups[stage]
        complete = all(all(_count((r.get('usage') or {}).get(key)) for key in FIELDS) for r in records)
        values, known = _subtotal(records, complete)
        out['by_stage'].append({'stage':stage,'request_count':len(records),'known_subtotal':values,
                                'field_known_counts':known,'complete':complete})
    return out


def test_usage_sources(runs):
    """Independent persisted test facts. Legacy estimates cannot become actual provider tokens."""
    out=[]
    for run in runs:
        raw=run.get('execution_facts') or run.get('result')
        row=deepcopy(raw) if isinstance(raw,dict) and raw.get('round_id') else {'round_id':run['id']}
        row.update(test_run_id=run['id'],created_at=run.get('created_at'),exec_state=row.get('exec_state') or run.get('status'))
        data=row.get('llm_requests')
        if not isinstance(data,dict) or data.get('domain')!='test':row['llm_requests']=None
        out.append(row)
    return out
