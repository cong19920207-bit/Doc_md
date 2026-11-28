# -*- coding: utf-8 -*-
"""STEP-Q13：最小任务准备、逐任务检查、部分交付、混合越界与跨轮承接。
只整理本轮要做什么；不检索、不改写知识 Query、不回答业务。结构见 G-E01（任务/缺口部分）。"""
from __future__ import annotations

import json
import re
from typing import Any, Callable

from . import settings
from .prompts import slot_text
from .models_ext import ModelError
from .router import format_l1

TASK_PREP_VER = "task-prep-v2"
TASK_MODES = ("查询", "解释", "对照", "整理", "核验", "回看", "重述")
# S01 §8.2 八类检查结果；后两类由执行阶段写入，任务准备只能给前六类
TASK_CHECKS = (
    "ready", "needs_history", "needs_user_input", "ambiguous",
    "blocked_by_dependency", "out_of_scope", "knowledge_insufficient", "error",
)
PREP_CHECKS = TASK_CHECKS[:6]
GAP_TYPES = ("history_object", "user_condition", "candidate_choice")
GAP_STATUS = ("open", "resolved", "unresolvable")
PREP_FIELDS = ("tasks", "excluded", "information_gaps", "response_constraint",
               "schema_version", "history_requirements", "answer_groups")
HISTORY_PURPOSES = ("continuation", "deduplicate", "verification", "reference", "comparison")
TARGET_KINDS = ("none", "current_input", "history_answer", "history_clarification")
MAX_TASKS = 6
MAX_TEXT = 500
# 只承接这两类结果的上一轮（G-E01 ⑤）
CARRY_RESULTS = ("clarify", "partial")

TASK_PREP_FAIL_MESSAGE = "任务整理失败，本轮未检索、未生成。可重试。"
# G-E01 ④：Memory 查找在 M6 接入，此前如实说明
HISTORY_UNSUPPORTED = "需要更早的对话内容，当前暂不支持查找"
OUT_OF_SCOPE_REASON = "超出当前支持范围，未执行"

_JSON_RE = re.compile(r"\{.*\}", re.S)
_TASK_ID_RE = re.compile(r"^T\d{1,3}$")
_GAP_ID_RE = re.compile(r"^G\d{1,3}$")
_HISTORY_ID_RE = re.compile(r"^H\d{1,3}$")
_GROUP_ID_RE = re.compile(r"^A\d{1,3}$")


class TaskPrepError(Exception):
    """任务准备执行异常：task_prep_invalid / task_prep_fail / missing_key。不降级为单任务。"""

    def __init__(self, code: str, detail: str, raw: str = "", message: str = "") -> None:
        super().__init__(detail)
        self.code = code
        self.detail = detail
        self.raw = raw or ""
        self.message = message or TASK_PREP_FAIL_MESSAGE


def _invalid(detail: str, raw: str) -> TaskPrepError:
    return TaskPrepError("task_prep_invalid", detail, raw)


def _text(value: Any, field: str, raw: str, allow_empty: bool = False) -> str:
    if not isinstance(value, str):
        raise _invalid(field, raw)
    value = value.strip()
    if not value and not allow_empty:
        raise _invalid(field, raw)
    return value[:MAX_TEXT]


def _str_list(value: Any, field: str, raw: str) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(x, str) for x in value):
        raise _invalid(field, raw)
    return [x.strip()[:MAX_TEXT] for x in value if x.strip()]


def _ids(value: Any, pattern: re.Pattern, field: str, raw: str) -> list[str]:
    if not isinstance(value, list) or any(not isinstance(x, str) or not pattern.fullmatch(x.strip()) for x in value):
        raise _invalid(field, raw)
    ids = [x.strip() for x in value]
    if len(set(ids)) != len(ids):
        raise _invalid(field, raw)
    return ids


def _required(obj: dict, fields: tuple[str, ...], field: str, raw: str) -> None:
    for key in fields:
        if key not in obj:
            raise _invalid(f"missing:{field}.{key}", raw)


