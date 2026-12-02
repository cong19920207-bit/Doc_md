"""Merge proposals on original code-point ranges; apply exactly one alternative per overlap."""
import re

from .correction_match import edits, fold, permitted

def merge(raw, model, scanned):
    hits, protected, references = scanned
    proposals = []
    def add(start, end, value, rule=None):
        original = raw[start:end]
        # A provider may include the quantity or surrounding words in a B interpretation.
        # Reduce an equivalent expansion to the exact occurrence before overlap grouping.
        for b in re.finditer(r'[BbＢｂ]', original):
            if value == original[:b.start()] + '金币' + original[b.end():]:
                start, end, value = start + b.start(), start + b.end(), '金币'
                break
        semantic = fold(raw[start:end]) == 'b' and value == '金币'
        if not semantic and re.search(r'[BbＢｂ]', original):
            # A word correction cannot erase a literal B or smuggle in a currency interpretation.
            if re.findall(r'[BbＢｂ]', original) != re.findall(r'[BbＢｂ]', value) or (
                    '金币' in value and '金币' not in original):
                return
        if not rule and ''.join(value.split()) == ''.join(original.split()):
            return
        if not semantic and re.search(r'[BbＢｂ]', original) and original != value:
            # A copied currency unit in unchanged context is independently selectable.
            changes = edits(original, value)
            a, _, c, _ = changes[0]
            _, b, _, d = changes[-1]
            if re.search(r'[BbＢｂ]', original[b:]):
                end, value = start + b, value[:d]
            if re.search(r'[BbＢｂ]', original[:a]):
                start, value = start + a, value[c:]
        if value == raw[start:end] or not permitted(raw, start, end, value, protected, semantic):
            return
        proposals.append((start, end, value, semantic, rule))

    for start, end, value in model:
        add(start, end, value)
    retained = []
    for (start, end), group in sorted(hits.items()):
        ranked = sorted(group, key=lambda h: (-h['priority'], h['term_id'], str(h['rule_id'])))
        keeps = [h for h in ranked if h['action'] == 'keep' and not h.get('query_alias')]
        if keeps:
            retained.append(dict(start_cp=start, end_cp=end, original=raw[start:end], action='keep',
                                 reason=keeps[0]['reason'], candidates=[], matches=ranked))
        for hit in ranked:
            if hit['action'] != 'keep' or hit.get('query_alias'):
                add(start, end, hit['text'], hit)

    groups = []
    for order, proposal in sorted(enumerate(proposals), key=lambda pair: pair[1][:2]):
        start, end = proposal[:2]
        if not groups or start >= groups[-1][1]:
            groups.append([start, end, []])
        group = groups[-1]
        group[1] = max(group[1], end)
        group[2].append((order, proposal))

    spans = []
    for left, right, items in groups:
        original = raw[left:right]
        choices = {}
        matches = []
        automatic = False
        for _, (start, end, value, semantic, rule) in sorted(items):
            before, after = raw[left:start], raw[end:right]
            execution = before + value + after
            text = original if semantic else execution
            choice = choices.setdefault((text, execution), dict(text=text, feature_ids=[]))
            if semantic:
                choice.update(query_text=execution, label='按金币理解')
            if rule:
                matches.append(rule)
                choice.setdefault('lexicon_term_id', rule['term_id'])
                choice['feature_ids'] = list(dict.fromkeys(choice['feature_ids'] + rule['feature_ids']))
                automatic |= rule['action'] == 'auto'
        candidates = list(choices.values())
        for choice in candidates:
            choice['changes'] = [[c, d] for _, _, c, d in edits(original, choice['text']) if c < d]
        action = 'auto' if automatic and len(candidates) == 1 else 'suggest'
        spans.append(dict(start_cp=left, end_cp=right, original=original, action=action, candidates=candidates,
                          reason='已审核精确规则' if action == 'auto' else '待逐处确认', matches=matches))

    # Keep literal facts for audit, without introducing duplicate/overlapping slices into the revision.
    for item in sorted(retained, key=lambda s: (s['start_cp'], -s['end_cp'])):
        if not any(s['start_cp'] < item['end_cp'] and item['start_cp'] < s['end_cp'] for s in spans):
            spans.append(item)
    spans.sort(key=lambda s: s['start_cp'])
    preview = raw
    for span in reversed(spans):
        if span['action'] == 'auto':
            preview = preview[:span['start_cp']] + span['candidates'][0]['text'] + preview[span['end_cp']:]
    return dict(spans=spans, preview=preview, history_refs=references)
