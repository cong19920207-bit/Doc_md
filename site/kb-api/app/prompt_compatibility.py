# -*- coding: utf-8 -*-
"""Explicit candidate-only Prompt/parser compatibility; no live activation.

Static identity proves declared pairing, never semantic model correctness. Actual
parsed outputs and exact-revision critical tests remain separate release gates.
"""
from copy import deepcopy
import hashlib
import json
from .prompts import slot_map, slot_text

AFFECTED = ('task_prep', 'rewriter', 'recall')


def digest(value):
    raw = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def contracts():
    from .tasks import TASK_PREP_VER
    from .pipeline import REWRITE_V3_VER
    from .history_binding import HISTORY_BINDING_VER
    from .recall import RECALL_VER
    return {'schemas': {'task_prep': TASK_PREP_VER, 'rewriter': REWRITE_V3_VER, 'recall': RECALL_VER},
            'consumers': {'effective_input': 'effective-input-v1', 'history_binding': HISTORY_BINDING_VER,
                          'task_check': 'task-check-v1', 'llm_requests': 'llm-requests-v1'}}


def protocol_bundle(body, origin=None):
    result = {'ver': 'prompt-protocol-bundle-v1', **contracts(),
              'prompt_sha256': {slot: digest(slot_text(slot, body)) for slot in AFFECTED}}
    if origin is not None:
        result['origin'] = deepcopy(origin)
    return result


def compatibility_error(body):
    """Limited affected-slot check. Old bodies stay readable; unsupported output
    templates may be saved for editing but cannot be labelled publishable."""
    bundle = body.get('protocol_bundle')
    if bundle is not None:
        if not isinstance(bundle, dict): return '协议包格式不正确'
        expected = protocol_bundle(body)
        for key in ('ver', 'schemas', 'consumers', 'prompt_sha256'):
            if bundle.get(key) != expected[key]:
                return '协议包与当前 Prompt/解析器不一致：' + key
    known = slot_map()
    for slot in AFFECTED:
        # Full registered structural template, rather than legacy keyword check.
        # Custom style may coexist. Real output still must pass the strict parser.
        if known[slot]['text']() not in slot_text(slot, body):
            return slot + ' 缺少当前完整协议模板；请形成保留正文的兼容候选并进行实际测试'
    return None


def freeze_candidate(body):
    """Freeze all resolved registered texts so a package cannot silently acquire
    different source defaults later. No historical package/record is rewritten."""
    frozen = deepcopy(body)
    frozen['prompts'] = {slot: slot_text(slot, body) for slot, row in slot_map().items() if row['connected']}
    prior = body.get('protocol_bundle') or {}
    frozen['protocol_bundle'] = protocol_bundle(frozen, prior.get('origin'))
    return frozen


def build_candidate(source):
    """Explicit upgrade helper, used on a copy, not a migration on load.
    Preserve custom bytes as a prefix; the trailing registered protocol controls
    structural output. Business/style text remains subject to actual tests."""
    candidate = deepcopy(source)
    candidate.pop('protocol_bundle', None)
    old_texts = {slot: slot_text(slot, source) for slot, row in slot_map().items() if row['connected']}
    texts = deepcopy(old_texts)
    for slot in AFFECTED:
        current = slot_map()[slot]['text']()
        if current not in texts[slot]:
            texts[slot] += ('\n\n【结构协议升级】保留以上业务术语与表达约束；输出结构及任务/历史关联以以下完整协议为准，'
                            '不得沿用旧缺省字段。此段不赋予旧历史内容业务权威。\n' + current)
    candidate['prompts'] = texts
    prior_origin = (source.get('protocol_bundle') or {}).get('origin')
    origin = prior_origin or {'package_id': source.get('_package_id'), 'draft_rev': source.get('draft_rev'),
                             'package_sha256': digest({k: v for k, v in source.items() if not k.startswith('_') and k != 'draft_rev'}),
                             'prompt_sha256': {k: digest(v) for k, v in old_texts.items()}}
    candidate['protocol_bundle'] = protocol_bundle(candidate, origin)
    return candidate
