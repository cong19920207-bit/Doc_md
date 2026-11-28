"""A 包：真实消息构造与结果分类的离线回归，不调用模型。"""
import asyncio
import json

import pytest

from app import settings
from app.evidence import EvidenceChecker, evidence_items, number_issue
from app.pipeline import Pipeline, numbers_ok, post_check_answer
from test_m5_orchestration import env, _ask, _last, _new_conv


BLOCKS = [{"feature_id": "vip", "chunk_id": "vip.fixture", "content": "VIP 是付费身份。"}]
SCOPE = {"_named_feature_ids": ["vip", "yallapay"], "_missing_named_feature_ids": ["yallapay"]}


class CapturingModel:
    def __init__(self):
        self.messages = []

    async def rewrite(self, messages, **kwargs):
        self.messages.append(messages)
        return json.dumps({"check_status": "pass", "issues": [], "conflict": False})


def test_named_and_missing_sources_reach_generate_check_repair_and_recheck():
    model = CapturingModel()
    checker = EvidenceChecker(model)
    pipeline = Pipeline(None, None, lambda: {})
    rewrite = {"rewrite_query": "解释两项规则", "named_feature_ids": SCOPE["_named_feature_ids"]}
    generate = pipeline.generate_messages("问", rewrite, BLOCKS, SCOPE)[1]["content"]
    evidence = evidence_items(BLOCKS)
    args = ("问", None, "解释两项规则", "", "VIP 是付费身份。", evidence, SCOPE)
    asyncio.run(checker.check(*args))
    asyncio.run(checker.repair(*args[:5], [], evidence, SCOPE))
    asyncio.run(checker.check(*args))
    for message in [generate, *(messages[1]["content"] for messages in model.messages)]:
        assert '本轮点名功能：["vip", "yallapay"]' in message
        assert '本轮无对应证据的点名功能：["yallapay"]' in message
    for messages in model.messages:
        body = messages[1]["content"].split("【E1 正文开始】\n", 1)[1].split("\n【E1 正文结束】", 1)[0]
        assert body == BLOCKS[0]["content"]


def test_missing_source_instruction_and_default_do_not_claim_whole_library_absence():
    user = Pipeline(None, None, lambda: {}).generate_messages(
        "问", {"rewrite_query": "问", "named_feature_ids": ["vip", "yallapay"]}, BLOCKS, SCOPE,
    )[1]["content"]
    assert "必须声明这些功能本轮未提供对应证据" in user
    assert "必须声明该功能本轮未提供对应证据" in settings.SYSTEM_PROMPT
    assert "必须声明该功能文档未写" not in settings.SYSTEM_PROMPT


@pytest.mark.parametrize("text", [
    "yallapay：本轮未提供对应证据，无法确认。",
    "文档未写相关细则。",
])
def test_only_missing_evidence_notice_is_still_refusal(text):
    assert post_check_answer(text, BLOCKS)["refused"] is True


def test_supported_partial_answer_with_new_notice_is_not_whole_round_refusal():
    answer = "VIP 是基于付费贡献的身份，可查看对应进度与权益；这里只说明提供的身份规则，暂不判断其他权益。\nyallapay：本轮未提供对应证据，无法确认。"
    result = post_check_answer(answer, BLOCKS)
    assert result["refused"] is False
    assert result["text"] == answer


def test_legacy_number_helpers_remain_available_without_postcheck_enforcement():
    ids = {"task_ids": ["T1"], "evidence_ids": ["E1"]}
    answer = "1. T1：VIP 是付费身份。出处：E1。"
    assert number_issue(answer, BLOCKS, **ids) is None
    assert numbers_ok(answer, BLOCKS, **ids) is True
    assert post_check_answer(answer, BLOCKS, **ids)["numbers_ok"] is None
    wrong = "1. T1：价格为 999 元。出处：E1。"
    assert number_issue(wrong, BLOCKS, **ids) is not None
    assert numbers_ok(wrong, BLOCKS, **ids) is False


def test_real_ask_delivers_numbered_task_answer_without_unnecessary_repair(env):
    pipe, check = env['pipe'], env['check']
    pipe.blocks = BLOCKS
    pipe.answer = "1. T1：VIP 是付费身份。出处：E1。"
    cid = _new_conv(env['client'])
    done = _last(_ask(env['client'], cid, "VIP 是什么？", "ab-structure"), "done")
    assert done['text'] == pipe.answer
    assert len(check.seen) == 1
    record = env['logs'].rows[done['exec_id']]['evidence_check']
    assert record['repair_count'] == 0
    assert record['rounds'][0]['check_status'] == 'pass'


def test_real_ask_passes_missing_scope_to_check_without_expanding_task(env):
    pipe = env['pipe']
    pipe.blocks = BLOCKS
    pipe.rw = {"rewrite_query": "解释 VIP 和链接支付", "same_topic": False,
               "named_feature_ids": ["vip", "yallapay"]}
    pipe.answer = "VIP 是付费身份。\nyallapay：本轮未提供对应证据，无法确认。"
    cid = _new_conv(env['client'])
    done = _last(_ask(env['client'], cid, "解释 VIP 和链接支付。", "ab-scope"), "done")
    assert done['text'] == pipe.answer
    generate_cfg = pipe.cfgs[-1]
    assert generate_cfg['_missing_named_feature_ids'] == ['yallapay']
    check_user = env['check'].seen[0][1]['content']
    assert '本轮点名功能：["vip", "yallapay"]' in check_user
    assert '本轮无对应证据的点名功能：["yallapay"]' in check_user


def test_real_ask_zero_blocks_keeps_empty_result_with_round_scoped_notice(env):
    env['pipe'].blocks = []
    cid = _new_conv(env['client'])
    events = _ask(env['client'], cid, "VIP 是什么？", "ab-no-blocks")
    assert _last(events, 'done')['status'] == 'empty'
    assert '本轮未提供对应证据' in _last(events, 'refuse')['text']
    assert not env['check'].seen