def _target(value: Any, raw: str) -> dict:
    if not isinstance(value, dict):
        raise _invalid("target", raw)
    _required(value, ("kind", "text", "history_requirement_id"), "target", raw)
    kind = value["kind"]
    if kind not in TARGET_KINDS:
        raise _invalid("target_kind", raw)
    text = _text(value["text"], "target_text", raw, allow_empty=kind != "current_input")
    hid = value["history_requirement_id"]
    if kind in ("none", "current_input"):
        if hid is not None:
            raise _invalid("target_history", raw)
    elif not isinstance(hid, str) or not _HISTORY_ID_RE.fullmatch(hid):
        raise _invalid("target_history", raw)
    return {"kind": kind, "text": text, "history_requirement_id": hid}


def _source_version(source,raw):
    fields={}
    if "text_source" in source:
        if source.get("kind")!="current_input" or source["text_source"] not in ("raw","revision"):
            raise _invalid("invalid_quote_version",raw)
        fields["text_source"]=source["text_source"]
    if "input_revision_id" in source:
        fields["input_revision_id"]=_text(source["input_revision_id"],"invalid_quote_version",raw)
    return fields


def _history_requirements(value: Any, task_ids: set[str], raw: str) -> list[dict]:
    if not isinstance(value, list):
        raise _invalid("history_requirements", raw)
    result = []
    for row in value:
        if not isinstance(row, dict):
            raise _invalid("history_requirement", raw)
        _required(row, ("requirement_id", "task_ids", "purpose", "required", "required_scope", "source", "target"), "history", raw)
        hid = row["requirement_id"]
        if (not isinstance(hid, str) or not _HISTORY_ID_RE.fullmatch(hid)
                or any(h["requirement_id"] == hid for h in result)):
            raise _invalid("history_requirement_id", raw)
        linked = _ids(row["task_ids"], _TASK_ID_RE, "history_task_ids", raw)
        if not linked or any(t not in task_ids for t in linked):
            raise _invalid("history_task_ids", raw)
        if row["purpose"] not in HISTORY_PURPOSES or not isinstance(row["required"], bool):
            raise _invalid("history_purpose", raw)
        if row["purpose"] != "reference" and not row["required"]:
            raise _invalid("history_required", raw)
        if row["required_scope"] not in ("full", "fragment"):
            raise _invalid("history_required_scope", raw)
        source = row["source"]
        if not isinstance(source, dict) or source.get("kind") not in ("current_input", "carry"):
            raise _invalid("history_source", raw)
        quote = _text(source.get("quote"), "history_source_quote", raw)
        target = row["target"]
        if not isinstance(target, dict) or target.get("kind") not in ("answer", "clarification"):
            raise _invalid("history_target", raw)
        _required(target, ("clue", "message_id", "exec_id", "round_id", "version_no"), "history_target", raw)
        normalized = {"kind": target["kind"], "clue": _text(target["clue"], "history_clue", raw, allow_empty=True)}
        for key in ("message_id", "exec_id", "round_id"):
            normalized[key] = None if target[key] is None else _text(target[key], f"history_{key}", raw)
        version = target["version_no"]
        if version is not None and (isinstance(version, bool) or not isinstance(version, int) or version < 1):
            raise _invalid("history_version", raw)
        normalized["version_no"] = version
        if not normalized["clue"] and not any(normalized[k] for k in ("message_id", "exec_id", "round_id")):
            raise _invalid("history_target_empty", raw)
        result.append({"requirement_id": hid, "task_ids": linked, "purpose": row["purpose"],
                       "required": row["required"], "required_scope": row["required_scope"], "source": {"kind": source["kind"], "quote": quote, **_source_version(source,raw)},
                       "target": normalized})
    return result


def _has_cycle(deps: dict[str, list[str]]) -> bool:
    state: dict[str, int] = {}

    def visit(node: str) -> bool:
        if state.get(node) == 1:
            return True
        if state.get(node) == 2:
            return False
        state[node] = 1
        if any(visit(d) for d in deps.get(node, [])):
            return True
        state[node] = 2
        return False

    return any(visit(n) for n in deps)


