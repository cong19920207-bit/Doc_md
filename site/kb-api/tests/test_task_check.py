# -*- coding: utf-8 -*-
"""CHK-02 protocol: current expression, explicit historical purpose, and invalid output."""
from copy import deepcopy
import asyncio
import json

import pytest

from app.tasks import TaskPrepError, TaskPreparer, parse_task_prep, settle, reopen_task_gaps


def task(tid="T1", goal="解释 VIP", **changes):
    row = {"task_id": tid, "goal": goal, "mode": "解释", "scope": "",
           "constraints": [], "depends_on": [], "check": "ready", "gap_ids": [],
           "history_requirement_ids": [],
           "target": {"kind": "none", "text": "", "history_requirement_id": None}}
    row.update(changes)
    return row


def prep(tasks=None, **changes):
    body = {"schema_version": "task-prep-v2", "tasks": tasks or [task()], "excluded": [],
            "information_gaps": [], "response_constraint": "", "history_requirements": [], "answer_groups": []}
    body.update(changes)
    return body


def historical():
    requirement = {"requirement_id": "H1", "task_ids": ["T1"], "purpose": "verification",
                   "required": True, "required_scope": "full", "source": {"kind": "current_input", "quote": "核验你此前那条回答"},
                   "target": {"kind": "answer", "clue": "此前那条回答", "message_id": "m-old",
                              "exec_id": "e-old", "round_id": None, "version_no": 1}}
    target = {"kind": "history_answer", "text": "", "history_requirement_id": "H1"}
    return prep([task(goal="核验此前回答", mode="核验", history_requirement_ids=["H1"], target=target)],
                history_requirements=[requirement])


def parse(body):
    return parse_task_prep(json.dumps(body, ensure_ascii=False))


@pytest.mark.parametrize("phrase", ["不重复", "避免重复", "别重复", "不要赘述"])
def test_chk02_plain_expression_does_not_create_history(phrase):
    body = prep([task(constraints=[phrase])], response_constraint=phrase)
    actual = parse(body)
    assert actual.get("history_requirements") == []
    assert actual["tasks"][0].get("history_requirement_ids") == []
    assert actual["response_constraint"] == phrase
    assert actual["tasks"][0]["check"] == "ready"


def test_chk02_current_verification_has_current_target():
    target = {"kind": "current_input", "text": "链接支付是否算首充", "history_requirement_id": None}
    body = prep([task(goal="核验链接支付首充认定", mode="核验", target=target)])
    actual = parse(body)
    assert actual["tasks"][0].get("target") == target
    assert actual.get("history_requirements") == []


def test_chk02_true_history_keeps_selected_version_and_purpose():
    actual = parse(historical())
    assert actual.get("history_requirements") == historical()["history_requirements"]
    assert actual["tasks"][0].get("target") == {
        "kind": "history_answer", "text": "", "history_requirement_id": "H1"}


@pytest.mark.parametrize("field", ["schema_version", "history_requirements"])
def test_chk02_missing_protocol_fields_never_default_to_no_history(field):
    body = prep()
    del body[field]
    with pytest.raises(TaskPrepError):
        parse(body)


@pytest.mark.parametrize("field", ["scope", "constraints", "depends_on", "gap_ids", "history_requirement_ids", "target"])
def test_chk02_missing_task_fields_are_rejected(field):
    body = prep()
    del body["tasks"][0][field]
    with pytest.raises(TaskPrepError):
        parse(body)


@pytest.mark.parametrize("fault", ["unknown_task", "unknown_requirement", "wrong_target_kind",
                                    "empty_source", "invalid_source", "duplicate_requirement", "invalid_version"])
def test_chk02_illegal_history_associations_are_rejected(fault):
    body = historical()
    h = body["history_requirements"][0]
    if fault == "unknown_task":
        h["task_ids"] = ["T9"]
    elif fault == "unknown_requirement":
        body["tasks"][0]["history_requirement_ids"] = ["H9"]
    elif fault == "wrong_target_kind":
        body["tasks"][0]["target"]["kind"] = "history_clarification"
    elif fault == "empty_source":
        h["source"]["quote"] = ""
    elif fault == "invalid_source":
        h["source"]["kind"] = "model_advice"
    elif fault == "duplicate_requirement":
        body["history_requirements"].append(deepcopy(h))
    else:
        h["target"]["version_no"] = True
    with pytest.raises(TaskPrepError):
        parse(body)


