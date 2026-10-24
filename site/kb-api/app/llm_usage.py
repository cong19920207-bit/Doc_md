# -*- coding: utf-8 -*-
"""Per HTTP attempt provider facts. No prompt/body, no estimates, no inferred totals."""
from __future__ import annotations
import copy
import logging
import time
import uuid
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import datetime, timezone
from urllib.parse import urlsplit

log = logging.getLogger('kb-api.usage')
_observer = ContextVar('llm_request_observer', default=None)


@contextmanager
def observe_requests(callback):
    token = _observer.set(callback)
    try: yield
    finally: _observer.reset(token)


def _notify(record):
    callback = _observer.get()
    if callback: callback(copy.deepcopy(record))


def _integer(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 0


class Attempt:
    def __init__(self, url, model, stream):
        self.started = time.monotonic()
        self.record = {'ver':'llm-request-v1','request_id':'req-'+uuid.uuid4().hex,
                       'provider':urlsplit(url).hostname,'requested_model':model,'response_model':None,
                       'provider_request_id':None,'stream':stream,'stream_done':False,'http_status':None,
                       'started_at':datetime.now(timezone.utc).isoformat(),'ended_at':None,
                       'state':'running','error_code':None,
                       'usage':{'input_tokens':None,'output_tokens':None,'total_tokens':None},
                       'details':{},'usage_status':'unknown','missing_reason':None}
        self.invalid = False
        self.finished = False

    def response(self, response):
        self.record['http_status'] = response.status_code
        self.record['provider_request_id'] = response.headers.get('x-request-id') or self.record['provider_request_id']

    def data(self, obj):
        if not isinstance(obj, dict): return
        if isinstance(obj.get('model'), str):self.record['response_model']=obj['model'][:240]
        if isinstance(obj.get('id'), str):self.record['provider_request_id']=obj['id'][:240]
        usage = obj.get('usage')
        if not isinstance(usage, dict): return
        for src,dst in (('prompt_tokens','input_tokens'),('completion_tokens','output_tokens'),('total_tokens','total_tokens')):
            if src not in usage: continue
            if _integer(usage[src]):self.record['usage'][dst]=usage[src]
            elif usage[src] is not None:self.invalid=True
        for key in ('prompt_cache_hit_tokens','prompt_cache_miss_tokens'):
            if _integer(usage.get(key)):self.record['details'][key]=usage[key]
        for key,sub in (('prompt_tokens_details','cached_tokens'),('completion_tokens_details','reasoning_tokens')):
            val=usage.get(key)
            if isinstance(val,dict) and _integer(val.get(sub)):self.record['details'][key]={sub:val[sub]}

    def finish(self, state, error=None):
        if self.finished:return
        self.finished=True
        r=self.record;r['state']=state;r['error_code']=error
        r['ended_at']=datetime.now(timezone.utc).isoformat();r['elapsed_ms']=round((time.monotonic()-self.started)*1000)
        known=sum(x is not None for x in r['usage'].values())
        r['usage_status']='complete' if known==3 else 'partial' if known else 'unknown'
        if known<3:r['missing_reason']=('timeout' if state=='timed_out' else 'cancelled' if state=='cancelled' else
                                       'http_error' if (r['http_status'] or 0)>=400 else 'invalid_usage' if self.invalid else
                                       'request_error' if state=='failed' else 'usage_missing')
        try:_notify(r)
        except Exception:log.warning('LLM request observation failed',exc_info=False)