def _answer_groups(value: Any, task_ids: set[str], raw: str) -> list[dict]:
    if not isinstance(value, list):
        raise _invalid("answer_groups", raw)
    result = []
    for row in value:
        if not isinstance(row, dict):
            raise _invalid("answer_group", raw)
        gid = row.get("group_id")
        if not isinstance(gid, str) or not _GROUP_ID_RE.fullmatch(gid) or any(g["group_id"] == gid for g in result):
            raise _invalid("answer_group_id", raw)
        linked = _ids(row.get("task_ids"), _TASK_ID_RE, "answer_group_tasks", raw)
        source = row.get("source")
        if len(linked) < 2 or any(t not in task_ids for t in linked) or row.get("policy") != "all_ready":
            raise _invalid("answer_group_tasks", raw)
        if not isinstance(source, dict) or source.get("kind") not in ("current_input", "carry"):
            raise _invalid("answer_group_source", raw)
        result.append({"group_id": gid, "task_ids": linked, "policy": "all_ready",
                       "source": {"kind": source["kind"], "quote": _text(source.get("quote"), "answer_group_quote", raw), **_source_version(source,raw)}})
    return result


def parse_task_prep(raw: str) -> dict:
    """CHK-02 v2：必需声明和关联显式校验；不靠 mode/表达词推测历史或缺省为无依赖。
    来源/目标的声明合法性不是实际历史身份、业务规则或全部语义正确性的证明。"""
    text = (raw or "").strip()
    if not text:
        raise TaskPrepError("task_prep_fail", "empty_response", raw or "")
    try:
        obj: Any = json.loads(text)
    except json.JSONDecodeError:
        m = _JSON_RE.search(text)
        try:
            obj = json.loads(m.group(0)) if m else None
        except json.JSONDecodeError:
            obj = None
        if obj is None:
            raise _invalid("not_json", text)
    if not isinstance(obj, dict):
        raise _invalid("not_object", text)
    for key in PREP_FIELDS:
        if key not in obj:
            raise _invalid(f"missing:{key}", text)
    if obj["schema_version"] != TASK_PREP_VER:
        raise _invalid("schema_version", text)
    raw_tasks, raw_excluded, raw_gaps = obj["tasks"], obj["excluded"], obj["information_gaps"]
    if not isinstance(raw_tasks, list) or not isinstance(raw_excluded, list) or not isinstance(raw_gaps, list):
        raise _invalid("lists", text)
    if len(raw_tasks) > MAX_TASKS:
        raise _invalid("too_many_tasks", text)
    if not raw_tasks and not raw_excluded:
        raise _invalid("no_task", text)

    tasks: list[dict] = []
    for t in raw_tasks:
        if not isinstance(t, dict):
            raise _invalid("task", text)
        _required(t, ("scope", "constraints", "depends_on", "gap_ids", "history_requirement_ids", "target"), "task", text)
        tid = t.get("task_id")
        if not isinstance(tid, str) or not _TASK_ID_RE.fullmatch(tid) or any(x["task_id"] == tid for x in tasks):
            raise _invalid("task_id", text)
        mode = t.get("mode")
        if mode not in TASK_MODES:
            raise _invalid("mode", text)
        check = t.get("check")
        if check not in PREP_CHECKS:
            raise _invalid("check", text)
        target = _target(t["target"], text)
        if mode == "核验" and target["kind"] == "none":
            raise _invalid("verification_target", text)
        tasks.append({
            "task_id": tid,
            "goal": _text(t.get("goal"), "goal", text),
            "mode": mode,
            "scope": _text(t["scope"], "scope", text, allow_empty=True),
            "constraints": _str_list(t["constraints"], "constraints", text),
            "depends_on": _ids(t["depends_on"], _TASK_ID_RE, "depends_on", text),
            "check": check,
            "gap_ids": _ids(t["gap_ids"], _GAP_ID_RE, "gap_ids", text),
            "history_requirement_ids": _ids(t["history_requirement_ids"], _HISTORY_ID_RE, "history_requirement_ids", text),
            "target": target,
        })

    gaps: list[dict] = []
    task_ids = {t["task_id"] for t in tasks}
    history = _history_requirements(obj["history_requirements"], task_ids, text)
    history_by_id = {h["requirement_id"]: h for h in history}
    for g in raw_gaps:
        if not isinstance(g, dict):
            raise _invalid("gap", text)
        gid = g.get("gap_id")
        if not isinstance(gid, str) or not _GAP_ID_RE.fullmatch(gid) or any(x["gap_id"] == gid for x in gaps):
            raise _invalid("gap_id", text)
        if g.get("type") not in GAP_TYPES:
            raise _invalid("gap_type", text)
        if g.get("status") not in GAP_STATUS:
            raise _invalid("gap_status", text)
        if not isinstance(g.get("required"), bool):
            raise _invalid("gap_required", text)
        _required(g, ("task_ids", "candidates", "clue"), "gap", text)
        linked = _ids(g["task_ids"], _TASK_ID_RE, "gap_task_ids", text)
        if any(x not in task_ids for x in linked):
            raise _invalid("gap_task_ids", text)
        gaps.append({
            "gap_id": gid,
            "task_ids": linked,
            "type": g["type"],
            "required": g["required"],
            "status": g["status"],
            "candidates": _str_list(g.get("candidates", []), "candidates", text),
            "clue": _text(g.get("clue", ""), "clue", text, allow_empty=True),
        })

    gap_ids = {g["gap_id"] for g in gaps}
    for t in tasks:
        if any(d not in task_ids or d == t["task_id"] for d in t["depends_on"]):
            raise _invalid("depends_on", text)
        if any(x not in gap_ids for x in t["gap_ids"]):
            raise _invalid("gap_ids", text)
        refs = t["history_requirement_ids"]
        if any(h not in history_by_id or t["task_id"] not in history_by_id[h]["task_ids"] for h in refs):
            raise _invalid("history_requirement_ids", text)
        target = t["target"]
        if target["kind"].startswith("history_"):
            hid = target["history_requirement_id"]
            if (hid not in refs or not history_by_id[hid]["required"]
                    or history_by_id[hid]["target"]["kind"] != target["kind"][8:]):
                raise _invalid("target_history", text)
    by_id = {t["task_id"]: t for t in tasks}
    if any(h["requirement_id"] not in by_id[tid]["history_requirement_ids"] for h in history for tid in h["task_ids"]):
        raise _invalid("history_association", text)
    if _has_cycle({t["task_id"]: t["depends_on"] for t in tasks}):
        raise _invalid("depends_cycle", text)

    excluded: list[dict] = []
    for e in raw_excluded:
        if not isinstance(e, dict):
            raise _invalid("excluded", text)
        excluded.append({
            "text": _text(e.get("text"), "excluded_text", text),
            "reason": _text(e.get("reason"), "excluded_reason", text),
        })

    return {
        "schema_version": TASK_PREP_VER,
        "tasks": tasks,
        "excluded": excluded,
        "information_gaps": gaps,
        "response_constraint": _text(obj["response_constraint"], "response_constraint", text, allow_empty=True),
        "history_requirements": history,
        "answer_groups": _answer_groups(obj["answer_groups"], task_ids, text),
        # 多余字段不使用，只记字段名
        "extra_keys": sorted(str(k) for k in obj if k not in PREP_FIELDS),
    }