def test_chk02_task_dependency_cycle_is_rejected():
    body = prep([task(depends_on=["T2"]), task("T2", "解释拉新", depends_on=["T1"])])
    with pytest.raises(TaskPrepError):
        parse(body)


def test_chk02_empty_dependency_id_is_not_silently_removed():
    with pytest.raises(TaskPrepError):
        parse(prep([task(depends_on=[""])]))


def test_chk02_old_protocol_is_rejected_instead_of_assumed_independent():
    body = {"tasks": [{"task_id": "T1", "goal": "解释 VIP", "mode": "解释", "check": "ready"}],
            "excluded": [], "information_gaps": [], "response_constraint": ""}
    with pytest.raises(TaskPrepError):
        parse(body)


def test_chk02_unrelated_history_cannot_change_declared_current_target_or_add_calls():
    class Models:
        def __init__(self):
            self.calls = []

        async def rewrite(self, messages, temperature):
            self.calls.append(messages)
            return json.dumps(prep([task(mode="核验", goal="核验链接支付是否算首充",
                target={"kind": "current_input", "text": "链接支付是否算首充", "history_requirement_id": None})]),
                ensure_ascii=False)

    models = Models()
    actual = asyncio.run(TaskPreparer(models).prepare("核验链接支付是否算首充", [
        {"user": "无关问题", "assistant": "无关旧回答"}], "knowledge_query", False,
        {"temperature": 0.2}))
    assert len(models.calls) == 1
    assert actual["tasks"][0].get("target", {}).get("text") == "链接支付是否算首充"
    assert actual.get("history_requirements") == []


@pytest.mark.parametrize("carry", [None, "原任务：解释 VIP，已交付"])
def test_chk02_c34_invented_history_source_is_invalid_not_missing_business_history(carry):
    class Models:
        calls = 0

        async def rewrite(self, messages, temperature):
            self.calls += 1
            return json.dumps(historical(), ensure_ascii=False)

    models = Models()
    with pytest.raises(TaskPrepError) as error:
        asyncio.run(TaskPreparer(models).prepare("解释 VIP，避免重复", [
            {"user": "无关问句", "assistant": "核验你此前那条回答"}], "knowledge_query", False,
            {}, carry=carry))
    assert error.value.code == "task_prep_invalid"
    assert error.value.detail == "history_source_unproven"
    assert models.calls == 1


def test_chk02_explicit_user_history_source_passes_single_call():
    class Models:
        async def rewrite(self, messages, temperature):
            return json.dumps(historical(), ensure_ascii=False)

    result = asyncio.run(TaskPreparer(Models()).prepare("请核验你此前那条回答", [], "knowledge_query", False, {}))
    assert result["history_requirements"][0]["purpose"] == "verification"


def gap(kind="history_object", status="open", task_ids=None, required=True):
    return {"gap_id": "G1", "type": kind, "status": status, "task_ids": task_ids or ["T1"],
            "required": required, "clue": "所指对象", "candidates": []}


def group(task_ids=None):
    return {"group_id": "A1", "task_ids": task_ids or ["T1", "T2"], "policy": "all_ready",
            "source": {"kind": "current_input", "quote": "全部组合后再回答"}}


@pytest.mark.parametrize("kind,check", [("history_object", "needs_history"),
    ("user_condition", "needs_user_input"), ("candidate_choice", "ambiguous")])
def test_chk03_required_open_gap_overrides_ready_and_keeps_independent(kind, check):
    result = settle(prep([task(gap_ids=["G1"]), task("T2", "解释币商")], information_gaps=[gap(kind)]))
    assert [t["check"] for t in result["tasks"]] == [check, "ready"]
    assert result["outcome"] == "run" and result["partial"] is True


def test_chk03_shared_gap_links_every_affected_task_even_if_one_reverse_link_missing():
    result = settle(prep([task(gap_ids=["G1"]), task("T2")], information_gaps=[gap(task_ids=["T1", "T2"])]))
    assert [t["check"] for t in result["tasks"]] == ["needs_history", "needs_history"]
    assert result["tasks"][1]["gap_ids"] == ["G1"]


