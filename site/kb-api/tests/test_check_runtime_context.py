"""Consumer-visible context for Check/Repair, independent of business rules."""
import json

from app.evidence import build_check_messages, build_repair_messages, evidence_items


def block(**extra):
    return {"path":"test-fixture://B06/source-A", "chunk_id":"test-fixture://B06/source-A",
            "heading":"隔离测试资料；非 Hayyo 权威规则", "feature_id":"yallapay",
            "content":"测试属性 benefit_eligible=true。", **extra}


def test_check_receives_feature_identity_of_isolated_source_without_changing_body():
    # Would fail if evidence_items or the Check renderer drops feature_id.
    source=block(content="规则\r\n## 另一标题\n")
    evidence=evidence_items([source])
    user=build_check_messages("问",None,"问","","固定答案",evidence)[1]['content']
    assert 'feature_id="yallapay"' in user.split('待检查答案：',1)[0]
    assert user.split('【E1 正文开始】\n',1)[1].split('\n【E1 正文结束】',1)[0]=="规则\r\n## 另一标题\n"
    assert source['content']=="规则\r\n## 另一标题\n"


def test_trusted_version_and_selection_scope_are_outside_business_evidence():
    user=build_check_messages("问",None,"问","","固定答案",evidence_items([block()]))[1]['content']
    context=user.split('本轮知识原文：',1)[0]
    assert '本轮运行事实（仅来源归属与系统范围，不是业务规则）：' in context
    assert '本知识库只收录各功能当前版本的 brief（current.md），不含历史版本与生效日期' in context
    assert '本轮证据块数量：1' in context
    assert '本轮已提供的功能来源：["yallapay"]' in context
    assert '仅说明本轮提供的证据，不代表全知识库没有其它规则' in context
    body=user.split('【E1 正文开始】\n',1)[1].split('\n【E1 正文结束】',1)[0]
    assert body=='测试属性 benefit_eligible=true。'


def test_unknown_feature_is_not_inferred_from_path_and_metadata_is_escaped():
    old=block(feature_id=None,path='prd/design/vip/brief/current.md')
    second=block(feature_id='a\n"b"')
    user=build_check_messages("问",None,"问","","答案",evidence_items([old,second]))[1]['content']
    assert 'feature_id="vip"' not in user
    assert 'feature_id=""' in user
    assert 'feature_id='+json.dumps('a\n"b"',ensure_ascii=False) in user


def test_repair_has_same_source_and_system_context_as_check():
    evidence=evidence_items([block()])
    check=build_check_messages("问",None,"问","","固定答案",evidence)[1]['content']
    repair=build_repair_messages("问",None,"问","","固定答案",[],evidence)[1]['content']
    assert 'feature_id="yallapay"' in repair
    assert '本知识库只收录各功能当前版本的 brief（current.md），不含历史版本与生效日期' in repair
    assert check.split('本轮知识原文：',1)[0]==repair.split('本轮知识原文：',1)[0]


def test_empty_selection_does_not_claim_global_absence():
    user=build_check_messages("问",None,"问","","答案",[])[1]['content']
    assert '本轮证据块数量：0' in user
    assert '本轮已提供的功能来源：[]' in user
    assert '本轮知识原文：\n（无）' in user
    assert '仅说明本轮提供的证据，不代表全知识库没有其它规则' in user
