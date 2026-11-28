# -*- coding: utf-8 -*-
"""CHK-04: exact source identities and fresh ownership/clear boundaries."""
from copy import deepcopy
import asyncio
import json
import time

import pytest

from app.conv_store import ConvStore, MemoryConvRepo
from app.msg_store import MsgStore, MemoryMsgRepo
from app.memory_tool import MemoryTool, MemoryScope
from app.history_binding import bind_history, selected_carry
from app.tasks import find_carry
from app.recall import RecallWorkflow, RecallBudget
from test_task_check import historical, task


@pytest.fixture
def history():
    convs, msgs = ConvStore(MemoryConvRepo()), MsgStore(MemoryMsgRepo())
    conv = convs.create("owner", {"title": "隔离历史"})
    cid = conv["id"]
    u = msgs.append_user(cid, "请选择支付渠道", "req1", "e1")
    old = msgs.append_assistant(cid, u, "e1", "第一个转账；第二个YallaPay", "complete")
    current = msgs.append_assistant(cid, u, "e2", "第一个YallaPay；第二个IAP", "complete", "refresh", version_no=2, is_current=0)
    msgs.adopt_version(cid, u["round_id"], current["id"])
    scope = MemoryScope("owner", cid, 999, None, "2026-10-09 01:00:00")
    tool = MemoryTool(msgs, convs, None, None, None)
    runs = {"e1": {"biz_result": "clarify"}, "e2": {"biz_result": "clarify"}}
    return {"convs": convs, "msgs": msgs, "scope": scope, "tool": tool, "old": old, "current": current,
            "runs": runs, "get_run": runs.get, "cid": cid}


def declared(history, **changes):
    body = historical()
    body["tasks"].append(task("T2", "解释独立VIP"))
    body["history_requirements"][0]["target"].update(message_id=history["old"]["id"], exec_id="e1",
        round_id=history["old"]["round_id"], version_no=1, kind="clarification")
    body["history_requirements"][0]["target"].update(changes)
    body["tasks"][0]["target"]["kind"] = "history_clarification"
    return body


def bind(history, body=None, ids=None, result=None, scope=None):
    return bind_history(body or declared(history), history["tool"], scope or history["scope"],
        [history["old"]["id"]] if ids is None else ids, history["get_run"], result)


def test_chk04_selected_old_clarification_keeps_its_second_option(history):
    result = bind(history)
    resolution = result["history_requirements"][0]["resolution"]
    assert resolution["status"] == "resolved"
    ref = resolution["references"][0]
    assert (ref["message_id"], ref["exec_id"], ref["version_no"]) == (history["old"]["id"], "e1", 1)
    assert ref["text"] == "第一个转账；第二个YallaPay"
    assert "IAP" not in ref["text"]


@pytest.mark.parametrize("change", [{"exec_id": "e2"}, {"version_no": 2}, {"round_id": "wrong"}])
def test_chk04_mismatched_identity_never_substitutes_current(history, change):
    result = bind(history, declared(history, **change), ids=[history["old"]["id"], history["current"]["id"]])
    assert result["history_requirements"][0]["resolution"]["status"] != "resolved"
    assert result["tasks"][0]["check"] != "ready"
    assert result["tasks"][1]["check"] == "ready"


def test_chk04_clue_only_does_not_select_latest_even_if_history_is_loaded(history):
    body = declared(history, message_id=None, exec_id=None, round_id=None, version_no=None)
    result = bind(history, body, [history["old"]["id"], history["current"]["id"]])
    assert result["history_requirements"][0]["resolution"]["status"] == "open"


@pytest.mark.parametrize("boundary", ["foreign", "clear", "hidden", "snapshot"])
def test_chk04_fresh_boundary_checks_reject_stale_loaded_ids(history, boundary):
    scope = history["scope"]
    if boundary == "foreign":
        scope = MemoryScope("other", history["cid"], 999, None, scope.time_base)
    elif boundary == "clear":
        history["msgs"].clear(history["cid"], "owner")
    elif boundary == "hidden":
        history["convs"].delete("owner", history["cid"])
    else:
        scope = MemoryScope("owner", history["cid"], history["old"]["seq"], None, scope.time_base)
    result = bind(history, scope=scope)
    assert result["history_requirements"][0]["resolution"]["status"] != "resolved"
    assert result["tasks"][0]["check"] == "needs_history"


def test_chk04_actual_recall_message_ref_resolves_clue_only_target(history):
    body = declared(history, message_id=None, exec_id=None, round_id=None, version_no=None)
    open_result = bind(history, body, ids=[])
    gid = open_result["history_requirements"][0]["gap_id"]
    ref = history["tool"]._msg_view(history["old"])
    result = bind(history, open_result, ids=[], result={"bound_sources": {gid: [ref]}})
    assert result["tasks"][0]["check"] == "ready"
    assert result["history_requirements"][0]["resolution"]["references"][0]["message_id"] == history["old"]["id"]


def test_chk04_wrong_or_fabricated_fragment_does_not_satisfy_source(history):
    body = bind(history, ids=[])
    gid = body["history_requirements"][0]["gap_id"]
    ref = dict(history["tool"]._msg_view(history["old"]), text="冒充读取原文", completeness="fragment", range=[0, 6])
    result = bind(history, body, ids=[], result={"bound_sources": {gid: [ref]}})
    assert result["history_requirements"][0]["resolution"]["status"] != "resolved"


