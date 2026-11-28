# -*- coding: utf-8 -*-
from copy import deepcopy
import json

import pytest

from app.pipeline import RewriteInvalid, parse_rewrite_v3
from app.rewrite_scope import apply_rewrite_gaps, effective_query_input
from test_task_check import prep, task, group, historical


def missing(tid="T1", kind="user_condition", **changes):
    row = {"task_id": tid, "type": kind, "clue": "需要指定退款渠道"}
    row.update(changes)
    return row


def rewrite(*gaps, **changes):
    row = {"schema_version": "rewrite-v4", "status": "needs_context", "standalone_query": "",
           "rewrite_query": "", "missing_context": list(gaps), "response_constraint": "简短",
           "query_task_ids": [], "named_feature_ids": [], "same_topic": False, "confidence": 0.9}
    row.update(changes)
    return row


def test_chk05_local_condition_gap_keeps_independent_task_and_excludes_paused_query_input():
    result = apply_rewrite_gaps(prep([task(goal="查渠道退款"), task("T2", "解释VIP")], response_constraint="用表格"),
                                rewrite(missing()), "查退款并解释VIP")
    assert result["execute_task_ids"] == ["T2"]
    effective = effective_query_input(result)
    assert "解释VIP" in effective and "查渠道退款" not in effective
    assert "用表格" in effective and "简短" in effective


def test_chk05_all_ready_group_remains_blocked_on_rewrite_gap():
    result = apply_rewrite_gaps(prep([task(), task("T2")], answer_groups=[group()]), rewrite(missing()), "全部组合后再回答")
    assert result["execute_task_ids"] == []
    assert result["tasks"][1]["check"] == "blocked_by_dependency"


def test_chk05_unknown_missing_task_is_system_error_not_user_clarification():
    with pytest.raises(RewriteInvalid):
        apply_rewrite_gaps(prep(), rewrite(missing("T9")), "解释VIP")


def test_chk05_history_gap_keeps_declared_purpose_and_actual_input_source():
    requirement = historical()["history_requirements"][0]
    result = apply_rewrite_gaps(prep(), rewrite(missing(kind="history_object", history_requirement=requirement)), "核验你此前那条回答")
    assert result["history_requirements"][0]["purpose"] == "verification"
    assert result["tasks"][0]["check"] == "needs_history"


def test_chk05_invented_rewrite_history_source_is_system_error():
    requirement = historical()["history_requirements"][0]
    with pytest.raises(RewriteInvalid):
        apply_rewrite_gaps(prep(), rewrite(missing(kind="history_object", history_requirement=requirement)), "解释VIP，避免重复")


def test_chk05_v4_ready_query_must_declare_exact_active_tasks():
    body = rewrite(status="ready", standalone_query="解释VIP", missing_context=[], query_task_ids=["T1"])
    with pytest.raises(RewriteInvalid):
        parse_rewrite_v3(json.dumps(body), ["T2"])
    body["query_task_ids"] = ["T2"]
    assert parse_rewrite_v3(json.dumps(body), ["T2"])["query_task_ids"] == ["T2"]


def test_chk05_history_missing_cannot_default_to_unproven_reference():
    with pytest.raises(RewriteInvalid):
        parse_rewrite_v3(json.dumps(rewrite(missing(kind="history_object"))), ["T1"])


@pytest.mark.parametrize(("question", "expect_price"), [
    ("VIP等级8级需要充值多少美金", True),
    ("查询达到 VIP 等级 9 的充值金额（美元）", True),
    ("VIP8头像上的虫子值多少美元", False),
    ("只看VIP文档，VIP8需要充值多少美元", False),
    ("不充值可以领取价值多少美元的 VIP8 礼包", False),
    ("VIP8充值多少金币", False),
])
def test_vip_price_evidence_scope(question, expect_price):
    from app.pipeline import vip_recharge_amount
    assert vip_recharge_amount(question) is expect_price
