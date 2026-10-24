# -*- coding: utf-8 -*-
"""Execution-bound actual HTTP request facts, incrementally saved on the source row."""
from __future__ import annotations
import hashlib
import json
from copy import deepcopy
from . import settings
from .prompts import slot_text,slot_map


def _digest(value):
    raw=value if isinstance(value,str) else json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':'))
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def config_binding(accepted):
    from .tasks import TASK_PREP_VER
    from .router import ROUTER_PROMPT_VER
    from .pipeline import REWRITE_V3_VER
    from .evidence import CHECK_VER
    from .recall import RECALL_VER
    body={k:v for k,v in accepted.items() if not k.startswith('_') and k!='draft_rev'}
    texts={k:slot_text(k,accepted) for k,v in slot_map().items() if v['connected']}
    texts['generate']=accepted.get('system_prompt') or settings.SYSTEM_PROMPT
    result = {'ver':'config-binding-v1','package_id':accepted.get('_package_id'),'draft_rev':accepted.get('draft_rev'),
            'package_sha256':_digest(body),'prompt_sha256':{k:_digest(v) for k,v in texts.items()},
            'schemas':{'router':ROUTER_PROMPT_VER,'task_prep':TASK_PREP_VER,'rewrite':REWRITE_V3_VER,
                       'check':CHECK_VER,'recall':RECALL_VER,'effective_input':'effective-input-v1',
                       'generate':'plain-text-v1','repair':'plain-text-v1','smalltalk':'nonempty-text-v1',
                       'restate':'plain-text-v1','clarify':'clarification-json-v1',
                       'task_check':'task-check-v1','llm_requests':'llm-requests-v1'}}
    # Only the accepted declaration is recorded. NULL old records are never
    # backfilled with the current declaration.
    if accepted.get('protocol_bundle') is not None:
        result['protocol_bundle_sha256'] = _digest(accepted['protocol_bundle'])
    return result


class RequestLedger:
    def __init__(self,exec_id,conv_id,logs,is_purged,binding,domain='production',enabled=True):
        self.enabled=enabled
        self.logs,self.is_purged=logs,is_purged
        self.binding=deepcopy(binding)
        self.data={'ver':'llm-requests-v1','domain':domain,
                   'identity':{'exec_id':exec_id,'conv_id':conv_id,'logical_round_id':None,'user_msg_id':None},
                   'coverage':'in_progress','persistence':'pending','stop_reason':None,'requests':[]}
        self.current=None;self.step_count=0;self.closed=False

    def identity(self,round_id,user_msg_id):
        self.data['identity'].update(logical_round_id=round_id,user_msg_id=user_msg_id)

    def step(self,stage,task_ids,preparation=False):
        if self.closed:return
        self.step_count+=1
        slot={'rewrite':'rewriter'}.get(stage,stage)
        self.current={'step_id':self.data['identity']['exec_id']+':'+str(self.step_count),
                      'stage':stage,'task_ids':list(dict.fromkeys(task_ids)),
                      'relation':'execution_preparation' if preparation else 'task_consumption',
                      'prompt_sha256':self.binding['prompt_sha256'].get(slot),
                      'schema':self.binding['schemas'].get(stage)}

    def bind_tasks(self,ids):
        ids=list(dict.fromkeys(ids))
        for r in self.data['requests']:
            if r.get('relation')=='execution_preparation':r['task_ids']=list(ids);r['shared']=len(ids)>1
        if self.current and self.current['relation']=='execution_preparation':self.current['task_ids']=list(ids)
        self.save()

    def record(self,record):
        if self.closed or self.is_purged():return
        if not record.get('request_id') or any(r['request_id']==record['request_id'] for r in self.data['requests']):return
        row=deepcopy(record)
        row.update(deepcopy(self.current or {'step_id':None,'stage':None,'task_ids':[],'relation':'unattributed'}))
        row['shared']=len(row['task_ids'])>1
        self.data['requests'].append(row)
        self.save()

    def snapshot(self):return deepcopy(self.data)

    def save(self):
        if not self.enabled or self.is_purged():
            self.data['persistence']='partial'
            return False
        self.data['persistence']='saved'
        try:ok=self.logs.update_round(self.data['identity']['exec_id'],{
            'llm_requests':self.snapshot(), 'config_binding':deepcopy(self.binding),
            'config_package_id':self.binding.get('package_id')})
        except Exception:ok=False
        if not ok:self.data['persistence']='partial'
        return ok

    def finish(self,reason):
        if not self.closed:
            self.closed=True
            self.data['coverage']='complete'
            self.data['stop_reason']=reason
        return self.snapshot()

    def abort(self,reason):
        if self.closed:return
        self.finish(reason)
        self.data['coverage']='partial'
        self.save()