def test_chk04_carry_can_select_actual_old_clarification_execution(history):
    rows = history["msgs"].effective_messages(history["cid"])
    carry = find_carry(rows, 999, history["get_run"])
    actual = selected_carry(bind(history), carry, rows, 999, history["get_run"])
    assert actual["from_exec_id"] == "e1"
    assert actual["from_message_id"] == history["old"]["id"]
    assert actual["reply"] == "第一个转账；第二个YallaPay"


def recall_old(history, message_ids, seed_current=False):
    old = history['old']
    actions = [
        {'action': 'read', 'reads': [{'gap_id': 'G701', 'message_id': old['id']}]},
        {'action': 'handoff', 'resolved': [{'gap_id': 'G701', 'round_ids': [old['round_id']]}]},
    ]
    if message_ids is not None:
        actions[-1]['resolved'][0]['message_ids'] = message_ids
    class Models:
        async def rewrite(self, messages, temperature):
            return json.dumps(actions.pop(0))
    target = declared(history)['history_requirements'][0]['target']
    gaps = [{'gap_id': 'G701', 'goal': '核验旧澄清', 'clue': '第1版', 'depends_on': [], 'history_target': target}]
    seed = [history['tool']._round_view(history['msgs'].effective_messages(history['cid']), history['current']['id'])] if seed_current else None
    budget = RecallBudget(time.monotonic()+1000, calls=3, steps=4, parallel=1, tokens=6000)
    result = asyncio.run(RecallWorkflow(Models()).run('第1版第二个', [], gaps, history['tool'], history['scope'], budget, seed=seed))
    return result


def test_chk04_recall_preserves_selected_old_message_when_current_version_was_already_read(history):
    result = recall_old(history, [history['old']['id']], seed_current=True)
    assert result['stop_reason'] == 'ready'
    refs = result['bound_sources']['G701']
    assert [ref['message_id'] for ref in refs] == [history['old']['id']]
    assert refs[0]['version_no'] == 1 and refs[0]['text'].endswith('第二个YallaPay')


@pytest.mark.parametrize('selected', [None, 'current', 'invented'])
def test_chk04_recall_rejects_round_only_wrong_version_or_unread_message_handoff(history, selected):
    mids = None if selected is None else [history['current']['id'] if selected == 'current' else 'fabricated']
    result = recall_old(history, mids, seed_current=True)
    assert result['stop_reason'] == 'invalid_action'
    assert result['gap_status']['G701'] != 'resolved'


def test_chk04_read_exact_version_does_not_fall_back_to_current(history):
    request = {'gap_id': 'G1', 'round_id': history['old']['round_id'], 'version_no': 1}
    result = asyncio.run(history['tool'].read(history['scope'], [request]))
    answer = result['items'][0]['rounds'][0]['messages'][-1]
    assert answer['message_id'] == history['old']['id']
    request['version_no'] = 9
    missing = asyncio.run(history['tool'].read(history['scope'], [request]))
    assert missing['items'][0]['status'] == 'rejected' and missing['items'][0]['rounds'] == []


def test_chk04_carry_bounded_excerpt_is_never_labeled_as_full(history):
    result = bind_history(declared(history), history['tool'], history['scope'], [history['old']['id']],
                          history['get_run'], loaded_limits={history['old']['id']: 3})
    ref = result['history_requirements'][0]['resolution']['references'][0]
    assert ref['content_scope'] == 'fragment' and ref['range'] == [0, 3]
    assert ref['text'] == history['old']['content'][:3]
    assert result['history_requirements'][0]['resolution']['status'] == 'partial'
    assert result['tasks'][0]['check'] == 'needs_history'


def test_chk04_explicit_fragment_target_can_use_verified_bounded_original(history):
    body = declared(history)
    body['history_requirements'][0]['required_scope'] = 'fragment'
    body['tasks'][0]['target']['text'] = '第一个'
    result = bind_history(body, history['tool'], history['scope'], [history['old']['id']], history['get_run'],
                          loaded_limits={history['old']['id']: 3})
    assert result['history_requirements'][0]['resolution']['status'] == 'resolved'
    assert result['tasks'][0]['check'] == 'ready'


def test_chk06_previously_read_binding_survives_later_recall_result_and_is_freshly_revalidated(history):
    pending = bind(history, ids=[])
    gid = pending['history_requirements'][0]['gap_id']
    first = bind(history, pending, ids=[], result={'bound_sources': {gid: [history['tool']._msg_view(history['old'])]}})
    assert first['history_requirements'][0]['resolution']['status'] == 'resolved'
    after_other_recall = bind(history, first, ids=[], result={'bound_sources': {}, 'stop_reason': 'ready', 'coverage': None})
    assert after_other_recall['history_requirements'][0]['resolution']['status'] == 'resolved'
    history['msgs'].clear(history['cid'], 'owner')
    stale = bind(history, after_other_recall, ids=[], result={'bound_sources': {}, 'stop_reason': 'ready', 'coverage': None})
    assert stale['history_requirements'][0]['resolution']['status'] != 'resolved'
