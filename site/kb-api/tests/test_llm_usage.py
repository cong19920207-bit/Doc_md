# -*- coding: utf-8 -*-
import asyncio, json
from unittest.mock import patch
import httpx
import pytest
from app import settings
from app.models_ext import ModelClients, ModelError
from app.llm_usage import observe_requests


class Lines(httpx.AsyncByteStream):
    def __init__(self, frames, error=None): self.frames, self.error = frames, error
    async def __aiter__(self):
        for frame in self.frames:
            yield ('data: ' + (json.dumps(frame) if isinstance(frame, dict) else frame) + '\n\n').encode()
        if self.error: raise self.error


def run_with(responses, stream=False, close=False):
    attempts, payloads = [], []
    def handler(req):
        payloads.append(json.loads(req.content))
        return responses.pop(0)
    original = httpx.AsyncClient
    async def run():
        with observe_requests(attempts.append), patch.object(settings,'DEEPSEEK_API_KEY','test-only'), patch('app.models_ext.httpx.AsyncClient',side_effect=lambda **kw:original(transport=httpx.MockTransport(handler),**kw)):
            models = ModelClients()
            if not stream: return await models.rewrite([],0.2)
            gen = models.stream_chat([],0.2)
            if close:
                text = await gen.__anext__()
                await gen.aclose()
                # Closing outer async iterator must also close its inner HTTP attempt.
                return text
            return ''.join([x async for x in gen])
    try: return asyncio.run(run()), attempts, payloads
    except BaseException as exc: return exc, attempts, payloads


def body(usage=None,model='served-model',content='OK'):
    d={'id':'provider-1','model':model,'choices':[{'message':{'content':content}}]}
    if usage is not None:d['usage']=usage
    return d


def test_ordinary_actual_tokens_and_model_without_estimation():
    result, records, _ = run_with([httpx.Response(200,json=body({'prompt_tokens':11,'completion_tokens':3,'total_tokens':14,'prompt_cache_hit_tokens':7}))])
    assert result=='OK' and len(records)==1
    r=records[0]
    assert r['usage']=={'input_tokens':11,'output_tokens':3,'total_tokens':14}
    assert r['response_model']=='served-model' and r['requested_model']==settings.LLM_MODEL
    assert r['details']['prompt_cache_hit_tokens']==7 and r['usage_status']=='complete'
    assert r['state']=='succeeded' and 'content' not in str(r)


def test_stream_usage_only_frame_is_not_lost_or_returned_as_text():
    result,records,payloads=run_with([httpx.Response(200,stream=Lines([
        {'model':'actual-stream','choices':[{'delta':{'content':'text'}}]},
        {'model':'actual-stream','usage':{'prompt_tokens':9,'completion_tokens':2,'total_tokens':11},'choices':[]},'[DONE]']))],stream=True)
    assert result=='text' and records[0]['usage']['total_tokens']==11
    assert records[0]['response_model']=='actual-stream' and records[0]['stream_done'] is True
    assert payloads[0]['stream_options']=={'include_usage':True}


@pytest.mark.parametrize('stream',[False,True])
def test_thinking_fallback_records_two_actual_attempts_no_extra_retry(stream):
    success=httpx.Response(200,stream=Lines([{'usage':{'prompt_tokens':2,'completion_tokens':1,'total_tokens':3},'choices':[{'delta':{'content':'OK'}}]},'[DONE]'])) if stream else httpx.Response(200,json=body({'prompt_tokens':2,'completion_tokens':1,'total_tokens':3}))
    result,records,payloads=run_with([httpx.Response(400,json={'usage':{'prompt_tokens':4,'completion_tokens':0,'total_tokens':4}}),success],stream=stream)
    assert result=='OK' and len(records)==2 and len({x['request_id'] for x in records})==2
    assert records[0]['state']=='failed' and records[0]['usage']['total_tokens']==4
    assert records[1]['state']=='succeeded' and records[1]['usage']['total_tokens']==3
    assert 'thinking' in payloads[0] and 'thinking' not in payloads[1]


def test_http_failure_with_usage_preserves_known_values_and_missing():
    error,records,_=run_with([httpx.Response(503,json={'model':'m','usage':{'prompt_tokens':5}})])
    assert isinstance(error,ModelError) and len(records)==1
    assert records[0]['usage']=={'input_tokens':5,'output_tokens':None,'total_tokens':None}
    assert records[0]['usage_status']=='partial' and records[0]['missing_reason']=='http_error'


def test_missing_invalid_and_true_zero_are_distinct():
    _,records,_=run_with([httpx.Response(200,json=body({'prompt_tokens':0,'completion_tokens':False,'total_tokens':-1}))])
    assert records[0]['usage']=={'input_tokens':0,'output_tokens':None,'total_tokens':None}
    assert records[0]['usage_status']=='partial' and records[0]['missing_reason']=='invalid_usage'
    _,unknown,_=run_with([httpx.Response(200,json=body())])
    assert unknown[0]['usage_status']=='unknown' and unknown[0]['missing_reason']=='usage_missing'
    assert unknown[0]['response_model']=='served-model'


@pytest.mark.parametrize('error,state,reason',[(httpx.ReadTimeout('fixture'),'timed_out','timeout'),(asyncio.CancelledError(),'cancelled','cancelled')])
def test_stream_failure_after_usage_retains_known_partial(error,state,reason):
    result,records,_=run_with([httpx.Response(200,stream=Lines([{'usage':{'prompt_tokens':13},'choices':[{'delta':{'content':'draft'}}]}],error))],stream=True)
    assert isinstance(result,BaseException) and len(records)==1
    assert records[0]['usage']['input_tokens']==13 and records[0]['state']==state
    assert records[0]['missing_reason']==reason


def test_consumer_closing_stream_records_cancel_and_no_request_when_missing_key():
    result,records,_=run_with([httpx.Response(200,stream=Lines([{'choices':[{'delta':{'content':'draft'}}]}]))],stream=True,close=True)
    assert result=='draft' and len(records)==1 and records[0]['state']=='cancelled'
    records=[]
    with observe_requests(records.append),patch.object(settings,'DEEPSEEK_API_KEY',''):
        with pytest.raises(ModelError):asyncio.run(ModelClients().rewrite([],0.2))
    assert records==[]


def test_observer_failure_does_not_change_model_result():
    with patch('app.llm_usage._notify',side_effect=RuntimeError('sink failure')):
        result,_,_=run_with([httpx.Response(200,json=body())])
    assert result=='OK'


def test_stream_provider_error_after_usage_is_failed_not_empty_success():
    error, records, _ = run_with([httpx.Response(200,stream=Lines([
        {'usage':{'prompt_tokens':6},'error':{'code':'provider_failed'}}]))],stream=True)
    assert isinstance(error, ModelError) and records[0]['state']=='failed'
    assert records[0]['usage']['input_tokens']==6
