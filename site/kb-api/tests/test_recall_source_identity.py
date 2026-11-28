# -*- coding: utf-8 -*-
"""Recall must receive real identities of the already authorized L1 messages."""
import pytest

from app.recall import RecallBudget, RecallWorkflow


def test_recall_receives_actual_l1_identity_when_target_only_has_a_clue():
    turn = {'round_id': 'actual-round-with-two-versions',
            'assistant_msg_id': 'actual-current-message', 'exec_id': 'actual-current-execution',
            'version_no': 2, 'is_current': 1,
            'user': '链接支付是否算首充？', 'assistant': '这是当前第二版，不是要核验的第一版。'}
    gap = {'gap_id': 'G1', 'goal': '核验较早回答第1版', 'clue': '较早那次链接支付回答',
           'history_target': {'round_id': None, 'version_no': 1, 'message_id': None}}
    state = {'gap_status': {'G1': 'open'}, 'sources': {}, 'last_tool': ''}
    user = RecallWorkflow(None)._messages('核验较早回答第1版', [turn], [gap], state, RecallBudget(1000, clock=lambda: 0))[1]['content']
    assert 'round_id=actual-round-with-two-versions' in user
    assert 'assistant_msg_id=actual-current-message' in user
    assert 'exec_id=actual-current-execution' in user
    identity = next(line for line in user.splitlines() if line.startswith('回合1: '))
    assert 'version_no=2' in identity and 'is_current=1' in identity
    assert '"version_no": 1' in user and '这是当前第二版' in user
    assert 'lr-1' not in user


def test_recall_does_not_infer_unknown_l1_version_or_current_state():
    turn = {'round_id': 'known-round', 'assistant_msg_id': 'known-message', 'exec_id': 'known-execution',
            'user': '此前的回答是什么？', 'assistant': '版本属性未知的已读回答。'}
    state = {'gap_status': {'G1': 'open'}, 'sources': {}, 'last_tool': ''}
    user = RecallWorkflow(None)._messages('核验第1版', [turn], [{'gap_id': 'G1', 'goal': '核验第1版'}],
                                         state, RecallBudget(1000, clock=lambda: 0))[1]['content']
    identity = next(line for line in user.splitlines() if line.startswith('回合1: '))
    assert 'version_no=null' in identity and 'is_current=null' in identity


@pytest.mark.parametrize('current, expected', [(0, 'is_current=0'), (False, 'is_current=false')])
def test_recall_retains_explicit_noncurrent_l1_state(current, expected):
    turn = {'round_id': 'known-round', 'assistant_msg_id': 'old-message', 'exec_id': 'old-execution',
            'version_no': 1, 'is_current': current, 'user': '此前的回答是什么？', 'assistant': '已读旧版本。'}
    state = {'gap_status': {'G1': 'open'}, 'sources': {}, 'last_tool': ''}
    user = RecallWorkflow(None)._messages('核验第1版', [turn], [{'gap_id': 'G1', 'goal': '核验第1版'}],
                                         state, RecallBudget(1000, clock=lambda: 0))[1]['content']
    identity = next(line for line in user.splitlines() if line.startswith('回合1: '))
    assert 'version_no=1' in identity and expected in identity


def test_no_l1_does_not_supply_invented_source_identity():
    state = {'gap_status': {'G1': 'open'}, 'sources': {}, 'last_tool': ''}
    user = RecallWorkflow(None)._messages('核验缺失的旧回答', [], [{'gap_id': 'G1', 'goal': '核验旧回答'}], state, RecallBudget(1000, clock=lambda: 0))[1]['content']
    assert 'assistant_msg_id=' not in user and 'round_id=' not in user
