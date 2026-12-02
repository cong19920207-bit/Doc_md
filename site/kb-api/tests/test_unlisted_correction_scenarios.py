"""Manual decisions for unlisted spellings, using the released fixture vocabulary and question API."""
from uuid import uuid4

import pytest

from app import main
from tests.test_auth_m1 import harness
from tests.test_correction_workflow import flow
from tests.test_question_inputs import formal_count, questions, send


def assert_unlisted(*forms):
    vocab = main.lexicon.view()['vocabulary']
    registered = {r['form'] for r in vocab['rules']} | {t['text'] for t in vocab['terms']}
    assert registered.isdisjoint(forms), '本用例必须用未登记写法测试'


@pytest.mark.parametrize('raw,forms,choices,mode,edited,expected,actions', [
    ('VIP8要冲直多少钱？', ['冲直'], ['recharge'], 'confirm', None, 'VIP8要充值多少钱？', ['selected']),
    ('VIP9需要充职多少美元？', ['充职'], ['keep'], 'confirm', None, 'VIP9需要充职多少美元？', ['kept']),
    ('VIP8要冲直多少钱，VIP9要充职多少钱？', ['冲直', '充职'], ['recharge', 'skip'], 'confirm', None,
     'VIP8要充值多少钱，VIP9要充职多少钱？', ['selected', 'skipped']),
    ('VIP8要充纸多少美元？', ['充纸'], [], 'edit', 'VIP8的积分门槛是什么？',
     'VIP8的积分门槛是什么？', ['edited']),
    ('VIP8要冲制多少钱？', ['冲制'], [], 'cancel', None, None, []),
], ids=['select', 'keep', 'select-and-skip', 'edit-off-list', 'cancel'])
def test_unlisted_spelling_waits_for_manual_decision(questions, raw, forms, choices, mode, edited, expected, actions):
    client, conv, *_ = questions
    assert_unlisted(*forms)
    card = send(client, conv, raw).json()
    targets = [s for s in card['spans'] if s['action'] == 'suggest']
    assert [(s['original'], [c['text'] for c in s['candidates']]) for s in targets] == [(f, ['充值']) for f in forms]
    assert card['state'] == 'waiting' and card['revision'] is None and card['exec_id'] is None
    assert formal_count(conv)[:3] == (0, 0, 0)
    payload = dict(mode=mode, action_id=uuid4().hex, choices={str(s['ordinal']): s['candidates'][0]['term_id'] if c == 'recharge' else c for s, c in zip(targets, choices)})
    if edited:
        payload['text'] = edited
    path = f"/api/kb/conversations/{conv}/inputs/{card['input_id']}"
    response = client.post(path + '/decision', json=payload)
    assert response.status_code == 200, response.text
    saved = client.get(path).json()
    assert saved['raw_text'] == raw
    if mode == 'cancel':
        assert saved['state'] == 'cancelled' and saved['revision'] is None
    else:
        revision = saved['revision']
        assert saved['state'] == 'finalized' and revision['effective_text'] == expected
        by_ordinal = {d['ordinal']: d['action'] for d in revision['decisions']}
        assert [by_ordinal[s['ordinal']] for s in targets] == actions
    assert formal_count(conv)[:3] == (0, 0, 0)


@pytest.mark.parametrize('raw,old,new,goal', [
    ('B用户冲了多少必？', '必', '金币', 'B用户冲了多少必'),
    ('我的金避余额在哪看？', '金避', '金币', '金避余额在哪看'),
    ('聊天汽泡怎么换？', '聊天汽泡', '聊天气泡', '聊天汽泡怎么换'),
], ids=['unlisted-coin-unit', 'unlisted-wallet-typo', 'unlisted-target'])
def test_no_card_then_user_explicitly_corrects_previous_question(flow, raw, old, new, goal):
    assert_unlisted(old)
    if new == '聊天气泡':
        assert_unlisted(new)
    first, run = flow.ask(raw, [goal])
    assert first['state'] == 'finalized' and first['revision']['source'] == 'original'
    assert first['revision']['effective_text'] == raw and first['spans'] == []
    assert run['exec_state'] == 'completed'
    assert not any(e['kind'] == 'task_amended' for e in main.inputs.read(first['input_id'])['events'])
    correction = f'上一题，我说的是{new}，不是{old}'
    revised_goal = goal.replace(old, new)
    second, after = flow.ask(correction, [revised_goal])
    updates = [e['details'] for e in main.inputs.read(second['input_id'])['events'] if e['kind'] == 'task_amended']
    assert [(u['target_exec_id'], u['prior_goal'], u['corrected_goal']) for u in updates] == [
        (run['round_id'], goal, revised_goal)]
    assert after['exec_state'] == 'completed'
    assert revised_goal in flow.prep.seen[-1][-1]['content']
    assert flow.messages.get_by_ids(flow.conv, [run['user_msg_id']])[0]['content'] == raw


def test_unlisted_typo_and_two_meanings_of_b(flow):
    assert_unlisted('冲直')
    raw = 'B用户升VIP8要冲直多少钱，给用户B转了20B怎么查？'
    final = 'B用户升VIP8要充值多少钱，给用户B转了20B怎么查？'
    execution = 'B用户升VIP8要充值多少钱，给用户B转了20金币怎么查？'
    card, run = flow.ask(raw, [execution], dict(mode='confirm', choices={'0': 'recharge', '1': '金币'}))
    assert [(s['original'], s['action']) for s in card['spans']] == [('冲直', 'suggest'), ('B', 'suggest')]
    assert card['spans'][-1]['start_cp'] == raw.rindex('B')
    assert card['raw_text'] == raw and card['revision']['effective_text'] == final
    assert run['exec_state'] == 'completed' and execution in flow.route.seen[-1][-1]['content']


def test_manual_amendment_of_ambiguous_unlisted_object(flow):
    assert_unlisted('金避')
    first, run = flow.ask('金避余额在哪看，金避明细怎么查？', ['金避余额在哪看', '金避明细怎么查'])
    assert not first['spans'] and run['exec_state'] == 'completed'
    retrievals = sum(kind == 'retrieve' for kind, _ in flow.pipe.calls)
    second, after = flow.ask('上一题，我说的是金币，不是金避', [])
    assert after['biz_result'] == 'clarify'
    assert sum(kind == 'retrieve' for kind, _ in flow.pipe.calls) == retrievals
    assert not any(e['kind'] == 'task_amended' for e in main.inputs.read(second['input_id'])['events'])
    assert '金避余额在哪看' in after['answer'] and '金避明细怎么查' in after['answer']


@pytest.mark.parametrize('raw,term', [
    ('我把昵称改成了冲直，这会影响钱包余额吗？', '冲直'),
    ('礼物页写着小月票，这是什么？', '小月票'),
], ids=['literal-nickname', 'unknown-name'])
def test_unlisted_terms_stay_literal_without_evidence(questions, raw, term):
    client, conv, *_ = questions
    assert_unlisted(term)
    card = send(client, conv, raw).json()
    assert card['state'] == 'finalized' and card['revision']['source'] == 'original'
    assert card['revision']['effective_text'] == raw
    assert not any(s['action'] != 'keep' for s in card['spans'])
