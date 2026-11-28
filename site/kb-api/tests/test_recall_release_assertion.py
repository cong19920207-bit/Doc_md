"""空历史可按既有契约退出，但不能伪造来源或把协议错误当通过。"""
import json
import pytest
from app.test_assertions import validate_assertions, evaluate_assertions

ASSERTION={'recall_result':{'stop_reasons':['not_found','no_progress'],'empty_sources':True}}


@pytest.mark.parametrize('stop',['not_found','no_progress'])
def test_no_result_contract_accepts_legal_stops(stop):
    validate_assertions(ASSERTION)
    row={'mode':'slot','slot':'recall','output':json.dumps({'ver':'recall-v1','stop_reason':stop,
        'sources':[],'resolved':{},'bound_sources':{},'recovered_text':'','invalid':None,'error':None})}
    assert evaluate_assertions(row,ASSERTION)=={'recall_result':True}


@pytest.mark.parametrize('change',[
    {'stop_reason':'invalid_action'}, {'invalid':'bad json'}, {'error':'timeout'},
    {'sources':[{'round_id':'invented'}]}, {'resolved':{'G1':['invented']}},
    {'bound_sources':{'G1':[{'message_id':'invented'}]}}, {'recovered_text':'虚构历史'}, {'ver':'old'},
])
def test_no_result_contract_rejects_fault_or_fabricated_history(change):
    body={'ver':'recall-v1','stop_reason':'no_progress','sources':[],'resolved':{},'bound_sources':{},
          'recovered_text':'','invalid':None,'error':None};body.update(change)
    assert not evaluate_assertions({'mode':'slot','slot':'recall','output':json.dumps(body)},ASSERTION)['recall_result']


@pytest.mark.parametrize('value',[{}, {'stop_reasons':['anything'],'empty_sources':True},
    {'stop_reasons':['no_progress'],'empty_sources':'yes'}])
def test_assertion_requires_known_stop_and_boolean(value):
    with pytest.raises(ValueError): validate_assertions({'recall_result':value})
