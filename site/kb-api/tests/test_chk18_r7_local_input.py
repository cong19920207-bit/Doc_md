"""授权的本地输入表示修复；不验证模型语义、不调用网络。"""
import json

from app import settings
from app.evidence import build_check_messages, build_repair_messages, evidence_items
from app.l1 import assemble_from_ids, assemble_l1, as_history, snapshot_meta
from app.tasks import build_prep_messages


def _rows():
    common = {"round_id": "round-1", "round_seq": 1, "created_at": "2026-10-01T10:00:00"}
    return [
        {**common, "id": "user-1", "role": "user", "seq": 1, "content": "旧问题"},
        {**common, "id": "answer-v1", "role": "assistant", "seq": 2,
         "content": "第一版正文", "exec_id": "exec-v1", "version_no": 1, "is_current": 0},
        {**common, "id": "answer-v2", "role": "assistant", "seq": 3,
         "content": "第二版正文", "exec_id": "exec-v2", "version_no": 2, "is_current": 1},
    ]


def test_current_l1_identity_exposes_selected_real_version_to_taskprep():
    l1 = assemble_l1(_rows())
    turn = l1["turns"][0]
    assert (turn["assistant_msg_id"], turn["exec_id"], turn["version_no"], turn["is_current"]) == (
        "answer-v2", "exec-v2", 2, 1)
    text = build_prep_messages("核验这个回合的第一版", l1["turns"], "knowledge_query", True)[1]["content"]
    assert "assistant_msg_id=answer-v2，exec_id=exec-v2，version_no=2，is_current=1" in text
    assert "assistant_msg_id=answer-v1" not in text
    assert as_history(l1) == [{"role": "user", "text": "旧问题"}, {"role": "assistant", "text": "第二版正文"}]
    assert snapshot_meta(l1)["l1_msg_ids"] == [["user-1", "answer-v2"]]


def test_snapshot_l1_keeps_original_selected_message_and_actual_adoption_flag():
    l1 = assemble_from_ids(_rows(), [["user-1", "answer-v1"]])
    turn = l1["turns"][0]
    assert (turn["assistant_msg_id"], turn["version_no"], turn["is_current"]) == ("answer-v1", 1, 0)
    assert turn["assistant"] == "第一版正文"
    text = build_prep_messages("继续", l1["turns"], "knowledge_query", True)[1]["content"]
    assert "version_no=1，is_current=0" in text
    assert snapshot_meta(l1)["l1_msg_ids"] == [["user-1", "answer-v1"]]
    assert l1["missing"] == 0


def test_missing_legacy_metadata_stays_unknown_instead_of_guessing_version_one():
    rows = [_rows()[0], _rows()[2]]
    rows[1].pop("version_no")
    rows[1].pop("is_current")
    for l1 in (assemble_l1(rows), assemble_from_ids(rows, [["user-1", "answer-v2"]])):
        turn = l1["turns"][0]
        assert "version_no" in turn and turn["version_no"] is None
        assert "is_current" in turn and turn["is_current"] is None
        text = build_prep_messages("继续", l1["turns"], "knowledge_query", True)[1]["content"]
        assert "version_no=null，is_current=null" in text


def test_check_uses_source_heading_and_explicit_bounds_without_rewriting_body():
    # 下节标题已经在冻结正文末尾：不得删掉它或推断成当前块标题。
    body = "总流程原文\r\n规则。\n\n## 钱包与档位\n"
    block = {"path": "充值/PRD.md", "chunk_id": "recharge.flow-main", "heading": "总流程",
             "content_hash": "frozen-hash", "content_scope": "excerpt", "content": body}
    evidence = evidence_items([block])
    assert evidence[0]["heading"] == "总流程"
    assert evidence[0]["content"] == body and evidence[0]["content_hash"] == "frozen-hash"
    user = build_check_messages("问句", None, "问句", "", "草稿", evidence)[1]["content"]
    assert 'heading="总流程"' in user and "正文范围：片段（非全文）" in user
    begin, end = "【E1 正文开始】\n", "\n【E1 正文结束】"
    assert user.split(begin, 1)[1].split(end, 1)[0] == body
    assert 'heading="钱包与档位"' not in user


def test_check_does_not_invent_heading_when_missing_or_blur_distinct_blocks():
    evidence = evidence_items([{"path": "a", "chunk_id": "one", "content": "## 次节标题"},
                               {"path": "a", "chunk_id": "two", "heading": '标题\n"引号"', "content": "原文二"}])
    user = build_check_messages("问", None, "问", "", "草稿", evidence)[1]["content"]
    assert 'heading=""' in user
    assert "heading=" + json.dumps('标题\n"引号"', ensure_ascii=False) in user
    assert "【E1 正文结束】" in user and "【E2 正文开始】" in user
    assert user.index("【E1 正文结束】") < user.index("【E2 正文开始】")


def test_repair_receives_source_identity_and_unchanged_body_to_correct_misnamed_citation():
    body = "原文\n## 下一标题"
    evidence = evidence_items([{"path": "a", "chunk_id": "one", "heading": "实际标题", "content": body}])
    check = build_check_messages("问", None, "问", "", "草稿", evidence)
    issues = [{"answer_span": "下一标题", "evidence_ids": ["E1"],
               "reason": "one 对应实际标题，下一标题是正文中的其他节标题。"}]
    repair = build_repair_messages("问", None, "问", "", "草稿", issues, evidence)
    assert check[0]["content"] == settings.CHECK_PROMPT
    assert repair[0]["content"] == settings.REPAIR_PROMPT
    user = repair[1]["content"]
    assert '[E1] path=a chunk_id=one heading="实际标题"' in user
    assert user.split("【E1 正文开始】\n", 1)[1].split("\n【E1 正文结束】", 1)[0] == body
    assert "one 对应实际标题，下一标题是正文中的其他节标题。" in user
