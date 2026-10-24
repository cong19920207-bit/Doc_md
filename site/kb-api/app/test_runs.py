# -*- coding: utf-8 -*-
"""独立测试记录：服务端执行、精确配置绑定、可撤销来源和发布断言。"""
from __future__ import annotations

import asyncio
import hashlib
import json
import os
import tempfile
import time
from copy import deepcopy
from datetime import datetime
from pathlib import Path
from typing import Callable

from . import settings
from .util import uid


def fingerprint(value) -> str:
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True, default=str).encode()).hexdigest()


class TestError(Exception):
    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


def _case_messages(rows):
    """Explicit synthetic case input; never resolve client IDs from production."""
    if not isinstance(rows, list) or len(rows) > 20:
        raise TestError('固定历史样例最多20条消息')
    allowed = {'id', 'role', 'content', 'round_id', 'exec_id', 'version_no', 'is_current'}
    result, seen, rounds, size = [], set(), {}, 0
    for i, item in enumerate(rows, 1):
        if not isinstance(item, dict) or set(item) - allowed:
            raise TestError('固定历史样例字段无效')
        if any(not isinstance(item.get(k), str) or not item[k].strip() or len(item[k]) > 64
               for k in ('id', 'round_id', 'exec_id')) or item['id'] in seen:
            raise TestError('固定历史样例需要唯一消息身份')
        text, role, rid = item.get('content'), item.get('role'), item['round_id']
        if not isinstance(text, str) or not text.strip() or len(text) > 6000:
            raise TestError('固定历史样例正文无效或过长')
        size += len(text)
        if size > 20000:
            raise TestError('固定历史样例总正文过长')
        if role == 'user' and rid not in rounds:
            rounds[rid] = {'seq': i, 'versions': set(), 'current': 0}
            version, current = None, True
        elif role == 'assistant' and rid in rounds:
            version, current = item.get('version_no'), item.get('is_current', True)
            if type(version) is not int or version <= 0 or version in rounds[rid]['versions'] or type(current) is not bool:
                raise TestError('固定历史样例版本无效')
            rounds[rid]['versions'].add(version)
            rounds[rid]['current'] += int(current)
        else:
            raise TestError('固定历史样例须先提问再回答')
        seen.add(item['id'])
        result.append(dict(item, seq=i, round_seq=rounds[rid]['seq'], version_no=version,
                           is_current=current, completeness='complete', source='synthetic_case',
                           op_type='send', created_at=datetime.utcnow().isoformat()))
    if any(not r['versions'] or r['current'] != 1 for r in rounds.values()):
        raise TestError('固定历史样例每回合须有一个当前回答版本')
    return result