def _gap_note(task: dict, gaps: dict[str, dict]) -> str:
    clues = [gaps[g]["clue"] for g in task["gap_ids"] if gaps.get(g) and gaps[g]["clue"]]
    return "；".join(clues)


def _candidates(task: dict, gaps: dict[str, dict]) -> list[str]:
    out: list[str] = []
    for g in task["gap_ids"]:
        for c in (gaps.get(g) or {}).get("candidates") or []:
            if c not in out:
                out.append(c)
    return out


def task_reason(task: dict, by_id: dict[str, dict], gaps: dict[str, dict]) -> str | None:
    """未完成/不执行原因，面向用户如实说明；可执行任务返回 None。"""
    check = task["check"]
    if check == "ready":
        return None
    if check == "needs_history":
        # STEP-Q16：追溯工作流给出的真实原因优先；未进入追溯（如预算未配置）时保持原说明
        return task.get("recall_reason") or HISTORY_UNSUPPORTED
    if check == "needs_user_input":
        note = _gap_note(task, gaps)
        return f"需要你补充：{note}" if note else "需要你补充必要条件"
    if check == "ambiguous":
        cands = _candidates(task, gaps)
        return f"有多个可能的对象（{'、'.join(cands)}），需要你确认" if cands else "指向不明确，需要你确认"
    if check == "blocked_by_dependency":
        if task.get("query_blocked_reason"):
            return task["query_blocked_reason"]
        if task.get("blocking_group_ids"):
            return "整体回答组尚有未就绪项，需要全部对象明确后一起回答"
        waiting = [by_id[d]["goal"] for d in task["depends_on"] if by_id[d]["check"] != "ready"]
        return f"依赖的「{'」「'.join(waiting)}」尚未完成" if waiting else "依赖的任务尚未完成"
    if check == "out_of_scope":
        return OUT_OF_SCOPE_REASON
    return "未完成"


