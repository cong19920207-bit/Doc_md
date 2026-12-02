import json
from concurrent.futures import ThreadPoolExecutor
from threading import Event

import httpx
import pytest

from app import correction_model, models_ext, settings
from app.correction_match import scan
from app.correction_merge import merge
from app.correction_seed import first_draft


def item(original, suggestion, occurrence=1):
    return [original, suggestion, occurrence]


@pytest.mark.parametrize('response,state,expected', [
    ([], 'completed', []),
    ([item('签道','签到'),item('坐驾','座驾')], 'completed', [(0,2,'签到'),(5,7,'座驾')]),
    ([item('别词','替换')], 'unavailable', []),
    ('malformed', 'unavailable', []), (400, 'unavailable', []), (500, 'unavailable', []),
    ('timeout', 'unavailable', []),
])
def test_one_request(monkeypatch,response,state,expected):
    raw = '签道领取的坐驾在哪里装备？'
    requests = []
    def handle(request):
        requests.append(json.loads(request.content))
        if response == 'timeout':
            raise httpx.ReadTimeout('fixture')
        if isinstance(response,int):
            return httpx.Response(response, json={'error':'fixture'})
        content = 'x' if response == 'malformed' else json.dumps(response,ensure_ascii=False)
        return httpx.Response(200,json={'choices':[{'message':{'content':content}}]})
    client = httpx.AsyncClient
    monkeypatch.setattr(models_ext.httpx,'AsyncClient',lambda **kw: client(transport=httpx.MockTransport(handle), **kw))
    monkeypatch.setattr(settings,'DEEPSEEK_API_KEY','fixture')
    assert correction_model.inspect(raw) == (state, expected)
    assert len(requests) == 1 and requests[0]['messages'] == [
        {'role':'system','content':correction_model.INSTRUCTION},{'role':'user','content':raw}]


def test_partial_and_ambiguous_offsets():
    raw='😀B和B，签道'
    rows=[item('B','金币',occurrence=2), item('其他','错'), ['B','错位'],item('签道','签到')]
    assert correction_model.parse(raw,json.dumps([['和B','按金币理解']])) == [(3,4,'金币')]
    with pytest.raises(ValueError):
        correction_model.parse(raw,json.dumps([['B和B','按金币理解']]))
    assert correction_model.parse(raw,json.dumps(rows)) == [(3,4,'金币'),(5,7,'签到')]


@pytest.mark.parametrize('raw, expected', [
    ('领到的亮号如何启用', [('亮号', '靓号')]),
    ('文字「亮号」是否能启用，今天领到了吗', []),
    ('房主能锁第三个麦为吗', [('麦为', '麦位')]),
    ('房主锁住门后，小麦为什么变黄？', []),
    ('房主锁麦为什么不生效？', []),
    ('每日任务冲置后会从头开始吗', [('冲置', '重置')]),
    ('每日任务冲置后如何领奖', []),
    ('金币钱包转给朋友50Ｂ', [('Ｂ', '按金币理解')]),
    ('钱包中现在总共有几B', [('B', '按金币理解')]),
    ('充值12,345,678Ｂ', [('Ｂ', '按金币理解')]),
])
def test_contextual_dictionary_choices(raw, expected):
    spans = merge(raw, [], scan(raw, first_draft().model_dump()))['spans']
    assert [(s['original'], c.get('label', c['text'])) for s in spans
            for c in s['candidates'] if s['action']=='suggest'] == expected


def test_literal_units_protected_from_model_without_masking_other_occurrences():
    for raw in ('内存还剩100B，钱包里还剩20B', '缓存还剩100B，充值20B',
                '下载速度100B/s，充值20B', '估值2B（十亿美元），充值20B'):
        model = [(i,i+1,'金币') for i,char in enumerate(raw) if char=='B']
        spans = merge(raw, model, scan(raw, first_draft().model_dump()))['spans']
        assert [s['start_cp'] for s in spans if s['candidates']] == [raw.rindex('B')]


