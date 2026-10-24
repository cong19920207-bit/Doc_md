# -*- coding: utf-8 -*-
"""STEP-Q19：Evidence check 与最多一次修正（S01 §11.7）。
同一份本轮 c_gen 用于生成、检查、修正与复查；检查异常不放行；修正次数由后端维护。"""
from __future__ import annotations

import json
import re
from typing import Any

from . import settings
from .prompts import slot_text
from .effective_input import scoped_original
from .models_ext import ModelError
from .util import extract_numbers, sha256_text, strip_citation_markers

CHECK_VER = "check-v2"
CHECK_FIELDS = ("check_status", "issues")
MAX_ISSUES = 12
# G-E02（Q19）：修正需剩余时间覆盖一次修正与一次复查
REPAIR_MIN_REMAINING_SEC = 120

CHECK_FAIL_MESSAGE = "证据检查失败，本轮回答未交付。可重试。"
NOT_RELIABLE_MESSAGE = "该问题未能形成可靠回答：回答内容未通过本轮知识原文的核对{suffix}。可换个问法或打开出处阅读原文。"

_JSON_RE = re.compile(r"\{.*\}", re.S)
_SPACE_RE = re.compile(r"\s+")


class CheckError(Exception):
    """检查或修正执行异常：check_invalid / check_fail / repair_fail / missing_key。不当 pass。"""

    def __init__(self, code: str, detail: str, raw: str = "") -> None:
        super().__init__(detail)
        self.code = code
        self.detail = detail
        self.raw = raw or ""


def evidence_items(c_gen: list[dict]) -> list[dict]:
    """本轮临时证据 ID（E1…）映射到服务端来源身份；不建立长期 ID。"""
    out = []
    for i, b in enumerate(c_gen, 1):
        out.append({
            "evidence_id": f"E{i}",
            "path": b.get("path") or "",
            "chunk_id": b.get("chunk_id") or "",
            "heading": b.get("heading") or "",
            "feature_id": b.get("feature_id") or "",
            "content_hash": b.get("content_hash") or "",
            "content_scope": b.get("content_scope") or "full",
            "content": str(b.get("content") or ""),
        })
    return out


def _norm(text: str) -> str:
    return _SPACE_RE.sub("", text or "")


# 仅识别成对的行内样式；删除线、链接、未闭合标记和正文字符保持。
_MD_INLINE_RE = re.compile(
    r"(?<![\\`])(?P<code>`+)(?P<code_body>[^`\n]+)(?P=code)(?!`)"
    r"|(?<![\\*_])(?P<mark>\*\*\*|___|\*\*|__|\*|_)(?P<mark_body>\S(?:[^\n]*?\S)?)(?P=mark)(?![*_])"
)


def _markdown_projection(text: str, base: int = 0) -> tuple[str, list[int]]:
    """去成对样式但保留字符到原文的映射；代码内部符号不解释为样式。"""
    chars: list[str] = []
    offsets: list[int] = []
    cursor = 0
    for match in _MD_INLINE_RE.finditer(text):
        chars.extend(text[cursor:match.start()])
        offsets.extend(range(base + cursor, base + match.start()))
        marker = match.group('mark')
        body_name = 'mark_body' if marker else 'code_body'
        body = match.group(body_name)
        left = text[match.start() - 1:match.start()] if match.start() else ''
        word = lambda c: bool(c) and (c.isalnum() or c == '_')
        # 标识符下划线和如2*3*4的运算符不作为样式移除。
        intraword = marker and (marker.startswith('_') or len(marker) == 1) and word(left) and word(body[0])
        if intraword:
            chars.extend(match.group())
            offsets.extend(range(base + match.start(), base + match.end()))
        elif marker:
            inner, positions = _markdown_projection(body, base + match.start(body_name))
            chars.extend(inner)
            offsets.extend(positions)
        else:
            chars.extend(body)
            offsets.extend(range(base + match.start(body_name), base + match.end(body_name)))
        cursor = match.end()
    chars.extend(text[cursor:])
    offsets.extend(range(base + cursor, base + len(text)))
    kept = [(char, offset) for char, offset in zip(chars, offsets) if not char.isspace()]
    return ''.join(char for char, _ in kept), [offset for _, offset in kept]


def _locate_answer_span(span: str, draft: str) -> str:
    if not span.strip() or _norm(span) in _norm(draft):
        return span.strip()  # 保持原有直接摘录及空摘录的兼容行为。
    needle, _ = _markdown_projection(span)
    body, offsets = _markdown_projection(draft)
    start = body.find(needle) if needle else -1
    if start < 0 or body.find(needle, start + 1) >= 0:
        raise CheckError('check_invalid', 'answer_span')
    # 只有唯一的格式等价匹配才恢复，返回真实连续原文，不改写业务内容。
    return draft[offsets[start]:offsets[start + len(needle) - 1] + 1]


