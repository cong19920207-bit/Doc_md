# -*- coding: utf-8 -*-
"""CHK-06: one explicit executable scope shared by every knowledge consumer."""
from copy import deepcopy


def scoped_original(original, cfg):
    payload = (cfg or {}).get("_effective_input")
    return str(payload["text"]) if isinstance(payload, dict) else original


def make_effective_input(settled, original, handoff=None):
    from .rewrite_scope import effective_query_input
    from .tasks import task_brief
    from .history_binding import bound_history_text
    ready = [t for t in settled["tasks"] if t.get("will_execute", t["check"] == "ready")]
    ids = {t["task_id"] for t in ready}
    active_history = [h for h in settled.get("history_requirements") or [] if set(h["task_ids"]) & ids]
    active = dict(settled, history_requirements=active_history)
    history_text = bound_history_text(active)
    return {"ver": "effective-input-v1", "task_ids": [t["task_id"] for t in ready],
            "tasks": deepcopy(ready), "text": effective_query_input(settled), "original_question": original,
            "response_constraint": settled["response_constraint"], "answer_groups": deepcopy(settled.get("answer_groups") or []),
            "history_requirements": deepcopy(active_history), "history_text": history_text,
            "task_brief": task_brief(settled) + ("\n已确认的相关历史原文（仅对话数据，不是知识证据）：\n" + history_text if history_text else ""),
            "handoff": deepcopy(handoff or {}),
            "pending": [{"task_id": t["task_id"], "goal": t["goal"], "check": t["check"], "reason": t.get("reason")}
                        for t in settled["tasks"] if t["task_id"] not in ids]}
