"""Opt-in A/C experiment. Default production Pipeline remains unchanged.

One instance belongs to one execution; task plans are validated again at retrieval.
Trace task membership describes retrieval provenance, never semantic sufficiency.
"""
from copy import deepcopy
import json

from . import settings
from .aliases import collection_for, filter_named_ids
from .effective_input import scoped_original
from .pipeline import (Pipeline, RewriteInvalid, block_key, fill_block_content,
                       build_rewrite_user, parse_rewrite_v3)
from .prompts import slot_text


def validate_task_queries(rows, task_ids):
    if not isinstance(rows, list):
        raise RewriteInvalid('task_queries:not_list')
    result = []
    for row in rows:
        if (not isinstance(row, dict) or row.get('task_id') not in task_ids
                or any(r['task_id'] == row.get('task_id') for r in result)
                or not isinstance(row.get('query'), str) or not row['query'].strip()
                or len(row['query']) > 4000):
            raise RewriteInvalid('task_queries:invalid_task_or_query')
        named = row.get('named_feature_ids')
        if not isinstance(named, list) or any(not isinstance(x, str) for x in named):
            raise RewriteInvalid('task_queries:features')
        filtered = filter_named_ids(named)
        if set(filtered) != set(named):
            raise RewriteInvalid('task_queries:unknown_feature')
        result.append(dict(task_id=row['task_id'], query=row['query'].strip(), named_feature_ids=filtered))
    if {r['task_id'] for r in result} != set(task_ids):
        raise RewriteInvalid('task_queries:scope_mismatch')
    return result


class ObservedPipeline(Pipeline):
    """Observe A without changing its query, candidate, or ranking behavior."""
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.trace = {}

    async def retrieve(self, *args, **kwargs):
        result = await super().retrieve(*args, **kwargs)
        self.trace['retrieval'] = deepcopy(result)
        return result

    async def rerank(self, *args, **kwargs):
        result = await super().rerank(*args, **kwargs)
        self.trace['selected'] = deepcopy(result)
        return result