def number_issue(
    answer: str, c_gen: list[dict], original: str = "", *,
    task_ids: tuple[str, ...] | list[str] = (), evidence_ids: tuple[str, ...] | list[str] = (),
) -> dict | None:
    """G-E02（Q19）：旧数字规则并入检查——回答里的数字不在证据与问句中即为一条问题。"""
    allowed: set[str] = set()
    for b in c_gen:
        allowed |= extract_numbers(b.get("content") or "")
    allowed |= extract_numbers(original or "")
    leaked = sorted(extract_numbers(strip_citation_markers(
        answer or "", c_gen, task_ids=task_ids, evidence_ids=evidence_ids,
    )) - allowed)
    if not leaked:
        return None
    return {
        "answer_span": "",
        "evidence_ids": [],
        "reason": f"回答中的数字 {'、'.join(leaked)} 不在本轮证据中",
        "source": "numbers",
    }


def parse_check(raw: str, evidence_ids: list[str], draft: str) -> dict:
    """S01 §11.7.2：pass ⇔ issues 为空；来源 ID 必须属于本轮；answer_span 不能编造草稿里没有的原句。"""
    text = (raw or "").strip()
    if not text:
        raise CheckError("check_fail", "empty_response")
    try:
        obj: Any = json.loads(text)
    except json.JSONDecodeError:
        m = _JSON_RE.search(text)
        try:
            obj = json.loads(m.group(0)) if m else None
        except json.JSONDecodeError:
            obj = None
        if obj is None:
            raise CheckError("check_invalid", "not_json", text)
    if not isinstance(obj, dict):
        raise CheckError("check_invalid", "not_object", text)
    for key in CHECK_FIELDS:
        if key not in obj:
            raise CheckError("check_invalid", f"missing:{key}", text)
    status = obj["check_status"]
    if status not in ("pass", "fail"):
        raise CheckError("check_invalid", "check_status", text)
    if "conflict" in obj:
        if not isinstance(obj["conflict"], bool):
            raise CheckError("check_invalid", "conflict", text)
        conflict = obj["conflict"]
    elif status == "pass":
        raise CheckError("check_invalid", "missing:conflict", text)
    else:
        # 已有有效问题可进入修正；未报告冲突不能等同于确认无冲突。
        # 下方仍完整校验 issues，绝不把不合法的失败结果作为可用检查。
        conflict = None
    issues_raw = obj["issues"]
    if not isinstance(issues_raw, list) or len(issues_raw) > MAX_ISSUES:
        raise CheckError("check_invalid", "issues", text)
    if (status == "pass") != (not issues_raw):
        raise CheckError("check_invalid", "status_issues_mismatch", text)
    known = set(evidence_ids)
    issues = []
    for it in issues_raw:
        if not isinstance(it, dict):
            raise CheckError("check_invalid", "issue", text)
        span, ids, reason = it.get("answer_span", ""), it.get("evidence_ids", []), it.get("reason")
        if not isinstance(span, str) or not isinstance(reason, str) or not reason.strip():
            raise CheckError("check_invalid", "issue_fields", text)
        if not isinstance(ids, list) or any(not isinstance(x, str) or x not in known for x in ids):
            raise CheckError("check_invalid", "evidence_ids", text)
        try:
            located_span = _locate_answer_span(span, draft)
        except CheckError:
            raise CheckError("check_invalid", "answer_span", text)
        issues.append({"answer_span": located_span[:300], "evidence_ids": ids, "reason": reason.strip()[:300]})
    return {"check_status": status, "issues": issues, "conflict": conflict}


def _evidence_text(evidence: list[dict], *, with_block_metadata: bool = False) -> str:
    parts = []
    for e in evidence:
        scope = " 正文范围：片段（非全文）" if e["content_scope"] == "excerpt" else ""
        identity = f"[{e['evidence_id']}] path={e['path']} chunk_id={e['chunk_id']}{scope}"
        if with_block_metadata:
            heading = json.dumps(e.get("heading") or "", ensure_ascii=False)
            feature = json.dumps(e.get("feature_id") or "", ensure_ascii=False)
            parts.append(f"{identity} heading={heading} feature_id={feature}\n【{e['evidence_id']} 正文开始】\n"
                         f"{e['content']}\n【{e['evidence_id']} 正文结束】")
        else:
            parts.append(f"{identity}\n{e['content']}")
    return "\n\n".join(parts) or "（无）"


def _context_text(original: str, brief: str | None, query: str, constraint: str) -> str:
    return "\n".join([
        f"当前原句：{original}",
        brief or "本轮任务：按原句作答",
        f"独立问句：{query}",
        f"回答约束：{constraint or '（无）'}",
    ])


