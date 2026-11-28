"""Frozen synthetic history is case input, never a production conversation import."""
import asyncio
from copy import deepcopy
import pytest
from app.config_store import ConfigStore
from app.test_runs import TestBook as Book, TestError as CaseError


def history():
    return [dict(id='case-user', role='user', content='签到每天能领取几次？', round_id='case-round', exec_id='case-exec-1'),
            dict(id='case-answer-v1', role='assistant', content='签到每天可以领取一次奖励。', round_id='case-round', exec_id='case-exec-1', version_no=1, is_current=False),
            dict(id='case-answer-v2', role='assistant', content='每日可以领取一次签到奖励。', round_id='case-round', exec_id='case-exec-2', version_no=2, is_current=True)]


def case_body(**extra):
    return dict(id='frozen-history',input='核验上一条回答',mode='chain',slot='router',critical=True,
                assertions={'schema_ok':True},messages=history(),**extra)


def test_case_history_is_frozen_persisted_and_used_without_source_access(tmp_path):
    book=Book(tmp_path/'book.json');body=case_body();case=book.add_case(body)
    body['messages'][1]['content']='客户端后改'
    assert case['messages'][1]['content']=='签到每天可以领取一次奖励。'
    assert Book(book.path).cases[case['id']]['messages']==case['messages']
    seen=[]
    async def execute(row):seen.extend(deepcopy(row['snapshot']['messages']));return {'output':'done','error':None}
    book.bind_executor(execute)
    async def go():
        run=book.start({'case_id':case['id'],'rev':0},'actor',ConfigStore(tmp_path/'cfg.json').test_config())
        await asyncio.gather(*list(book._tasks));return book.get(run['id'])
    run=asyncio.run(go())
    assert seen==case['messages'] and run['snapshot']['source_type']=='synthetic_case'
    assert not run['source_conv'] and not run['imported']
    assert all(m['source']=='synthetic_case' for m in seen)
    assert seen[1]['version_no']==1 and seen[1]['is_current'] is False
    assert seen[2]['version_no']==2 and seen[2]['is_current'] is True


@pytest.mark.parametrize('mutation',[lambda rows:rows.append(dict(rows[0])),lambda rows:rows[1].update(version_no=True),
    lambda rows:rows[1].update(content='x'*20001),lambda rows:rows[1].update(is_current=True),lambda rows:rows[0].update(owner='production')])
def test_invalid_case_history_is_rejected(tmp_path,mutation):
    body=case_body();mutation(body['messages'])
    with pytest.raises(CaseError):Book(tmp_path/'book.json').add_case(body)


def test_frozen_history_cannot_be_replaced_with_live_source(tmp_path):
    book=Book(tmp_path/'book.json');case=book.add_case(case_body());book.bind_executor(lambda _:None)
    cfg=ConfigStore(tmp_path/'cfg.json').test_config()
    async def go():
        with pytest.raises(CaseError):book.start({'case_id':case['id'],'conv_id':'someone-else','message_ids':['other']},'actor',cfg)
    asyncio.run(go())
    assert not book.runs