def settle(prep: dict) -> dict:
    """CHK-03：每次从对象状态重算就绪闭包，保留独立交付和显式整体组。"""
    tasks = [dict(t, gap_ids=list(t["gap_ids"])) for t in prep["tasks"]]
    by_id = {t["task_id"]: t for t in tasks}
    gaps = {g["gap_id"]: dict(g, task_ids=list(g["task_ids"])) for g in prep["information_gaps"]}
    if len(by_id) != len(tasks) or len(gaps) != len(prep["information_gaps"]):
        raise _invalid("duplicate_association", "")
    for t in tasks:
        if any(d not in by_id or d == t["task_id"] for d in t["depends_on"]):
            raise _invalid("depends_on", "")
        if any(g not in gaps for g in t["gap_ids"]):
            raise _invalid("gap_ids", "")
        for gid in t["gap_ids"]:
            if t["task_id"] not in gaps[gid]["task_ids"]:
                gaps[gid]["task_ids"].append(t["task_id"])
    if _has_cycle({t["task_id"]: t["depends_on"] for t in tasks}):
        raise _invalid("depends_cycle", "")
    for g in gaps.values():
        if any(tid not in by_id for tid in g["task_ids"]):
            raise _invalid("gap_task_ids", "")
        for tid in g["task_ids"]:
            if g["gap_id"] not in by_id[tid]["gap_ids"]:
                by_id[tid]["gap_ids"].append(g["gap_id"])
    groups = _answer_groups(prep.get("answer_groups", []), set(by_id), "")
    delivered = set(prep.get("delivered_task_ids") or [])
    if not delivered <= set(by_id):
        raise _invalid("delivered_task_ids", "")
    gap_check = {"history_object": "needs_history", "user_condition": "needs_user_input", "candidate_choice": "ambiguous"}
    for t in tasks:
        t["blocking_group_ids"] = []
        required = [gaps[gid] for gid in t["gap_ids"] if gaps[gid]["required"]]
        open_gaps = [g for g in required if g["status"] != "resolved"]
        if t["check"] not in ("out_of_scope", "knowledge_insufficient", "error"):
            if open_gaps:
                t["check"] = next((c for c in ("ambiguous", "needs_user_input", "needs_history")
                                   if any(gap_check[g["type"]] == c for g in open_gaps)))
            elif t["check"] == "blocked_by_dependency" or (required and t["check"] in ("needs_history", "needs_user_input", "ambiguous")):
                t["check"] = "ready"
        if t.get("query_blocked_reason") and t["check"] == "ready":
            t["check"] = "blocked_by_dependency"
    ready_ids = {t["task_id"] for t in tasks if t["check"] == "ready"}
    changed = True
    while changed:
        remove = {tid for tid in ready_ids if any(d not in ready_ids for d in by_id[tid]["depends_on"])}
        for group in groups:
            if not set(group["task_ids"]) <= ready_ids:
                remove.update(set(group["task_ids"]) & ready_ids)
        changed = bool(remove)
        ready_ids -= remove
    for t in tasks:
        if t["check"] == "ready" and t["task_id"] not in ready_ids:
            t["check"] = "blocked_by_dependency"
        t["blocking_group_ids"] = [g["group_id"] for g in groups if t["task_id"] in g["task_ids"]
                                   and not set(g["task_ids"]) <= ready_ids]
        t["will_execute"] = t["task_id"] in ready_ids and t["task_id"] not in delivered
        t["reason"] = task_reason(t, by_id, gaps)
    ready = [t for t in tasks if t["will_execute"]]
    unfinished = [t for t in tasks if t["check"] != "ready"]
    if ready:
        outcome = "run"
    elif any(t["check"] in ("needs_user_input", "ambiguous") for t in tasks):
        outcome = "clarify"
    elif any(t["check"] != "out_of_scope" for t in tasks):
        outcome = "unfinished"
    else:
        outcome = "refused"
    return {
        **prep,
        "tasks": tasks,
        "information_gaps": list(gaps.values()),
        "answer_groups": groups,
        "execute_task_ids": [t["task_id"] for t in ready],
        "outcome": outcome,
        "partial": bool(ready and (unfinished or prep["excluded"])),
    }