def test_chk03_resolved_gap_reenables_upstream_and_transitive_dependents():
    blocked = settle(prep([task(check="needs_user_input", gap_ids=["G1"]),
        task("T2", depends_on=["T1"]), task("T3", depends_on=["T2"])], information_gaps=[gap("user_condition")]))
    assert [t["check"] for t in blocked["tasks"]] == ["needs_user_input", "blocked_by_dependency", "blocked_by_dependency"]
    blocked["information_gaps"][0]["status"] = "resolved"
    result = settle(blocked)
    assert [t["check"] for t in result["tasks"]] == ["ready", "ready", "ready"]
    assert result["outcome"] == "run" and result["partial"] is False


def test_chk03_optional_gap_does_not_block():
    result = settle(prep([task(gap_ids=["G1"])], information_gaps=[gap(required=False)]))
    assert result["tasks"][0]["check"] == "ready"


def test_chk03_comparison_is_blocked_without_turning_unknown_knowledge_into_user_gap():
    result = settle(prep([task(check="knowledge_insufficient"), task("T2"),
        task("T3", mode="对照", depends_on=["T1", "T2"])]))
    assert result["information_gaps"] == []
    assert [t["check"] for t in result["tasks"]] == ["knowledge_insufficient", "ready", "blocked_by_dependency"]


def test_chk03_all_ready_group_blocks_its_members_but_keeps_external_independent_task():
    result = settle(prep([task(), task("T2", check="needs_user_input", gap_ids=["G1"]),
        task("T3", "解释签到")], information_gaps=[gap("user_condition", task_ids=["T2"])], answer_groups=[group()]))
    assert [t["check"] for t in result["tasks"]] == ["blocked_by_dependency", "needs_user_input", "ready"]
    assert result["tasks"][0]["blocking_group_ids"] == ["A1"]
    assert "整体" in result["tasks"][0]["reason"]
    result["information_gaps"][0]["status"] = "resolved"
    assert all(t["check"] == "ready" for t in settle(result)["tasks"])


def test_chk03_group_block_propagates_to_external_dependents():
    result = settle(prep([task(), task("T2", check="needs_history", gap_ids=["G1"]),
        task("T3", depends_on=["T1"])], information_gaps=[gap(task_ids=["T2"])], answer_groups=[group()]))
    assert result["outcome"] == "unfinished"
    assert result["tasks"][2]["check"] == "blocked_by_dependency"


@pytest.mark.parametrize("changes", [{"depends_on": ["T9"]}, {"gap_ids": ["G9"]}])
def test_chk03_recheck_invalid_runtime_association_is_system_error(changes):
    with pytest.raises(TaskPrepError):
        settle(prep([task(**changes)]))


def test_chk03_delivered_independent_task_is_not_scheduled_again_on_gap_resolution():
    state = prep([task(), task("T2", check="needs_user_input", gap_ids=["G1"])],
        information_gaps=[gap("user_condition", "resolved", ["T2"])], delivered_task_ids=["T1"])
    result = settle(state)
    assert result["execute_task_ids"] == ["T2"]
    assert result["tasks"][0]["will_execute"] is False
    assert result["tasks"][0]["check"] == "ready"


def test_chk03_object_correction_reopens_only_related_gap_and_delivery():
    other = dict(gap("user_condition", "resolved", ["T2"]), gap_id="G2")
    original = prep([task(gap_ids=["G1"]), task("T2", gap_ids=["G2"])],
        information_gaps=[gap(status="resolved"), other], delivered_task_ids=["T1", "T2"])
    result = reopen_task_gaps(original, ["T1"])
    assert [g["status"] for g in result["information_gaps"]] == ["open", "resolved"]
    assert result["delivered_task_ids"] == ["T2"]
    assert original["information_gaps"][0]["status"] == "resolved"


@pytest.mark.parametrize("change", [lambda b: b.pop("answer_groups"),
    lambda b: b.update(answer_groups=[group(["T1", "T9"])]),
    lambda b: b.update(answer_groups=[group(["T1"])]),
    lambda b: b.update(answer_groups=[group(), group()])])
def test_chk03_invalid_group_declaration_is_rejected(change):
    body = prep([task(), task("T2")])
    change(body)
    with pytest.raises(TaskPrepError):
        parse(body)
