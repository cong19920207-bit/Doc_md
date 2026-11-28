# -*- coding: utf-8 -*-
"""STEP-A07：把一次执行的 Runtime 收成七组只读字段。
缺记录标「旧版未记录」或「未知」，不补造步骤、耗时或推理；不把当次证据 hash 写成当前来源。"""
from __future__ import annotations

from datetime import datetime
from typing import Any

LEGACY = "旧版未记录"
UNKNOWN = "未知"

_STATUS_KEYS = (
    ("biz_result", "业务结果"),
    ("exec_state", "执行状态"),
    ("check_status", "检查"),
    ("text_integrity", "文本完整性"),
    ("msg_save", "消息保存"),
    ("runtime_save", "Runtime 保存"),
)


def _legacy(row: dict) -> bool:
    return not row.get("schema_ver")


def _show(row: dict, key: str, *, absent: str = UNKNOWN) -> str:
    """新执行缺值标未知；旧执行整列没记过的标旧版未记录。已有的旧字段照实显示。"""
    val = row.get(key)
    if val is None or val == "" or val == [] or val == {}:
        return LEGACY if _legacy(row) else absent
    if isinstance(val, bool):
        return "是" if val else "否"
    return str(val)


def _item(label: str, text: str) -> dict:
    return {"label": label, "text": text}


def referenced_msg_ids(row: dict) -> set[str]:
    """本执行快照里点到的消息 id。历史正文只允许这些 id，且还要对话审计。"""
    ids: set[str] = set()
    for key in ("user_msg_id", "assistant_msg_id"):
        if row.get(key):
            ids.add(str(row[key]))
    snap = row.get("snapshot") if isinstance(row.get("snapshot"), dict) else {}
    for pair in snap.get("l1_msg_ids") or []:
        if isinstance(pair, (list, tuple)):
            ids.update(str(x) for x in pair if x)
    for ref in row.get("history_refs") or []:
        if isinstance(ref, dict) and ref.get("message_id"):
            ids.add(str(ref["message_id"]))
    facts = row.get('task_check') or {}
    final = facts.get('final') or {}
    for requirement in final.get('history_requirements') or []:
        for ref in (requirement.get('resolution') or {}).get('references') or []:
            if ref.get('message_id'):
                ids.add(str(ref['message_id']))
            if (ref.get('question') or {}).get('message_id'):
                ids.add(str(ref['question']['message_id']))
    return ids


def _duration(row: dict) -> str:
    if _legacy(row) and not row.get("finished_at"):
        return LEGACY
    start, end = row.get("created_at"), row.get("finished_at")
    if not start or not end:
        return UNKNOWN
    try:
        a = datetime.fromisoformat(str(start).replace("Z", ""))
        b = datetime.fromisoformat(str(end).replace("Z", ""))
    except ValueError:
        return UNKNOWN
    return f"{max(0, int((b - a).total_seconds()))} 秒"


def _input_group(row: dict) -> list[dict]:
    snap = row.get("snapshot") if isinstance(row.get("snapshot"), dict) else {}
    not_loaded = snap.get("l1_not_loaded") or snap.get("l1_reason") or ""
    loaded = "未载入：" + str(not_loaded) if not_loaded else (
        LEGACY if _legacy(row) and not snap else ("已载入" if snap.get("l1_round_ids") else "本轮没有更早的完整回合")
    )
    if not_loaded and "没有历史" in loaded:
        loaded = "未载入：" + str(not_loaded).replace("没有历史", "未载入")
    ids = snap.get("l1_msg_ids") or []
    return [
        _item("当前原句", _show(row, "original_query", absent="（空）")),
        _item("逻辑回合", _show(row, "logical_round_id")),
        _item("L1", loaded),
        _item("L1 用量", str(snap.get("l1_tokens")) if snap.get("l1_tokens") is not None else (LEGACY if _legacy(row) else UNKNOWN)),
        _item("L1 消息", f"{len(ids)} 对标识，正文需对话审计" if ids else (LEGACY if _legacy(row) else "无")),
    ]