def task_brief(settled: dict) -> str:
    """交给现有 Rewrite / Generate 的任务说明（Q17、Q18 接手后改为正式交接）。"""
    lines = ["本轮任务（来自任务准备；只执行标「执行」的项）："]
    for t in settled["tasks"]:
        head = f"{t['task_id']} {t['mode']}：{t['goal']}"
        if t["check"] == "ready" and not t.get("will_execute", True):
            lines.append(f"- [已交付，不重做] {head}")
        elif t["check"] == "ready":
            extra = []
            if t["scope"]:
                extra.append(f"范围：{t['scope']}")
            if t["constraints"]:
                extra.append(f"约束：{'；'.join(t['constraints'])}")
            lines.append(f"- [执行] {head}" + (f"（{'；'.join(extra)}）" if extra else ""))
        else:
            lines.append(f"- [未完成] {head}：{t['reason']}")
    for e in settled["excluded"]:
        lines.append(f"- [不执行] {e['text']}：{OUT_OF_SCOPE_REASON}")
    if settled["response_constraint"]:
        lines.append(f"回答约束：{settled['response_constraint']}")
    if settled["partial"]:
        lines.append(
            "要求：只回答「执行」项；在回答末尾逐项如实说明「未完成」「不执行」项及原因，"
            "不得写成已完成，也不得把未知的一方写成没有规则。"
        )
    return "\n".join(lines)


def reopen_task_gaps(prep: dict, task_ids: list[str]) -> dict:
    """只接受已经由原职责确认的更正任务身份，不推测目标变化。"""
    from copy import deepcopy
    result = deepcopy(prep)
    known = {t["task_id"] for t in result["tasks"]}
    if not set(task_ids) <= known:
        raise _invalid("changed_task_ids", "")
    for gap in result["information_gaps"]:
        if set(task_ids) & set(gap["task_ids"]):
            gap["status"] = "open"
    result["delivered_task_ids"] = [tid for tid in result.get("delivered_task_ids", []) if tid not in task_ids]
    return settle(result)


def pending_text(settled: dict) -> str:
    """交给 Clarification Generator 的「尚未解决的信息点」与候选。"""
    gaps = {g["gap_id"]: g for g in settled["information_gaps"]}
    lines = []
    for t in settled["tasks"]:
        if t["check"] not in ("needs_user_input", "ambiguous"):
            continue
        line = f"- {t['goal']}"
        note = _gap_note(t, gaps)
        if note:
            line += f"：{note}"
        cands = _candidates(t, gaps)
        if cands:
            line += f"；候选：{'、'.join(cands)}"
        lines.append(line)
    return "\n".join(lines)


def unfinished_text(settled: dict) -> str:
    """没有可执行任务、也不需要用户补充时的如实说明（不调用模型）。"""
    lines = ["本轮未能完成："]
    for t in settled["tasks"]:
        lines.append(f"- {t['goal']}：{t['reason']}")
    for e in settled["excluded"]:
        lines.append(f"- {e['text']}：{OUT_OF_SCOPE_REASON}")
    return "\n".join(lines)