def _runtime_context(
    evidence: list[dict], named_feature_ids: list[str] | None = None,
    missing_named_feature_ids: list[str] | None = None,
) -> str:
    """Same source identity/system scope supplied to Generate; no business rules."""
    features = sorted({str(e["feature_id"]) for e in evidence if e.get("feature_id")})
    return "\n".join([
        "本轮运行事实（仅来源归属与系统范围，不是业务规则）：",
        settings.KNOWLEDGE_VERSION_NOTE,
        f"本轮证据块数量：{len(evidence)}",
        "本轮已提供的功能来源：" + json.dumps(features, ensure_ascii=False),
        "本轮点名功能：" + json.dumps(named_feature_ids or [], ensure_ascii=False),
        "本轮无对应证据的点名功能：" + json.dumps(missing_named_feature_ids or [], ensure_ascii=False),
        "以上数量和功能来源仅说明本轮提供的证据，不代表全知识库没有其它规则；业务结论仍只依据E正文。",
    ])


def build_check_messages(
    original: str, brief: str | None, query: str, constraint: str, draft: str, evidence: list[dict],
    *, named_feature_ids: list[str] | None = None, missing_named_feature_ids: list[str] | None = None,
) -> list[dict]:
    user = (
        f"{_context_text(original, brief, query, constraint)}\n\n"
        f"{_runtime_context(evidence, named_feature_ids, missing_named_feature_ids)}\n\n"
        f"本轮知识原文：\n{_evidence_text(evidence, with_block_metadata=True)}\n\n"
        f"待检查答案：\n{draft}\n\n只输出 JSON。"
    )
    return [{"role": "system", "content": settings.CHECK_PROMPT}, {"role": "user", "content": user}]


def build_repair_messages(
    original: str, brief: str | None, query: str, constraint: str, draft: str, issues: list[dict],
    evidence: list[dict],
    *, named_feature_ids: list[str] | None = None, missing_named_feature_ids: list[str] | None = None,
) -> list[dict]:
    lines = []
    for it in issues:
        span = f"「{it['answer_span']}」" if it.get("answer_span") else "（遗漏或整体问题）"
        ids = "、".join(it.get("evidence_ids") or []) or "无对应来源"
        lines.append(f"- {span}：{it['reason']}（{ids}）")
    user = (
        f"{_context_text(original, brief, query, constraint)}\n\n"
        f"{_runtime_context(evidence, named_feature_ids, missing_named_feature_ids)}\n\n"
        f"本轮知识原文：\n{_evidence_text(evidence, with_block_metadata=True)}\n\n"
        f"原答案草稿：\n{draft}\n\n待按全部原文核实的检查反馈（不是业务证据）：\n" + "\n".join(lines) + "\n\n只输出修正后的答案正文。"
    )
    return [{"role": "system", "content": settings.REPAIR_PROMPT}, {"role": "user", "content": user}]


class EvidenceChecker:
    def __init__(self, models: Any) -> None:
        self.models = models

    async def _call(self, messages: list[dict], cfg: dict, fail_code: str) -> str:
        try:
            return await self.models.rewrite(messages, temperature=0.0)
        except ModelError as exc:
            if exc.code == "missing_key":
                raise CheckError("missing_key", exc.message) from exc
            raise CheckError(fail_code, exc.message) from exc
        except Exception as exc:  # noqa: BLE001
            raise CheckError(fail_code, str(exc)) from exc

    async def check(
        self, original: str, brief: str | None, query: str, constraint: str, draft: str, evidence: list[dict],
        cfg: dict,
    ) -> dict:
        original = scoped_original(original, cfg)
        messages = build_check_messages(
            original, brief, query, constraint, draft, evidence,
            named_feature_ids=cfg.get('_named_feature_ids'),
            missing_named_feature_ids=cfg.get('_missing_named_feature_ids'),
        )
        if cfg.get("_effective_input") and "_original_question" in cfg:
            head, body = messages[1]["content"].split("\n", 1)
            messages[1]["content"] = head + "\n原始用户输入（仅来源事实，不能扩充当前执行任务）：" + json.dumps(cfg["_original_question"], ensure_ascii=False) + "\n" + body
        messages[0]['content'] = slot_text('check', cfg)
        raw = await self._call(messages, cfg, "check_fail")
        return parse_check(raw, [e["evidence_id"] for e in evidence], draft)

    async def repair(
        self, original: str, brief: str | None, query: str, constraint: str, draft: str, issues: list[dict],
        evidence: list[dict], cfg: dict,
    ) -> str:
        original = scoped_original(original, cfg)
        messages = build_repair_messages(
            original, brief, query, constraint, draft, issues, evidence,
            named_feature_ids=cfg.get('_named_feature_ids'),
            missing_named_feature_ids=cfg.get('_missing_named_feature_ids'),
        )
        if cfg.get("_effective_input") and "_original_question" in cfg:
            head, body = messages[1]["content"].split("\n", 1)
            messages[1]["content"] = head + "\n原始用户输入（仅来源事实，不能扩充当前执行任务）：" + json.dumps(cfg["_original_question"], ensure_ascii=False) + "\n" + body
        messages[0]['content'] = slot_text('repair', cfg)
        text = (await self._call(messages, cfg, "repair_fail") or "").strip()
        if not text:
            raise CheckError("repair_fail", "empty_response")
        return text


def draft_hash(text: str) -> str:
    """草稿关联：检查结论只对这份正文有效（AT-36）。"""
    return sha256_text(text or "")