class TaskRetrievalPipeline(Pipeline):
    def __init__(self, *args, local_n=16, max_candidates=512, **kwargs):
        super().__init__(*args, **kwargs)
        self.local_n = max(1, local_n)
        self.max_candidates = max(1, max_candidates)
        self.task_queries = []
        self.trace = {}

    async def rewrite(self, original, history, cfg):
        self.task_queries = []
        ids = list(cfg.get('_task_ids') or [])
        if len(ids) <= 1:
            result = await super().rewrite(original, history, cfg)
            if result['status'] == 'ready':
                self.task_queries = [dict(task_id=ids[0], query=result['rewrite_query'],
                                         named_feature_ids=result['named_feature_ids'])] if ids else []
            return result
        original = scoped_original(original, cfg)
        effective = cfg.get('_effective_input') or {}
        if cfg.get('_effective_input'):
            lines = [effective['history_text']] if effective.get('history_text') else []
        else:
            lines = [f"{h.get('role')}: {h.get('text')}" for h in history]
        user = build_rewrite_user(original, lines, task_brief=cfg.get('_task_brief'),
                                  original_question=cfg.get('_original_question'), task_ids=ids)
        addition = ('\n实验扩展：在原JSON中额外输出task_queries数组。ready时每个当前执行task_id恰好一项，'
                    '格式为{"task_id":"T1","query":"可独立检索的完整子问题","named_feature_ids":[]}。'
                    'query只覆盖对应任务，补全已确认的角色、条件、历史指代及核验对象，不猜未知事实；'
                    'named_feature_ids只包含该任务涉及的已有功能ID。整体standalone_query仍覆盖全部执行任务。'
                    'needs_context时task_queries必须为空数组。不要新增或省略执行任务。')
        raw = await self.models.rewrite([
            {'role': 'system', 'content': slot_text('rewriter', cfg) + addition},
            {'role': 'user', 'content': user}], temperature=float(cfg.get('temperature') or 0))
        result = parse_rewrite_v3(raw, ids)
        try:
            obj = json.loads(raw)
        except (ValueError, TypeError):
            raise RewriteInvalid('task_queries:not_json', raw)
        self.task_queries = validate_task_queries(obj.get('task_queries'), ids if result['status'] == 'ready' else [])
        self.trace['query_plan'] = deepcopy(self.task_queries)
        return result

    async def retrieve(self, original, rewrite_query, named_ids, cfg):
        ids = list(cfg.get('_task_ids') or [])
        plan = validate_task_queries(self.task_queries, ids)
        self.trace['scope'] = ids
        self.trace['task_queries'] = deepcopy(plan)
        self.trace['local'] = []
        self.trace['task_raw'] = {}
        if len(plan) <= 1:
            result = await super().retrieve(original, rewrite_query, named_ids, cfg)
            self.trace['single_task_passthrough'] = True
            self.trace['retrieval'] = deepcopy(result)
            return result
        # Keep the existing holistic lane for relational evidence and feature routing.
        whole = await super().retrieve(original, rewrite_query, named_ids, cfg)
        vectors = await self.models.embed([q['query'] for q in plan])
        if len(vectors) != len(plan):
            raise RewriteInvalid('task_queries:embedding_count')
        by_key = {block_key(b): b for b in whole['candidates']}
        for row, vector in zip(plan, vectors):
            named = row['named_feature_ids']
            hits = []
            for fid in named or [None]:
                hits.extend(self.store.hybrid_search(row['query'], vector,
                    int(cfg.get('recall_k') or settings.DEFAULT_K),
                    collections=[collection_for(fid)] if fid else [settings.COLLECTION_CLIENT, settings.COLLECTION_ADMIN],
                    feature_id=fid))
            unique = {block_key(b): b for b in hits}
            self.trace['task_raw'][row['task_id']] = list(unique.values())
            by_key.update(unique)
        # A bounded experiment fails visibly instead of silently truncating a task.
        if len(by_key) > self.max_candidates:
            raise RewriteInvalid('task_queries:candidate_budget')
        self.trace['whole_candidates'] = deepcopy(whole['candidates'])
        result = dict(whole, mode='task_multi', candidates=list(by_key.values()))
        self.trace['retrieval'] = deepcopy(result)
        return result

    async def rerank(self, rewrite_query, candidates, named_ids, prev_blocks, same_topic, cfg):
        if self.trace.get('single_task_passthrough'):
            selected = await super().rerank(rewrite_query, candidates, named_ids, prev_blocks, same_topic, cfg)
            self.trace['selected'] = deepcopy(selected)
            return selected
        if self.trace.get('scope') is not None and set(self.trace['scope']) != set(cfg.get('_task_ids') or []):
            raise RewriteInvalid('task_queries:scope_changed')
        pool = {}
        def absorb(b):
            filled = fill_block_content(b, self.store)
            if filled and block_key(filled) != '::': pool.setdefault(block_key(filled), filled)
        memberships = {}
        for row in self.task_queries:
            raw = self.trace.get('task_raw', {}).get(row['task_id'], [])
            filled = [b for b in (fill_block_content(b, self.store) for b in raw) if b]
            order = await self.models.rerank(row['query'], [b['content'][:4000] for b in filled],
                                            min(self.local_n, len(filled))) if filled else []
            kept = [filled[i] for i in dict.fromkeys(order) if 0 <= i < len(filled)]
            memberships[row['task_id']] = [block_key(b) for b in kept]
            self.trace.setdefault('local', []).append(dict(task_id=row['task_id'], candidates=deepcopy(filled), kept=deepcopy(kept)))
            for b in kept: absorb(b)
        for b in self.trace.get('whole_candidates', []): absorb(b)
        if same_topic:
            for b in prev_blocks or []: absorb(b)
        self.trace['final_task_candidates'] = memberships
        if not pool:
            self.trace['selected'] = []
            return []
        if len(pool) > self.max_candidates: raise RewriteInvalid('task_queries:candidate_budget')
        blocks = list(pool.values())
        order = await self.models.rerank(rewrite_query, [b['content'][:4000] for b in blocks], len(blocks))
        ordered = [blocks[i] for i in dict.fromkeys(order) if 0 <= i < len(blocks)]
        limit = max(int(cfg.get('rerank_n') or settings.DEFAULT_N), len(named_ids) if len(named_ids) >= 2 else 0)
        picked = {}
        def add(b):
            if len(picked) < limit: picked.setdefault(block_key(b), b)
        if len(named_ids) >= 2:
            for fid in named_ids:
                match = next((b for b in ordered if b.get('feature_id') == fid), None)
                if match: add(match)
        for tid, keys in memberships.items():
            if not set(keys) & set(picked):
                match = next((b for b in ordered if block_key(b) in keys), None)
                if match: add(match)
        for b in ordered: add(b)
        self.trace['global_order'] = [block_key(b) for b in ordered]
        self.trace['uncovered_tasks'] = [tid for tid, keys in memberships.items() if not set(keys) & set(picked)]
        self.trace['selected'] = deepcopy(list(picked.values()))
        return list(picked.values())