def prep_record(settled: dict | None, carry: dict | None, error: TaskPrepError | None = None) -> dict:
    """写入 Runtime task_prep 列；只写一次。"""
    base = {
        "ver": TASK_PREP_VER,
        "carry": None if not carry else {
            "from_exec_id": carry["from_exec_id"],
            "from_logical_round_id": carry["from_logical_round_id"],
        },
    }
    if settled is None:
        err = error or TaskPrepError("task_prep_fail", "unknown")
        base.update({"valid": False, "error": err.code, "detail": err.detail})
        if err.code == "task_prep_invalid" and err.raw:
            base["raw"] = err.raw[:500]
        return base
    base.update({
        "valid": True,
        "error": None,
        "tasks": settled["tasks"],
        "excluded": settled["excluded"],
        "information_gaps": settled["information_gaps"],
        "response_constraint": settled["response_constraint"],
        "outcome": settled["outcome"],
        "partial": settled["partial"],
        "extra_keys": settled.get("extra_keys") or [],
    })
    return base


# ---------- 跨轮承接（S01 §18.8；G-E01 ⑤） ----------

def find_carry(rows: list[dict], before_seq: int, get_round: Callable[[str], dict | None],
               selected_message_id: str | None = None) -> dict | None:
    """rows 须已过清空边界（effective_messages）。只看 before_seq 之前最近一个逻辑回合的当前版本执行，
    且其结果为澄清或部分完成；否则无承接。不受 L1 窗口限制。"""
    users = [r for r in rows if r.get("role") == "user" and int(r.get("seq") or 0) < int(before_seq)]
    if not users:
        return None
    last = users[-1]
    current = [
        r for r in rows
        if r.get("role") == "assistant" and r.get("round_id") == last.get("round_id")
        and (r.get("id") == selected_message_id if selected_message_id else r.get("is_current"))
        and int(r.get("seq") or 0) < int(before_seq) and r.get("completeness") == "complete"
    ]
    if not current:
        return None
    reply = current[-1]
    run = get_round(str(reply.get("exec_id") or "")) or {}
    if run.get("biz_result") not in CARRY_RESULTS:
        return None
    prep = run.get("task_prep") if isinstance(run.get("task_prep"), dict) else None
    tasks = (prep or {}).get("tasks") if (prep or {}).get("valid") else None
    gaps = {g["gap_id"]: g for g in ((prep or {}).get("information_gaps") or [])}
    return {
        "from_exec_id": str(reply.get("exec_id") or ""),
        "from_message_id": reply.get("id"),
        "version_no": reply.get("version_no"),
        "from_logical_round_id": last.get("round_id"),
        "biz_result": run.get("biz_result"),
        "original": str(last.get("content") or ""),
        "reply": str(reply.get("content") or "")[:1000],
        "version_options": [{"message_id": r["id"], "exec_id": r.get("exec_id"), "version_no": r.get("version_no"),
                             "reply": str(r.get("content") or "")[:500]}
                            for r in rows if r.get("role") == "assistant" and r.get("round_id") == last.get("round_id")
                            and int(r.get("seq") or 0) < int(before_seq) and r.get("completeness") == "complete"
                            and (get_round(str(r.get("exec_id") or "")) or {}).get("biz_result") in CARRY_RESULTS][-3:],
        "unfinished": [
            {
                "goal": t["goal"],
                "reason": t.get("reason") or "",
                "candidates": _candidates(t, gaps),
            }
            for t in (tasks or []) if t.get("check") not in ("ready", "out_of_scope")
        ],
        "delivered": [t["goal"] for t in (tasks or []) if t.get("check") == "ready"],
        "excluded": [e["text"] for e in ((prep or {}).get("excluded") or [])]
        + [t["goal"] for t in (tasks or []) if t.get("check") == "out_of_scope"],
    }


