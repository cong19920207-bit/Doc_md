# -*- coding: utf-8 -*-
from copy import deepcopy
import asyncio
import json

import pytest

from app.main import _generate_handoff
from app.tasks import settle
from app.pipeline import Pipeline
from app.evidence import EvidenceChecker
from app.effective_input import make_effective_input
from test_task_check import prep, task, historical, gap


def handoff(body, l1=None, rc=""):
    state = settle(body)
    ready = [t for t in state["tasks"] if t["will_execute"]]
    return _generate_handoff(l1 or [], False, ready, state, {"response_constraint": rc}, "2026-10-09 01:00:00")


@pytest.mark.parametrize("expression", ["不重复", "避免重复", "别重复", "不要赘述"])
def test_chk06_expression_does_not_create_history_contract_gap(expression):
    actual, gap = handoff(prep(response_constraint=expression), rc=expression)
    assert gap is None and actual["avoid_repeat"] is False
    assert actual["history"] == []


def test_chk06_current_verification_never_uses_unrelated_previous_answer():
    body = prep([task(mode="核验", target={"kind": "current_input", "text": "链接支付不计首充", "history_requirement_id": None})])
    actual, gap = handoff(body, [{"user": "无关问题", "assistant": "无关旧回答"}])
    assert gap is None
    assert actual["verification_target"] == "链接支付不计首充"
    assert actual["verification_targets"][0]["kind"] == "current_input"
    assert actual["history"] == []


def bound_body(purpose="verification"):
    body = historical()
    requirement = body["history_requirements"][0]
    requirement["purpose"] = purpose
    text = "退款当天到账。"
    requirement["resolution"] = {"status": "resolved", "reason": None, "references": [{
        "message_id": "m-old", "exec_id": "e-old", "round_id": "r-old", "version_no": 1,
        "role": "assistant", "text": text, "content_scope": "full", "range": [0, len(text)], "total_chars": len(text)}]}
    return body


def test_chk06_historical_verification_uses_bound_older_answer_not_latest():
    actual, gap = handoff(bound_body(), [{"user": "另一个问题", "assistant": "完全无关的最新回答"}])
    assert gap is None and actual["verification_target"] == "退款当天到账。"
    assert actual["verification_targets"][0]["reference"]["message_id"] == "m-old"
    assert "完全无关" not in str(actual)


def test_chk06_true_historical_deduplication_is_based_on_purpose_and_correct_original():
    body = bound_body("deduplicate")
    body["tasks"][0]["mode"] = "查询"
    actual, gap = handoff(body)
    assert gap is None and actual["avoid_repeat"] is True
    assert "退款当天到账。" in actual["history"][0]


def test_chk06_wrong_bound_identity_cannot_make_history_contract_succeed():
    body = bound_body()
    body["history_requirements"][0]["resolution"]["references"][0]["exec_id"] = "wrong-exec"
    actual, gap = handoff(body, [{"assistant": "有旧回答但身份错误"}])
    assert gap is not None


def test_chk06_required_unresolved_original_is_not_satisfied_by_unrelated_l1():
    actual, gap = handoff(historical(), [{"assistant": "无关旧回答"}])
    assert gap is not None


def test_chk06_every_knowledge_consumer_uses_executable_input_with_original_as_separate_fact():
    state = settle(prep([task(goal="查渠道退款", check="needs_user_input", gap_ids=["G1"]), task("T2", "解释VIP")],
                        information_gaps=[gap("user_condition")]))
    original = "查渠道退款并解释VIP"
    payload = make_effective_input(state, original)
    cfg = {"_effective_input": payload, "_original_question": original, "_task_ids": ["T2"], "_task_brief": payload["task_brief"]}
    class Models:
        def __init__(self):
            self.messages, self.embedded = [], []
            self.replies = [json.dumps({"schema_version": "rewrite-v4", "query_task_ids": ["T2"], "status": "ready",
                "standalone_query": "VIP规则", "response_constraint": "", "missing_context": [], "confidence": 1,
                "named_feature_ids": [], "same_topic": False}), json.dumps({"check_status": "pass", "issues": [], "conflict": False}), "VIP说明"]
        async def rewrite(self, messages, temperature):
            self.messages.append(messages)
            return self.replies.pop(0)
        async def embed(self, texts):
            self.embedded.extend(texts)
            return [[0.0]]
    class Store:
        def hybrid_search(self, query_text, vector, k, **kwargs):
            return []
    models = Models()
    pipeline = Pipeline(Store(), models, lambda: {})
    rw = asyncio.run(pipeline.rewrite(original, [{"role": "assistant", "text": "无关旧回答"}], cfg))
    asyncio.run(pipeline.retrieve(original, rw["rewrite_query"], [], cfg))
    assert all("查渠道退款" not in text for text in models.embedded)
    assert "无关旧回答" not in str(models.messages[0])
    generated = pipeline.generate_messages(original, rw, [], cfg)[1]["content"]
    assert generated.startswith("当前可执行任务输入：解释VIP\n")
    assert '原始用户输入（仅来源事实' in generated and original in generated
    checker = EvidenceChecker(models)
    asyncio.run(checker.check(original, payload["task_brief"], "VIP规则", "", "VIP说明", [], cfg))
    asyncio.run(checker.repair(original, payload["task_brief"], "VIP规则", "", "VIP说明", [], [], cfg))
    for messages in models.messages[1:]:
        assert messages[1]["content"].startswith("当前原句：解释VIP\n")
        assert '原始用户输入（仅来源事实' in messages[1]["content"]
