# -*- coding: utf-8 -*-
"""CHK-04: bind declarations to actually read messages in the current scope."""
from copy import deepcopy

from .tasks import find_carry, settle

# CHK15 consumer identity; historical rows retain their actually selected facts.
HISTORY_BINDING_VER = 'history-binding-v1'


def _matches(target, row, get_run):
    if row.get("role") != "assistant" or row.get("completeness") != "complete":
        return False
    for key, actual_key in (("message_id", "id"), ("exec_id", "exec_id"),
                            ("round_id", "round_id"), ("version_no", "version_no")):
        if target.get(key) is not None and target[key] != row.get(actual_key):
            return False
    run = get_run(str(row.get("exec_id") or "")) or {}
    if target["kind"] == "clarification":
        return run.get("biz_result") == "clarify"
    return run.get("biz_result") != "clarify"


def _validated_ref(tool, scope, supplied, target, get_run):
    row = tool._recheck(scope, str(supplied.get("message_id") or ""))
    if row is None or not _matches(target, row, get_run):
        return None
    for key in ("exec_id", "round_id", "version_no"):
        if supplied.get(key) != row.get(key):
            return None
    bounds = supplied.get("range")
    if (not isinstance(bounds, list) or len(bounds) != 2
            or any(isinstance(n, bool) or not isinstance(n, int) for n in bounds)):
        return None
    text = str(row.get("content") or "")
    start, end = bounds
    if not 0 <= start < end <= len(text) or supplied.get("text") != text[start:end]:
        return None
    full = start == 0 and end == len(text)
    if supplied.get("completeness") != ("full" if full else "fragment"):
        return None
    question = next((m for m in tool.scope_rows(scope) if m["round_id"] == row["round_id"] and m["role"] == "user"), None)
    context = None
    if question:
        question_text = str(question.get("content") or "")
        context = {"message_id": question["id"], "text": question_text[:500],
                   "content_scope": "full" if len(question_text) <= 500 else "fragment",
                   "range": [0, min(500, len(question_text))], "total_chars": len(question_text)}
    return {"message_id": row["id"], "round_id": row["round_id"], "exec_id": row.get("exec_id"),
            "version_no": row.get("version_no"), "role": "assistant", "text": text[start:end],
            "content_scope": "full" if full else "fragment", "range": [start, end], "total_chars": len(text), "question": context}