def carry_text(carry: dict) -> str:
    label = "澄清" if carry["biz_result"] == "clarify" else "部分完成"
    lines = [
        f"上一轮结果：{label}",
        f"原任务原句：{carry['original']}",
        f"上一轮回复：{carry['reply']}",
        f"承接消息身份：message_id={carry.get('from_message_id')}，exec_id={carry['from_exec_id']}，版本={carry.get('version_no')}",
    ]
    if carry["unfinished"]:
        lines.append("未完成项：")
        for u in carry["unfinished"]:
            line = f"- {u['goal']}"
            if u["reason"]:
                line += f"（{u['reason']}）"
            if u["candidates"]:
                line += f"；候选：{'、'.join(u['candidates'])}"
            lines.append(line)
    if carry["delivered"]:
        lines.append("已交付项（不要重做）：" + "；".join(carry["delivered"]))
    if carry["excluded"]:
        lines.append("已标越界（不自动执行）：" + "；".join(carry["excluded"]))
    for option in carry.get("version_options") or []:
        lines.append(f"可明确选定的历史版本（不替代当前承接）：message_id={option['message_id']}，"
                     f"exec_id={option['exec_id']}，版本={option['version_no']}；{option['reply']}")
    return "\n".join(lines)


def build_prep_messages(
    original: str, l1_turns: list[dict], route: str, requires_history: bool, carry: str | None = None,
) -> list[dict]:
    parts = [
        format_l1(l1_turns),
        "L1实际消息身份：\n" + "\n".join(f"回合{n}: round_id={t.get('round_id')}，"
            f"assistant_msg_id={t.get('assistant_msg_id')}，exec_id={t.get('exec_id')}，"
            f"version_no={json.dumps(t.get('version_no'))}，is_current={json.dumps(t.get('is_current'))}"
            for n, t in enumerate(l1_turns, 1)),
        f"Router：route={route}，requires_history={'true' if requires_history else 'false'}",
        f"承接线索：\n{carry}" if carry else "承接线索：（无）",
        f"当前原句：{original}",
        "只输出 JSON。",
    ]
    return [
        {"role": "system", "content": settings.TASK_PREP_PROMPT},
        {"role": "user", "content": "\n\n".join(parts)},
    ]


class TaskPreparer:
    def __init__(self, models: Any) -> None:
        self.models = models

    async def prepare(
        self, original: str, l1_turns: list[dict], route: str, requires_history: bool, cfg: dict,
        carry: str | None = None,
    ) -> dict:
        messages = build_prep_messages(original, l1_turns, route, requires_history, carry)
        binding=cfg.get('_input_source')
        if binding:
            messages[-1]['content'] += ('\n当前问句来自生效修订 '+binding['input_revision_id']
                                        +'。引用本次定稿时来源为 current_input，text_source 为 revision。')
        messages[0]['content'] = slot_text('task_prep', cfg)
        try:
            raw = await self.models.rewrite(messages, temperature=float(cfg.get("temperature") or 0))
        except ModelError as exc:
            if exc.code == "missing_key":
                raise TaskPrepError("missing_key", exc.message, message=exc.message) from exc
            raise TaskPrepError("task_prep_fail", exc.message) from exc
        except Exception as exc:  # noqa: BLE001
            raise TaskPrepError("task_prep_fail", str(exc)) from exc
        prep = parse_task_prep(raw)
        for requirement in prep["history_requirements"] + prep["answer_groups"]:
            source = requirement["source"]
            declared_from = original if source["kind"] == "current_input" else (carry or "")
            if source["kind"]=="current_input" and binding:
                version=source.get("text_source","revision")
                if source.get("input_revision_id",binding["input_revision_id"])!=binding["input_revision_id"]:
                    raise _invalid("invalid_quote_version",raw)
                declared_from=binding["raw_text"] if version=="raw" else binding["effective_text"]
                source.update(text_source=version,input_revision_id=binding["input_revision_id"],message_id=binding["user_msg_id"])
            elif source.get("text_source") or source.get("input_revision_id"):
                raise _invalid("invalid_quote_version",raw)
            if source["quote"] not in declared_from:
                raise _invalid("history_source_unproven", raw)
        for task in prep["tasks"]:
            target = task["target"]
            if target["kind"] == "current_input" and target["text"] not in original:
                raise _invalid("current_target_unproven", raw)
            if target["kind"].startswith("history_"):
                requirement = next(h for h in prep["history_requirements"] if h["requirement_id"] == target["history_requirement_id"])
                if requirement["required_scope"] == "fragment" and (not target["text"] or target["text"] not in original):
                    raise _invalid("history_fragment_target_unproven", raw)
        return prep
