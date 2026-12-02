"""Resolve declined suggestions against their own frozen positions before knowledge retrieval."""
import re


def _resolved_fragment(span, decision):
    if decision.get('action') == 'protected':
        return span.get('query_alias')
    if decision.get('action') in ('selected', 'auto'):
        return next((c.get('query_text', c['text']) for c in span['candidates'] if c['term_id'] == decision.get('term_id')), None)
    return None


def execution_text(binding):
    """Expand confirmed currency meanings only for QA. Keep the saved user wording and revision intact."""
    if binding['source'] == 'edit' or not any(s.get('query_alias') or any(
            c.get('query_text') for c in s.get('candidates', [])) for s in binding['spans']):
        return binding['effective_text']
    parts = []
    pos = 0
    for decision in binding['decisions']:
        span = binding['spans'][decision['ordinal']]
        parts.extend((binding['raw_text'][pos:span['start_cp']], _resolved_fragment(span, decision) or span['original']))
        pos = span['end_cp']
    return ''.join(parts) + binding['raw_text'][pos:]


def frozen_scope(binding):
    if not binding:
        return None
    raw=binding["raw_text"]
    spans=binding["spans"]
    decisions={d["ordinal"]:d for d in binding["decisions"]}
    protected=[]
    for i,span in enumerate(spans):
        decision=decisions.get(i,{})
        if decision.get("action") in ("skipped","kept","edited") and span["action"] in ("auto","suggest") and span.get("candidates"):
            protected.append(span)
    v2 = binding.get("detection", {}).get("version") == 2
    selected_unlisted = any(d.get("action") == "selected" and any(
        c["term_id"] == d.get("term_id") and not c.get("lexicon_term_id")
        for c in spans[i]["candidates"]) for i, d in decisions.items())
    preserve_choices = v2 and (selected_unlisted or re.search(r"[BbＢｂ]", raw))
    if not protected and not preserve_choices and binding["source"]!="edit":
        return None
    # Resolve choices into their original clauses before splitting. Equal-looking terms in different
    # clauses can therefore remain literal in one task and name a business feature in another.
    clauses=[]
    for match in re.finditer(r"[^，,。！？?!；;\n]+", raw):
        value=match.group()
        for ordinal in reversed(range(len(spans))):
            span=spans[ordinal]
            d=decisions.get(ordinal,{})
            if not (match.start()<=span['start_cp']<span['end_cp']<=match.end()):
                continue
            fragment = _resolved_fragment(span, d)
            if fragment:
                start,end=span['start_cp']-match.start(),span['end_cp']-match.start()
                value=value[:start]+fragment+value[end:]
        clauses.append(value)
    if binding["source"]=="edit":
        clauses=re.findall(r"[^，,。！？?!；;\n]+",binding["effective_text"])
    return {'text':execution_text(binding),'clauses':clauses,'protected':protected}


def protect_tasks(prep,scope):
    """Give an unambiguous task its authorized wording. Ask for clarification on a partial, unmappable scope."""
    if not scope:
        return True
    tasks=prep["tasks"]
    ready=[t for t in tasks if t["check"]=="ready"]
    if not ready:
        return True
    full=len(ready)==len(tasks) and not prep.get("excluded")
    for task in ready:
        goal=task["goal"].strip()
        if goal and any(goal==clause.strip() for clause in scope['clauses']):
            bound=goal
        elif len(tasks)==1 and full:
            bound=scope['text']
        else:
            # A VIP level, differing question object, or verbatim subquestion can identify the intended clause.
            markers=set(re.findall(r'VIP\s*\d+|等级\s*\d+|\d+级',goal,re.I))
            mapped=[c for c in scope['clauses'] if c in goal or (markers and all(m in c for m in markers))]
            if len(mapped)!=1:
                return False
            bound=mapped[0]
        task['goal']=bound
        # Model-authored qualifiers may silently reintroduce the rejected sense. The complete frozen
        # clause already contains the user's constraints. Outside history dependencies keep their own identity.
        task['scope'] = task['scope'] if task['scope'] in bound else ''
        task['constraints'] = [value for value in task['constraints'] if value in bound]
        target=task.get('target') or {}
        if target.get('kind')=='current_input' and target.get('text') not in bound:
            return False
    constraint = prep.get('response_constraint', '')
    if any(c.get('query_text', c['text']) in constraint and c.get('query_text', c['text']) not in scope['text']
           for span in scope['protected'] for c in span['candidates']):
        prep['response_constraint'] = ''
    return True


def protect_rewrite(rewrite,scope,effective):
    if not scope or rewrite.get('status','ready')!='ready':
        return rewrite
    # Preserve punctuation/positions from the selected task clauses for every downstream consumer.
    filtered=list(rewrite.get('named_feature_ids') or [])
    for span in scope['protected']:
        for candidate in span['candidates']:
            if candidate.get('query_text', candidate['text']) not in effective:
                denied=set(candidate.get('feature_ids') or [candidate.get('lexicon_term_id', candidate['term_id'])])
                filtered=[key for key in filtered if key not in denied]
    guarded=dict(rewrite,rewrite_query=effective,named_feature_ids=filtered)
    if any(c.get('query_text', c['text']) in (guarded.get('response_constraint') or '') and c.get('query_text', c['text']) not in effective
           for span in scope['protected'] for c in span['candidates']):
        guarded['response_constraint'] = ''
    if 'standalone_query' in guarded:
        guarded['standalone_query']=effective
    return guarded