def _route_group(row: dict) -> list[dict]:
    router = row.get("router") if isinstance(row.get("router"), dict) else {}
    prep = row.get("task_prep") if isinstance(row.get("task_prep"), dict) else {}
    tasks = prep.get("tasks") or []
    lines = []
    for t in tasks:
        if not isinstance(t, dict):
            continue
        lines.append(f"{t.get('task_id') or ''} {t.get('mode') or ''} {t.get('check') or ''} {t.get('goal') or ''}".strip())
    reason = str(router.get("reason") or "")[:80]
    return [
        _item("原始 Route", _show(row, "route")),
        _item("需要历史（初判）", _show(row, "requires_history")),
        _item("置信度", str(router.get("confidence")) if router.get("confidence") is not None else (LEGACY if _legacy(row) else UNKNOWN)),
        _item("原因摘要", reason or (LEGACY if _legacy(row) else "（无）")),
        _item("任务准备初判", "\n".join(lines) if lines else (LEGACY if _legacy(row) else "（无）")),
    ] + _task_items(row)


_TASK_STATES = {'ready': '就绪', 'needs_history': '缺少历史原文', 'needs_user_input': '需补充条件',
                'ambiguous': '目标待确认', 'blocked_by_dependency': '依赖未齐', 'out_of_scope': '超出范围',
                'knowledge_insufficient': '依据不足', 'error': '系统异常'}
_STAGES = {'settle': '初次复核', 'history_binding': '历史绑定', 'recall': '历史恢复', 'rewrite': '改写复核',
           'rewrite_history_binding': '改写后历史绑定', 'rewrite_recall': '改写后恢复', 'rewrite_retry': '再次改写',
           'query_unavailable': 'Query未形成', 'final_binding': '最终边界复核'}


