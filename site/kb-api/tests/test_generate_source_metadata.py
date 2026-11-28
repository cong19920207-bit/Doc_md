# -*- coding: utf-8 -*-
"""Generate receives the same source facts that Check and Repair can verify."""
import copy
import json
import re

import pytest

from app.evidence import build_check_messages, build_repair_messages, evidence_items
from app.pipeline import Pipeline


def generate_source(block):
    user = Pipeline(None, None, lambda: {}).generate_messages(
        "查询规则", {"rewrite_query": "查询规则"}, [block], {},
    )[1]["content"]
    return user.split("本轮生成集：\n", 1)[1].split("\n", 1)


def test_generate_exposes_actual_heading_instead_of_next_heading_in_body():
    header, body = generate_source({
        "path": "prd/design/vip/brief/current.md", "chunk_id": "vip.flow-main",
        "feature_id": "vip", "anchor": "flow-main", "heading": "总流程",
        "content": "商店充值按 200 金币 = 1 财富值计入 VIP。\n\n### 财富值与周期",
    })
    assert 'heading="总流程"' in header
    assert 'heading="财富值与周期"' not in header
    assert body == "商店充值按 200 金币 = 1 财富值计入 VIP。\n\n### 财富值与周期"


def test_generate_json_escapes_heading_without_creating_another_metadata_line():
    header, body = generate_source({
        "chunk_id": "source.flow", "heading": '总流程\n"引号"\\续行', "content": "规则正文",
    })
    encoded = re.search(r'heading=("(?:\\.|[^"\\])*")', header)
    assert encoded is not None
    assert encoded.group(1) == '"总流程\\n\\"引号\\"\\\\续行"'
    assert json.loads(encoded.group(1)) == '总流程\n"引号"\\续行'
    assert body == "规则正文"


@pytest.mark.parametrize("heading_fields", [{}, {"heading": None}, {"heading": ""}])
def test_generate_does_not_guess_missing_heading_from_body_or_anchor(heading_fields):
    header, body = generate_source({
        "chunk_id": "source.flow", "anchor": "flow", "content": "## 另一标题\n规则正文",
        **heading_fields,
    })
    assert 'heading=""' in header
    assert 'heading="另一标题"' not in header
    assert body == "## 另一标题\n规则正文"


@pytest.mark.parametrize("scope", ["full", "excerpt"])
def test_generate_preserves_source_body_hash_and_scope_used_by_check_and_repair(scope):
    body = "规则\r\n200 金币 = 1 财富值。\n\n## 下一标题\n"
    block = {
        "path": "来源/brief.md", "chunk_id": "source.flow", "feature_id": "vip",
        "heading": "实际标题", "content": body, "content_hash": "original-content-hash",
        "content_scope": scope,
    }
    before = copy.deepcopy(block)
    header, generated_body = generate_source(block)
    assert 'heading="实际标题"' in header
    assert "content_hash=original-content-hash" in header
    assert ("正文范围：片段（非全文）" in header) == (scope == "excerpt")
    assert generated_body == "规则\r\n200 金币 = 1 财富值。\n\n## 下一标题\n"

    evidence = evidence_items([block])
    assert evidence[0]["content_hash"] == "original-content-hash"
    assert evidence[0]["content_scope"] == scope
    check = build_check_messages("查询规则", None, "查询规则", "", "草稿", evidence)[1]["content"]
    repair = build_repair_messages("查询规则", None, "查询规则", "", "草稿", [], evidence)[1]["content"]
    for user in (check, repair):
        assert 'heading="实际标题"' in user.split("【E1 正文开始】", 1)[0]
        assert user.split("【E1 正文开始】\n", 1)[1].split("\n【E1 正文结束】", 1)[0] == generated_body
    assert block == before