def test_union_protection_and_automatic_qualification():
    vocab=first_draft().model_dump()
    rule=next(r for r in vocab['rules'] if r['action']=='auto')
    rule['reviewed']=True
    def build(raw, rows):
        return merge(raw, correction_model.parse(raw,json.dumps(rows)),scan(raw,vocab))
    result=build('VIP体验卷，坐驾',[item('卷','券'),item('坐驾','座驾')])
    assert [(s['action'],s['original'],len(s['candidates'])) for s in result['spans']]==[('auto','VIP体验卷',1),('suggest','坐驾',1)]
    assert result['preview']=='VIP体验券，坐驾'
    assert build('VIP体验卷',[item('卷','卡')])['spans'][0]['action']=='suggest'
    rule['action']='suggest'
    assert build('VIP体验卷',[item('卷','券')])['spans'][0]['action']=='suggest'
    raw='充值10美元后，签道奖励在哪里领？'
    hits,protected,_=scan(raw,vocab)
    assert not hits and (2,6) in protected
    result=build(raw,[item('10','100'),item('签道','签到')])
    assert [(s['original'],s['action']) for s in result['spans']]==[('签道','suggest')]
    both=build('充值100B',[item('100B','100金币')])
    assert [(s['original'], [(c['text'],c['label']) for c in s['candidates']]) for s in both['spans']]==[
        ('B',[('B','按金币理解')])]
    independent=build('B用户冲了多少B',[item('冲了多少B','充了多少B'), item('多少B','按金币理解')])
    assert [(s['original'],s['candidates'][0].get('label',s['candidates'][0]['text'])) for s in independent['spans']]==[
        ('冲','充'),('B','按金币理解')]
    assert not build('用户B是谁',[item('用户B','该用户')])['spans']
    safe=build('10美元签道',[item('10美元签道','10美元签到')])
    assert safe['spans'][0]['candidates'][0]['text']=='10美元签到'
    for raw, original, value in [('VIP8签道','VIP8','VIP9'),('收费不高于十元','不高于','低于'),('原价10美元','美元','欧元')]:
        assert not any(s['candidates'] for s in build(raw,[item(original,value)])['spans'])


def test_input_lock_and_cross_input_tokens(questions,monkeypatch):
    from tests.test_question_inputs import send,new_conversation
    client,conv,_,_,actor=questions
    entered, release = Event(), Event()
    calls=[]
    raw='😀虫虫，虫虫'
    def inspect(text):
        calls.append(text)
        entered.set()
        assert release.wait(8)
        return 'completed', [(1,3,'小虫'),(4,6,'小虫')]
    monkeypatch.setattr(correction_model,'inspect',inspect)
    with ThreadPoolExecutor(3) as threads:
        first=threads.submit(send,client,conv,raw,'one')
        assert entered.wait(5)
        retry=threads.submit(send,client,conv,raw,'one')
        current=threads.submit(client.get,'/api/kb/conversations/'+conv+'/current-input')
        assert current.result(3).json()['card']['state']=='received'
        release.set()
        card=first.result().json()
        assert retry.result().json()==card and calls==[raw]
    other=send(client,new_conversation(actor),raw).json()
    base='/api/kb/conversations/'+conv+'/inputs/'+card['input_id']
    opt=lambda c,i:c['spans'][i]['candidates'][0]['term_id']
    for token in (opt(other,0),opt(card,1)):
        assert client.post(base+'/decision',json=dict(action_id='bad',mode='confirm',choices={'0':token})).status_code==409
    assert client.get(base).json()['revision'] is None
    valid=dict(action_id='ok',mode='confirm',choices={'0':opt(card,0),'1':'keep'})
    result=client.post(base+'/decision',json=valid).json()
    assert result['revision']['effective_text']=='😀小虫，虫虫'
    assert client.post(base+'/decision',json=valid).json()['revision']==result['revision']


from tests.test_question_inputs import questions
from tests.test_auth_m1 import harness


def test_dictionary_returns_all_intersecting_ranges_and_rule_order():
    vocab=first_draft().model_dump()
    raw='新手领卷包'
    base_term=vocab['terms'][0]
    base_rule=next(r for r in vocab['rules'] if r['rule_id']=='vip-coupon-form')
    for i,(form,text) in enumerate([('领卷','甲'),('领卷','乙'),('领卷','丙'),('领卷','丁'),('卷包','奖励')]):
        key='fixture-'+str(i)
        vocab['terms'].append(dict(base_term,term_id=key,text=text,readings=[]))
        vocab['rules'].append(dict(base_rule,rule_id=key,form=form,target=key,priority=10-i,action='suggest'))
    scanned=scan(raw,vocab)
    assert set(scanned[0])=={(2,4),(3,5)}
    assert [h['text'] for h in scanned[0][2,4]]==list('甲乙丙丁')
    merged=merge(raw,[],scanned)['spans']
    assert len(merged)==1 and merged[0]['original']=='领卷包'
    assert [c['text'] for c in merged[0]['candidates']]==['甲包','乙包','丙包','丁包','领奖励']