def _task_items(row):
    facts = row.get('task_check')
    if not isinstance(facts, dict):
        return [_item('任务核验', LEGACY)]
    if facts.get('ver') != 'task-check-v1':
        return [_item('任务核验', '未知协议，不能推定核验通过')]
    initial, final = facts.get('initial') or {}, facts.get('final')
    first = '\n'.join(f"{t.get('task_id')} {_TASK_STATES.get(t.get('check'), UNKNOWN)}：{t.get('goal') or ''}"
                      for t in initial.get('tasks') or [])
    items = [_item('原始初判', first or '未取得合法任务初判')]
    changes = []
    for change in facts.get('changes') or []:
        states = change.get('facts') or {}
        changes.append(_STAGES.get(change.get('stage'), str(change.get('stage') or UNKNOWN)) + '：' +
                       '；'.join(f"{t.get('task_id')} {_TASK_STATES.get(t.get('check'), UNKNOWN)}"
                                for t in states.get('tasks') or []))
    items.append(_item('复核变化', '\n'.join(changes) or '无已记录变化'))
    if not isinstance(final, dict):
        return items + [_item('最终核验', '未记录最终事实；不能根据初判推定任务已完成')]
    ids = final.get('effective_task_ids')
    items.append(_item('最终执行范围', '、'.join(ids) if ids else '无可执行任务' if ids == [] else UNKNOWN))
    actual = final.get('consumers') or {}
    items.append(_item('实际消费者范围', '\n'.join(f"{_STAGES.get(k, {'retrieve':'检索','generate':'生成','check':'检查','repair':'修正','conversation':'回看／重述'}.get(k,k))}：{'、'.join(v) or '无'}"
                                                 for k, v in actual.items()) or '未记录消费者派发'))
    lines = []
    for task in final.get('tasks') or []:
        completed = {'completed': '已完成', 'uncompleted': '未完成', 'previously_delivered': '此前已交付'}.get(task.get('completion'), '完成情况未知')
        text = f"{completed} {task.get('task_id')} {task.get('mode') or ''}：{task.get('goal') or ''}"
        text += f"\n核验：{_TASK_STATES.get(task.get('check'), UNKNOWN)}；依赖：{'、'.join(task.get('depends_on') or []) or '无'}；缺口：{'、'.join(task.get('gap_ids') or []) or '无'}"
        if task.get('reason'):
            text += '\n原因：' + str(task['reason'])
        target = task.get('target') or {}
        if target.get('kind') == 'current_input':
            text += '\n当前输入核验目标：' + str(target.get('text') or UNKNOWN)
        elif target.get('kind') in ('history_answer', 'history_clarification'):
            text += '\n指定旧目标：' + str(target.get('history_requirement_id') or UNKNOWN)
        if task.get('constraints'):
            text += '\n表达约束：' + '；'.join(task['constraints'])
        lines.append(text)
    items.append(_item('最终任务结果', '\n\n'.join(lines) or '无合法任务结果'))
    for requirement in final.get('history_requirements') or []:
        source = requirement.get('source') or {}
        resolution = requirement.get('resolution') or {}
        target = requirement.get('target') or {}
        purpose = {'verification':'核验','deduplicate':'历史去重','continuation':'承接','comparison':'比较','reference':'引用'}.get(requirement.get('purpose'), UNKNOWN)
        source_name = {'current_input':'当前输入','carry':'承接事实'}.get(source.get('kind'), UNKNOWN)
        target_name = {'answer':'旧回答','clarification':'旧澄清'}.get(target.get('kind'), UNKNOWN)
        state_name = {'resolved':'已绑定','partial':'仅原文片段','ambiguous':'多个候选待确认','open':'未绑定'}.get(resolution.get('status'), UNKNOWN)
        text = f"{requirement.get('requirement_id')} 用途：{purpose}；任务：{'、'.join(requirement.get('task_ids') or [])}\n"
        text += f"声明来源：{source_name} {source.get('quote') or ''}\n目标：{target_name}；状态：{state_name}"
        for ref in resolution.get('references') or []:
            text += f"\n消息 {ref.get('message_id')}\n执行 {ref.get('exec_id')}；回合 {ref.get('round_id')}；版本{ref.get('version_no')}；{'全文' if ref.get('content_scope') == 'full' else '片段'} {ref.get('range') or ''}"
        if resolution.get('reason'):
            text += '\n原因：' + str(resolution['reason'])
        items.append(_item('历史目标与原文范围', text))
    gaps = final.get('information_gaps') or []
    items.append(_item('必要缺口', '\n'.join(f"{g.get('gap_id')} {'已解决' if g.get('status') == 'resolved' else '未解决'}，任务 {'、'.join(g.get('task_ids') or [])}：{g.get('clue') or ''}"
                                           for g in gaps if g.get('required')) or '无已记录必要缺口'))
    groups = final.get('answer_groups') or []
    items.append(_item('整体回答约束', '\n'.join(f"{g.get('group_id')} 全部齐备后回答：{'、'.join(g.get('task_ids') or [])}"
                                               for g in groups) or '无已记录整体组'))
    if final.get('response_constraint'):
        items.append(_item('最终表达约束', str(final['response_constraint'])))
    if final.get('stop_reason'):
        items.append(_item('任务停止原因', str(final['stop_reason'])))
    completed = set(final.get('completed_task_ids') or [])
    valid = set(final.get('effective_task_ids') or [])
    statuses = final.get('statuses') or {}
    if not completed <= valid or any(row.get(k) is not None and row[k] != v for k, v in statuses.items()):
        items.append(_item('事实一致性', '系统记录不一致；不能据此宣称整轮成功'))
    return items


def _recall_group(row: dict) -> list[dict]:
    recall = row.get("recall") if isinstance(row.get("recall"), dict) else None
    if recall is None:
        note = LEGACY if _legacy(row) else "本轮未调用记忆，这是正常路径，不要当成少了步骤"
        return [_item("记忆", note)]
    bits = []
    status = recall.get("gap_status") or {}
    for gid, st in status.items():
        bits.append(f"{gid}：{st}")
    items = recall.get("items") or []
    for it in items:
        if isinstance(it, dict) and it.get("gap_id"):
            bits.append(f"{it.get('gap_id')} 调用 {it.get('status')}")
    return [
        _item("逐缺口", "\n".join(bits) if bits else "（无缺口记录）"),
        _item("停止原因", str(recall.get("stop_reason") or UNKNOWN)),
        _item("覆盖", str((recall.get("coverage") or UNKNOWN))),
    ]


def _rewrite_group(row: dict) -> list[dict]:
    rewrite = row.get("rewrite") if isinstance(row.get("rewrite"), dict) else {}
    cgen = row.get("c_gen") if isinstance(row.get("c_gen"), list) else []
    lanes = row.get("lanes") if isinstance(row.get("lanes"), list) else []
    return [
        _item("改写状态", str(rewrite.get("status") or rewrite.get("valid") or (LEGACY if _legacy(row) else UNKNOWN))),
        _item("独立问句", _show(row, "rewrite_query", absent="（空）")),
        _item("命中候选", f"{len(lanes)} 路" if lanes else (LEGACY if _legacy(row) else "未另记候选，不把送入生成的材料当成候选")),
        _item("实际送入生成", f"{len(cgen)} 条" if cgen else (LEGACY if _legacy(row) else "（无）")),
    ]


