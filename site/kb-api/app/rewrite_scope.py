# -*- coding: utf-8 -*-
"""CHK-05: reconcile a Rewriter return point with the confirmed task scope."""
from copy import deepcopy

from .pipeline import RewriteInvalid
from .tasks import TaskPrepError, _history_requirements, settle


def effective_query_input(settled):
    lines = []
    for task in settled["tasks"]:
        if not task.get("will_execute", task["check"] == "ready"):
            continue
        lines.append(task['goal'])
        if task["scope"]:
            lines.append(f"范围：{task['scope']}")
        if task["constraints"]:
            lines.append("约束：" + "；".join(task["constraints"]))
        target = task.get("target") or {}
        if target.get("kind") == "current_input":
            lines.append("本轮明确核验对象：" + target["text"])
    if settled["response_constraint"]:
        lines.append("本轮表达约束：" + settled["response_constraint"])
    return "\n".join(lines)


def apply_rewrite_gaps(prep, rewrite, original, carry=None):
    result = deepcopy(prep)
    active = {t["task_id"] for t in result["tasks"] if t.get("will_execute", t["check"] == "ready")}
    by_id = {t["task_id"]: t for t in result["tasks"]}
    histories = {h["requirement_id"]: h for h in result.get("history_requirements") or []}
    gaps = {g["gap_id"]: g for g in result["information_gaps"]}
    if rewrite.get("query_task_ids") is not None and rewrite.get("status") == "ready":
        if set(rewrite["query_task_ids"]) != active:
            raise RewriteInvalid("query_task_ids")
    constraints = list(dict.fromkeys(x for x in (result["response_constraint"], rewrite.get("response_constraint") or "") if x))
    result["response_constraint"] = "；".join(constraints)
    if rewrite.get("status") != "needs_context":
        return settle(result)
    missing = rewrite.get("missing_context")
    if not isinstance(missing, list) or not missing:
        raise RewriteInvalid("needs_context_without_gap")
    for item in missing:
        if item.get("task_id") not in active or item.get("type") not in ("history_object", "user_condition", "candidate_choice"):
            raise RewriteInvalid("missing_context_task")
        clue = item.get("clue")
        if not isinstance(clue, str) or not clue.strip():
            raise RewriteInvalid("missing_context")
        gid = next((f"G{n}" for n in range(801, 1000) if f"G{n}" not in gaps), None)
        if gid is None:
            raise RewriteInvalid("gap_id_exhausted")
        task_ids = [item["task_id"]]
        if item["type"] == "history_object":
            try:
                requirement = _history_requirements([item.get("history_requirement")], active, "")[0]
            except TaskPrepError as exc:
                raise RewriteInvalid("missing_context_history") from exc
            source = requirement["source"]
            if source["quote"] not in (original if source["kind"] == "current_input" else (carry or "")):
                raise RewriteInvalid("missing_context_history_source")
            hid = requirement["requirement_id"]
            existing = histories.get(hid)
            if existing and set(existing["task_ids"]) != set(requirement["task_ids"]):
                raise RewriteInvalid("missing_context_history_association")
            requirement["gap_id"] = gid
            histories[hid] = requirement
            task_ids = list(requirement["task_ids"])
            for tid in task_ids:
                task = by_id[tid]
                task.setdefault("history_requirement_ids", [])
                if hid not in task["history_requirement_ids"]:
                    task["history_requirement_ids"].append(hid)
        candidates = item.get("candidates") or []
        if not isinstance(candidates, list) or any(not isinstance(c, str) for c in candidates):
            raise RewriteInvalid("missing_context_candidates")
        gaps[gid] = {"gap_id": gid, "task_ids": task_ids, "type": item["type"], "required": True,
                     "status": "open", "clue": clue, "candidates": candidates}
        for tid in task_ids:
            by_id[tid]["gap_ids"].append(gid)
    result["information_gaps"], result["history_requirements"] = list(gaps.values()), list(histories.values())
    return settle(result)