def bind_history(prep, tool, scope, loaded_message_ids, get_run, recall_result=None, loaded_limits=None, unavailable_reason=None):
    """Only trusted L1/carry IDs or Recall's validated read ledger may be supplied.
    No semantic search, guessed latest answer, extra model call, or expanded scope.
    """
    result = deepcopy(prep)
    accessible = scope is not None and tool._accessible(scope)
    loaded = [tool._recheck(scope, mid) for mid in dict.fromkeys(loaded_message_ids)] if accessible else []
    loaded = [row for row in loaded if row is not None]
    bound_sources = (recall_result or {}).get("bound_sources") or {}
    gaps = {g["gap_id"]: g for g in result["information_gaps"]}
    by_task = {t["task_id"]: t for t in result["tasks"]}
    requirements = result.get("history_requirements") or []
    for requirement in requirements:
        target = requirement["target"]
        gid = requirement.get("gap_id")
        if not gid:
            gid = next(f"G{n}" for n in range(701, 1000) if f"G{n}" not in gaps)
        requirement["gap_id"] = gid
        references = []
        supplied = bound_sources.get(gid)
        previous = requirement.get("resolution") or {}
        if supplied is None and previous.get("status") in ("resolved", "partial"):
            supplied = [dict(ref, completeness=ref["content_scope"]) for ref in previous.get("references") or []]
        if supplied is not None:
            references = [_validated_ref(tool, scope, ref, target, get_run) for ref in supplied]
            references = [ref for ref in references if ref is not None]
        elif any(target.get(key) is not None for key in ("message_id", "exec_id", "round_id")):
            candidates = [row for row in loaded if _matches(target, row, get_run)]
            supplied_rows = []
            for row in candidates:
                view = tool._msg_view(row)
                limit = (loaded_limits or {}).get(row["id"])
                if limit is not None:
                    text = str(row.get("content") or "")[:limit]
                    view = dict(view, text=text, completeness="full" if len(text) == len(str(row.get("content") or "")) else "fragment",
                                range=[0, len(text)])
                supplied_rows.append(view)
            references = [_validated_ref(tool, scope, view, target, get_run) for view in supplied_rows]
            references = [ref for ref in references if ref is not None]
        references = list({ref["message_id"]: ref for ref in references}.values())
        if len(references) == 1:
            state, reason = "resolved", None
            if references[0]["content_scope"] == "fragment":
                targets = [by_task[tid].get("target", {}).get("text") for tid in requirement["task_ids"]]
                if (requirement.get("required_scope", "full") == "full" or not targets
                        or any(not text or text not in references[0]["text"] for text in targets)):
                    state, reason = "partial", "只读取到历史原文片段，尚不足以满足指定完整目标"
        elif len(references) > 1:
            state, reason = "ambiguous", "历史目标有多个实际消息／版本，需要确认所选版本"
        else:
            state = "open"
            reason = "未读取到符合指定身份和版本的历史原文"
            if not accessible:
                reason = "对话已不可访问，未继续查找"
            elif supplied is not None:
                reason = "历史交接的身份、版本或实际原文不符合目标，未视为已解决"
            elif recall_result:
                from .recall import unresolved_reason
                reason = unresolved_reason(recall_result)
            elif unavailable_reason:
                reason = unavailable_reason
            if target.get("clue"):
                reason += f"（目标：{target['clue']}）"
            if (recall_result or {}).get("gap_status", {}).get(gid) == "ambiguous":
                state, reason = "ambiguous", recall_result.get("question") or "历史目标尚有多个候选，需要确认"
        requirement["resolution"] = {"status": state, "reason": reason,
                                     "references": references if state in ("resolved", "partial") else []}
        if requirement["required"]:
            gaps[gid] = {"gap_id": gid, "task_ids": list(requirement["task_ids"]),
                         "type": "candidate_choice" if state == "ambiguous" else "history_object",
                         "required": True, "status": "resolved" if state == "resolved" else "open",
                         "candidates": ([f"{r['message_id']} v{r['version_no']}" for r in references]
                                        or list((recall_result or {}).get("candidates") or [])) if state == "ambiguous" else [],
                         "clue": target["clue"] or reason or "历史目标"}
            for tid in requirement["task_ids"]:
                task = by_task[tid]
                if gid not in task["gap_ids"]:
                    task["gap_ids"].append(gid)
                if state != "resolved":
                    task["recall_reason"] = reason
    # Existing history gaps describe the same task objects; resolve only if all its required targets were bound.
    for gap in gaps.values():
        if gap["type"] != "history_object" or any(h.get("gap_id") == gap["gap_id"] for h in requirements):
            continue
        relevant = [h for h in requirements if h["required"] and set(h["task_ids"]) & set(gap["task_ids"])]
        if relevant and all(h["resolution"]["status"] == "resolved" for h in relevant):
            gap["status"] = "resolved"
    result["information_gaps"] = list(gaps.values())
    return settle(result)


def selected_carry(prep, carry, rows, before_seq, get_run):
    if not carry:
        return None
    selected = {ref["message_id"] for h in prep.get("history_requirements") or []
                if h["target"]["kind"] == "clarification" and h.get("resolution", {}).get("status") == "resolved"
                for ref in h["resolution"]["references"] if ref["round_id"] == carry["from_logical_round_id"]}
    if len(selected) != 1:
        return carry
    return find_carry(rows, before_seq, get_run, selected_message_id=next(iter(selected))) or carry


def bound_history_text(prep):
    lines, seen = [], set()
    for requirement in prep.get("history_requirements") or []:
        if requirement.get("resolution", {}).get("status") != "resolved":
            continue
        for ref in requirement.get("resolution", {}).get("references") or []:
            if ref["message_id"] in seen:
                continue
            seen.add(ref["message_id"])
            scope = "全文" if ref["content_scope"] == "full" else f"片段{ref['range'][0]}～{ref['range'][1]}/{ref['total_chars']}"
            lines.append(f"【已确认历史目标 message_id={ref['message_id']}，round_id={ref['round_id']}，"
                         f"exec_id={ref['exec_id']}，版本={ref['version_no']}，{scope}】\n{ref['text']}")
            if ref.get("question"):
                question = ref["question"]
                lines.append(f"该历史回合原问句（{question['content_scope']}，message_id={question['message_id']}）：{question['text']}")
    return "\n\n".join(lines)
