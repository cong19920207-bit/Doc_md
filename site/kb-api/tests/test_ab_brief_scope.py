# -*- coding: utf-8 -*-
"""离线核对首充规则进入 Generate 后仍保留权威 PRD 的角色范围。"""
import os
import re
from pathlib import Path

import pytest

from app.chunking import parse_brief
from app.pipeline import Pipeline


LIVE_ROOT = Path(__file__).resolve().parents[3] / "site" / "core-docs"


def _generate_evidence(feature_id: str, chunk_id: str) -> str:
    # 候选语料只能显式选择；默认检查实际语料。此函数不调用模型或向量库。
    root = Path(os.environ.get("HAYYO_AB_BRIEF_ROOT", str(LIVE_ROOT)))
    path = root / "prd" / "design" / feature_id / "brief" / "current.md"
    chunks = parse_brief(path, root, feature_id)
    block = next(chunk for chunk in chunks if chunk.chunk_id == chunk_id)
    pipeline = Pipeline(store=None, models=None, config_getter=lambda: {})
    question = "链接支付中付款人与收货人的权益分别如何归属？"
    messages = pipeline.generate_messages(
        question,
        {"rewrite_query": question, "named_feature_ids": [feature_id]},
        [block.payload()],
        {},
    )
    return messages[-1]["content"].split("本轮生成集：\n", 1)[1]


@pytest.mark.parametrize(
    "feature_id,chunk_id",
    [("yallapay", "yallapay.logic-pay"), ("recharge", "recharge.flow-main")],
)
def test_link_payment_first_charge_scope_matches_authoritative_prd(feature_id, chunk_id):
    """缺少付款人限定会扩大首充否定范围；两个生成来源都必须保留该限定。"""
    prd = (LIVE_ROOT / "prd/design/yallapay/PRD.md").read_text(encoding="utf-8")
    # 预期来自权威源，而不是从待修 brief 推导。
    assert "付款人链接支付不计算为首充，且收货人均不获得首充礼包" in prd
    evidence = _generate_evidence(feature_id, chunk_id)
    exclusions = [
        clause for clause in re.split(r"[。；;\n]", evidence)
        if "链接支付" in clause and "首充" in clause
    ]
    assert exclusions, f"{chunk_id} 缺少链接支付首充规则"
    for clause in exclusions:
        assert re.search(r"付款人(?:的)?链接支付不(?:算|计算为)首充", clause), (
            f"{chunk_id} 将付款人的首充排除扩大到未指定角色：{clause}"
        )


def test_link_payment_recipient_gift_exclusion_is_not_first_charge_count():
    """收货人不获礼包的明文依据必须保留，不能替换成收货人不计首充。"""
    prd = (LIVE_ROOT / "prd/design/yallapay/PRD.md").read_text(encoding="utf-8")
    assert "收货人均不获得首充礼包" in prd
    evidence = _generate_evidence("yallapay", "yallapay.logic-pay")
    assert re.search(r"收货人均不获(?:得)?首充礼包", evidence)
    assert not re.search(r"收货人(?:均|都)?不(?:算|计算为|计入|计)首充", evidence)


def test_link_payment_preserves_other_explicit_role_entitlements():
    """仅恢复首充主体，付款人权益和收货人 VIP 否定仍进入生成证据。"""
    prd = (LIVE_ROOT / "prd/design/yallapay/PRD.md").read_text(encoding="utf-8")
    assert "付款人可根据付款金额获得对应VIP积分（收货人不会获得VIP积分）" in prd
    assert "付款人根据付款获得金币数获得对应充值任务进度" in prd
    assert "付款人根据付款获得对应拉新体系奖励返利" in prd
    evidence = _generate_evidence("yallapay", "yallapay.logic-pay")
    assert "付款人获 VIP 积分、充值任务进度、拉新返利" in evidence
    assert "收货人不获 VIP 积分" in evidence