class TestBook:
    def __init__(self, path: Path | None = None) -> None:
        self.path = path or settings.DATA_DIR / 'tests' / 'book.json'
        self.runs: dict[str, dict] = {}
        self.cases: dict[str, dict] = {}
        self._sources: Callable | None = None
        self._executor = None
        self._tasks = set()
        self._run_tasks = {}
        self._load()

    def _load(self):
        if not self.path.exists():
            return
        # 损坏的门禁记录不能默默退化为空记录后允许发布。
        raw = json.loads(self.path.read_text(encoding='utf-8'))
        self.runs = raw.get('runs') or {}
        self.cases = raw.get('cases') or {}
        for row in self.runs.values():
            if row.get('status') in ('queued', 'running'):
                row.update(status='interrupted', passed=False, error='服务重启，测试未完成')

    def save(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        fd, name = tempfile.mkstemp(prefix='book.', dir=str(self.path.parent))
        try:
            with os.fdopen(fd, 'w', encoding='utf-8') as stream:
                json.dump({'runs': self.runs, 'cases': self.cases}, stream, ensure_ascii=False, default=str)
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(name, self.path)
        finally:
            if os.path.exists(name):
                os.unlink(name)

    def bind_sources(self, fn):
        self._sources = fn

    def bind_executor(self, fn):
        self._executor = fn

    def add_case(self, body: dict) -> dict:
        cid = str(body.get('id') or uid('case'))
        if cid.startswith('config-fixed-'):
            raise TestError('该编号保留给固定配置测试方案')
        if cid in self.cases:
            raise TestError('用例编号已存在，请建立新版本，不能覆盖发布断言')
        assertion = body.get('assertions')
        from .test_assertions import validate_assertions
        try: validate_assertions(assertion)
        except ValueError as exc: raise TestError(str(exc)) from exc
        text = str(body.get('input') or '').strip()
        if not text:
            raise TestError('用例需要输入正文')
        materials = deepcopy(body.get('materials') or [])
        if not isinstance(materials,list) or len(materials)>20:
            raise TestError('测试材料最多20段')
        row = {'id': cid, 'title': str(body.get('title') or cid)[:80], 'critical': bool(body.get('critical')),
               'input': text[:12000], 'slot': str(body.get('slot') or 'router'),
               'mode': str(body.get('mode') or 'slot'), 'assertions': deepcopy(assertion),
               'materials':materials,
               'version': fingerprint([text, assertion, str(body.get('slot') or 'router'),str(body.get('mode') or 'slot'),materials])}
        if 'messages' in body:
            row['messages'] = _case_messages(body['messages'])
            row['version'] = fingerprint([row['version'], row['messages']])
        self.cases[cid] = row
        try:
            self.save()
        except Exception:
            self.cases.pop(cid, None)
            raise
        return deepcopy(row)

    def start(self, body: dict, actor: str, cfg: dict, *, fixed_case=None) -> dict:
        if not self._executor:
            raise TestError('测试执行器未接入，测试未开始')
        rev = int(cfg.get('draft_rev') or 0)
        if 'rev' in body and int(body['rev']) != rev:
            raise TestError('草稿修订已变化，请重新查看后测试')
        case_id = str(body.get('case_id') or '')
        case = fixed_case or self.cases.get(case_id)
        if case_id and not case:
            raise TestError('未找到测试用例')
        if case and 'materials' in case and 'materials' in body and fingerprint(body['materials'])!=fingerprint(case['materials']):
            raise TestError('用例材料已冻结，请建立新版本')
        mode = str((case or {}).get('mode') or body.get('mode') or 'slot')
        slot = str((case or {}).get('slot') or body.get('slot') or 'router')
        from .prompts import slot_map
        if mode not in ('slot', 'chain') or (mode == 'slot' and not (slot_map().get(slot) or {}).get('connected')):
            raise TestError('测试模式或职责槽位未接入')
        snap = {'messages': [], 'hash': fingerprint([]), 'source_type': 'synthetic'}
        source = str(body.get('conv_id') or '')
        if case and 'messages' in case:
            if source or body.get('exec_id') or ('messages' in body and fingerprint(body['messages']) != fingerprint(case['messages'])):
                raise TestError('用例历史已冻结，不能替换为其他来源')
            messages = deepcopy(case['messages'])
            snap = {'messages': messages, 'hash': fingerprint(messages), 'source_type': 'synthetic_case'}
        if source:
            selected = body.get('message_ids')
            if not isinstance(selected, list) or not selected:
                raise TestError('必须明确选择目标消息及必要上下文，不能自动带入整段会话')
            snap = self._copy_source(source, selected)
        text = str((case or {}).get('input') or body.get('input') or '').strip()
        if not text:
            raise TestError('需要测试输入正文')
        budget = cfg.get('test_budget')
        if not isinstance(budget, dict) or any(not isinstance(budget.get(k), int) or isinstance(budget[k], bool) or budget[k] <= 0 for k in ('calls', 'steps', 'tokens', 'timeout_seconds')):
            raise TestError('有限测试预算未配置，测试未开始')
        if body.get('needs_recall') and not _budget_ready(cfg):
            raise TestError('追溯预算未配置，测试未开始')
        row = {'id': uid('trun'), 'status': 'queued', 'actor': actor, 'source_conv': source, 'source_exec': str(body.get('exec_id') or ''),
               'imported': bool(source), 'snapshot': snap, 'input': text[:12000],
               'purpose': body.get('purpose') or 'debug',
               'plan_id': body.get('plan_id'),
               'mode': mode, 'slot': slot, 'config': deepcopy(cfg), 'config_hash': fingerprint(cfg),
               'against_rev': rev, 'case_id': case_id, 'case_version': (case or {}).get('version'),
               'assertions': deepcopy((case or {}).get('assertions') or {}), 'passed': False,
               'schema_ok': None, 'biz_resolved': None, 'refused': None, 'stale': False,
               'simulated': bool(body.get('simulate_tool')), 'tool': {'simulated': True, 'label': '操作者标记为模拟依赖测试'} if body.get('simulate_tool') else None,
               'materials': deepcopy(case['materials'] if case and 'materials' in case else body.get('materials') or []), 'real_knowledge': bool(body.get('real_knowledge')),
               'created_at': datetime.utcnow().isoformat(), 'note': '', 'production_write': False}
        row['time_base'] = next((m.get('created_at') for m in reversed(snap['messages']) if m.get('role') == 'user'), row['created_at'])
        if not isinstance(row['materials'], list) or len(row['materials']) > 20:
            raise TestError('模拟知识材料最多 20 段')
        self.runs[row['id']] = row
        try:
            self.save()
        except Exception:
            self.runs.pop(row['id'], None)
            raise
        task = asyncio.create_task(self._run(row))
        self._tasks.add(task)
        self._run_tasks[row['id']] = task
        task.add_done_callback(self._tasks.discard)
        task.add_done_callback(lambda _: self._run_tasks.pop(row['id'],None))
        return self._public(row)

    async def _run(self, row):
        started = time.monotonic()
        row['status'] = 'running'
        try:
            payload = deepcopy(row)
            def persist_facts(partial):
                # The callback is process-local, never serialized or supplied by
                # a client. Source invalidation is a write/read lifecycle barrier.
                if self._revoke(row):
                    self.save()
                    raise TestError('来源已撤销，测试终止')
                row.update(deepcopy(partial))
                try: self.save()
                except Exception:
                    row['facts_persistence_failed'] = True
                    raise
            payload['_persist_facts'] = persist_facts
            result = await asyncio.wait_for(self._executor(payload), row['config']['test_budget']['timeout_seconds'])
            row.update(result)
            row['status'] = 'done' if not result.get('error') else 'failed'
            assertion = row['assertions']
            from .test_assertions import evaluate_assertions
            checks = evaluate_assertions(row,assertion)
            row['assertion_results'] = checks
            row['passed'] = bool(checks) and all(checks.values()) and (row['status'] == 'done' or 'error' in assertion) and not row.get('simulated')
        except asyncio.CancelledError:
            row.update(status='cancelled', error='测试已取消', passed=False)
        except asyncio.TimeoutError:
            row.update(status='failed', error='测试超出总截止', passed=False)
        except Exception as exc:
            row.update(status='failed', error=str(exc)[:500], passed=False)
        if row.get('facts_persistence_failed'):
            row.update(status='failed', error='测试实际事实写入失败', passed=False)
        row['elapsed_ms'] = int((time.monotonic() - started) * 1000)
        row['finished_at'] = datetime.utcnow().isoformat()
        self._revoke(row)
        try:
            self.save()
        except Exception:
            # 不得将未持久保存的运行用作发布证据。
            row.update(status='failed', passed=False, error='测试结果写入失败')

    def cancel(self, run_id):
        task = self._run_tasks.get(run_id)
        if task and not task.done():
            row = self.runs[run_id]
            if row.get('status') == 'queued':
                row.update(status='cancelled', error='测试已取消', passed=False,
                           finished_at=datetime.utcnow().isoformat())
                self.save()
            task.cancel()
            return True
        return False

    def get(self, run_id):
        row = self.runs.get(run_id)
        return self._public(row) if row else None

    def compare(self, left, right):
        a, b = self.get(left), self.get(right)
        if not a or not b:
            raise TestError('未找到测试')
        same = fingerprint([a.get('input'), a['snapshot'].get('hash')]) == fingerprint([b.get('input'), b['snapshot'].get('hash')])
        from .usage_query import summarize_usage, test_usage_sources
        a['actual_usage'] = summarize_usage(test_usage_sources([a]),domain='test')
        b['actual_usage'] = summarize_usage(test_usage_sources([b]),domain='test')
        return {'same_config':a.get('config_hash')==b.get('config_hash'),
                'same_materials':fingerprint(a.get('materials'))==fingerprint(b.get('materials')),
                'same_source': same, 'difference': [] if same else ['来源内容已变化'],
                'same_input': a.get('input') == b.get('input'), 'same_time_base': a.get('time_base') == b.get('time_base'), 'left': a, 'right': b,
                'output_changed': a.get('output') != b.get('output')}

    def mark_stale(self, current_rev):
        for row in self.runs.values():
            if row['against_rev'] != current_rev:
                row.update(stale=True, note='针对旧修订')
        self.save()

    def invalidate(self, conv_id):
        for row in self.runs.values():
            if row.get('source_conv') == conv_id:
                self._redact(row, '来源已删除')
        self.save()

    def gate(self, rev, package=None, previous=None):
        from .test_assertions import evaluate_assertions,observed_evidence,observed_slots,protocol_profiles,required_profiles
        critical = [c for c in self.cases.values() if c.get('critical')]
        if not critical:
            return '关键用例尚未配置，不能发布', []
        plan = None
        if package is not None and previous is not None:
            from .config_test_plan import build_plan
            plan = build_plan(self, package, previous)
            critical = plan['cases']
        def qualified(r,case):
            if r.get('purpose') == 'config_suite' and plan and r.get('plan_id') != plan['plan_id']:return False
            if r.get('purpose') == 'config_preview':return False
            if r.get('case_id')!=case['id'] or r.get('case_version')!=case['version']:return False
            if r.get('assertions')!=case['assertions'] or r.get('input')!=case['input']:return False
            if r.get('slot')!=case['slot'] or r.get('mode')!=case['mode']:return False
            if 'materials' in case and fingerprint(r.get('materials') or [])!=fingerprint(case['materials']):return False
            if 'messages' in case and fingerprint((r.get('snapshot') or {}).get('messages'))!=fingerprint(case['messages']):return False
            if not r.get('passed') or r.get('stale') or r.get('against_rev')!=rev or (r.get('config') or {}).get('draft_rev')!=rev:return False
            if package is not None and r.get('config_hash')!=fingerprint(package):return False
            if self._revoke(r):
                self.save()
                return False
            checks=evaluate_assertions(r,case['assertions'])
            return bool(checks) and all(checks.values()) and observed_evidence(r)
        valid = [r for r in self.runs.values() if any(qualified(r,c) for c in critical)]
        if package is not None and previous is not None:
            profiles={p for r in valid for p in protocol_profiles(r)}
            missing=required_profiles(package,previous)-profiles
            if missing:return '关键用例未覆盖本期协议：'+'、'.join(sorted(missing)),[]
            from .prompts import list_slots
            old = {r['id']: r['text'] for r in list_slots(previous.get('prompts')) if r['connected']}
            new = {r['id']: r['text'] for r in list_slots(package.get('prompts')) if r['connected']}
            required = {k for k in new if new[k] != old[k]}
            for key, slot in (('system_prompt', 'generate'), ('recall_k', 'retrieve'), ('rerank_n', 'rerank'),
                              ('history_recovery', 'recall'), ('recall_budget', 'recall')):
                if package.get(key) != previous.get(key):
                    # 停用追溯也是可观察的链路行为，不能强迫停用后再调用追溯。
                    required.add('chain' if key in ('history_recovery', 'recall_budget') and package.get('history_recovery') is False else slot)
            for pool in ('ack', 'scope'):
                if (package.get('pools') or {}).get(pool) != (previous.get('pools') or {}).get(pool):
                    required.add(pool + '_pool')
            covered = {slot for row in valid for slot in observed_slots(row)}
            if not required.issubset(covered):
                return '关键用例未覆盖受影响职责：' + '、'.join(sorted(required - covered)), []
        warnings = []
        # Original critical cases and all automatically selected fixed cases keep
        # the same exact-revision, immutable-assertion and actual-evidence checks.
        cases = {**self.cases, **{c['id']: c for c in critical}}
        for case in cases.values():
            hit = any(qualified(r,case) for r in self.runs.values())
            if case['critical'] and not hit:
                return f"关键用例 {case['title']} 尚未在修订 {rev} 通过", []
            if not case['critical'] and not hit:
                warnings.append('非关键项未覆盖：' + case['title'])
        return None, warnings

    def _copy_source(self, conv_id, selected):
        live = self._sources(conv_id) if self._sources else None
        if not live:
            raise TestError('来源不可用')
        messages = [json.loads(json.dumps(m, default=str)) for m in live.get('messages') or [] if m['id'] in selected]
        if {m['id'] for m in messages} != set(selected):
            raise TestError('选定消息已不可用')
        return {'messages': messages, 'hash': fingerprint(messages), 'owner': live.get('owner'),
                'hidden_at': live.get('hidden_at'), 'clear_seq': live.get('clear_seq', 0), 'source_type': 'controlled_snapshot'}

    def _redact(self, row, note):
        row.update(snapshot={'messages': [], 'hash': '', 'void': note}, input='', materials=[],
                   output='', error=None, events=[], rendered=[], result={}, execution_facts={}, note=note, passed=False, assertions={})
        # 配置不含来源原文，可保留精确修订；所有测试输入/输出副本都被撤销。

    def _revoke(self, row):
        if not row.get('source_conv') or not self._sources:
            return False
        snap = row['snapshot']
        if snap.get('void'):
            # A still-running executor may return its earlier copied result.
            # Reapply the barrier rather than letting that result restore facts.
            self._redact(row, snap['void'])
            return True
        live = self._sources(row['source_conv'])
        note = None
        if not live:
            note = '来源已不可用'
        elif live.get('hidden_at') != snap.get('hidden_at'):
            note = '来源已隐藏'
        elif live.get('clear_seq', 0) != snap.get('clear_seq', 0):
            note = '来源已清空'
        else:
            selected={m['id'] for m in snap.get('messages') or []}
            messages=[json.loads(json.dumps(m,default=str)) for m in live.get('messages') or [] if m['id'] in selected]
            if {m['id'] for m in messages}!=selected or fingerprint(messages)!=snap.get('hash'):
                note='选定来源已变化'
        if note:
            self._redact(row, note)
            return True
        return False

    def _public(self, row):
        if self._revoke(row):
            self.save()
        return deepcopy(row)


def _budget_ready(cfg):
    budget = cfg.get('recall_budget') or {}
    return cfg.get('history_recovery') is not False and all(isinstance(budget.get(k), int) and budget[k] > 0 for k in ('calls', 'steps', 'parallel', 'tokens'))