def _check_group(row: dict) -> list[dict]:
    ev = row.get("evidence_check") if isinstance(row.get("evidence_check"), dict) else None
    if ev is None:
        return [_item("检查", LEGACY if _legacy(row) else _show(row, "check_status", absent="未跑"))]
    rounds = []
    for i, rd in enumerate(ev.get("rounds") or [], 1):
        if not isinstance(rd, dict):
            continue
        rounds.append(f"第 {i} 份草稿 {rd.get('check_status') or UNKNOWN}，问题 {len(rd.get('issues') or [])} 条")
    return [
        _item("检查记录", "\n".join(rounds) if rounds else UNKNOWN),
        _item("修正次数", str(ev.get("repair_count") if ev.get("repair_count") is not None else UNKNOWN)),
        _item("通过的含义", "pass 只表示该次检查没有未解决的问题，不等于已保存或任务都已回答"),
    ]


def _budget_group(row: dict) -> list[dict]:
    usage = row.get("call_usage") if isinstance(row.get("call_usage"), dict) else None
    if usage is None:
        text = LEGACY if _legacy(row) else UNKNOWN
    else:
        text = "、".join(f"{k} {v}" for k, v in usage.items())
    recall = row.get("recall") if isinstance(row.get("recall"), dict) else {}
    budget = recall.get("budget") if isinstance(recall.get("budget"), dict) else None
    return [
        _item("调用计数", text),
        _item("追溯预算", str(budget) if budget else (LEGACY if _legacy(row) else "本轮无追溯预算")),
        _item("耗时", _duration(row)),
    ]


def _delivery_group(row: dict) -> list[dict]:
    return [
        _item("业务结果", _show(row, "biz_result")),
        _item("执行状态", _show(row, "exec_state")),
        _item("检查", _show(row, "check_status")),
        _item("消息保存", _show(row, "msg_save")),
        _item("Runtime 保存", _show(row, "runtime_save")),
        _item("最终文本", _show(row, "answer", absent="（无）")),
        _item("当次证据", "见检查记录中的 hash。当前来源另列，本页不把当次 hash 当作当前来源，相同也不表示规则适用日期。"),
    ]


def build(row: dict) -> dict:
    """详情用的只读视图。不含模型推理，不含历史消息正文。"""
    groups = [
        ("input", "输入与上下文", _input_group(row)),
        ("route", "路由与任务", _route_group(row)),
        ("recall", "历史恢复", _recall_group(row)),
        ("rewrite", "改写与知识", _rewrite_group(row)),
        ("check", "生成、检查与修正", _check_group(row)),
        ("budget", "预算与异常", _budget_group(row)),
        ("delivery", "交付与保存", _delivery_group(row)),
    ]
    linked=row.get('input_execution')
    if linked:
        facts=linked['facts']
        retrieval=facts.get('retrieval') or {}
        check=facts.get('evidence_check') or {}
        delivery=facts.get('delivery') or {}
        actual=(retrieval.get('query_text') if retrieval.get('state')=='sent' else
                '未进入检索' if retrieval.get('state')=='not_reached' else '历史未采集')
        groups.append(('bound_input','本次输入与回答版本',[
            _item('输入修订',linked['input_revision_id']),_item('实际送入检索',actual),
            _item('检查', ' → '.join(r['check_status'] for r in check.get('rounds',[])) or '未采集检查轮次'),
            _item('实际修复次数', str(check.get('repair_count','历史未采集'))),
            _item('回答版本',str(delivery.get('version_no') or '无已存版本')),
            _item('当时采用','已采用' if delivery.get('adopted') else '未采用' if 'adopted' in delivery else '历史未采集')]))
    return {
        "legacy": _legacy(row),
        "statuses": [{"key": k, "label": label, "text": _show(row, k)} for k, label in _STATUS_KEYS],
        "groups": [{"id": i, "title": title, "items": items} for i, title, items in groups],
        "context_message_ids": sorted(referenced_msg_ids(row)),
    }
