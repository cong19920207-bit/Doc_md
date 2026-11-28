"""Isolated server-authored test runs. Summaries deliberately omit user-provided test text."""
from __future__ import annotations

from contextlib import closing
from datetime import datetime, timezone
import json
from uuid import uuid4

from .correction_match import is_coin_alias, match
from .correction_seed import COIN_ALIAS_CASES, fixed_examples


def trial_schema(db):
    db.execute('CREATE TABLE IF NOT EXISTS trials(id TEXT PRIMARY KEY, rev INTEGER NOT NULL, actor TEXT NOT NULL, '
               'mode TEXT NOT NULL, at TEXT NOT NULL, passed INTEGER NOT NULL, details TEXT NOT NULL)')


def summary(db, rev):
    row = db.execute("SELECT id,rev,mode,at,passed,details FROM trials WHERE rev=? AND mode='suite' "
                     "ORDER BY rowid DESC LIMIT 1", (rev,)).fetchone()
    if not row:
        return None
    cases = json.loads(row['details'])
    return {'run_id': row['id'], 'rev': rev, 'at': row['at'], 'passed': bool(row['passed']),
            'checks': [{'name': c['name'], 'passed': c['passed'], 'error': c.get('error')} for c in cases]}


def run(lexicon, rev, mode, actor, raw='', history=()):
    version = lexicon.view(rev)
    vocab = version['vocabulary']
    if rev == 0:
        raise ValueError('先保存词库草稿')
    if mode == 'free' and not raw.strip():
        raise ValueError('试用问句为空')
    cases = fixed_examples() if mode == 'suite' else [('自由试用',raw,None,None)]
    if mode == 'suite':
        for rule in vocab['rules']:
            if rule['enabled'] and rule['action']=='auto':
                target = next((t['text'] for t in vocab['terms'] if t['term_id']==rule['target']), '')
                for text in rule['positives']:
                    cases.append((rule['rule_id']+' 正例', text, [(rule['form'],'auto',target)], text.replace(rule['form'],target)))
                for text in rule['negatives']:
                    cases.append((rule['rule_id']+' 反例', text, [], text))
    scoped_cases = {}
    coin_positions = {}
    if mode == 'suite':
        terms = {t['term_id']: t for t in vocab['terms'] if t['enabled']}
        if any(r['enabled'] and r['target'] in terms and is_coin_alias(r, terms[r['target']]) for r in vocab['rules']):
            for name, text, position in COIN_ALIAS_CASES:
                coin_positions[name] = position
                cases.append((name, text, [], text))
        for rule in vocab['rules']:
            if not rule['enabled'] or rule['action']=='auto':
                continue
            for examples, expected_match, label in [(rule['positives'],True,'适用'),(rule['negatives'],False,'排除')]:
                for n, text in enumerate(examples, 1):
                    name = f"{rule['rule_id']} {label} {n}"
                    scoped_cases[name] = (rule['rule_id'], expected_match)
                    cases.append((name,text,None,None))
    tests = []
    for name, query, expected, preview in cases:
        item = {'name': name,'query': query,'expected': expected,'expected_preview': preview or query}
        try:
            result=match(query,vocab,conversation_id='synthetic',history=history if mode=='free' else [])
            actual=[(s['original'],s['action'],s['candidates'][0]['text']) for s in result['spans'] if s['action']!='keep']
            item.update(result=result, passed=(expected is None or
                        (actual==expected and result['preview']==(preview or query))))
            if name in coin_positions:
                start = coin_positions[name]
                aliases = [(s['start_cp'], s['end_cp'], s['query_alias']) for s in result['spans'] if s.get('query_alias')]
                item.update(expected_coin_position=start, passed=item['passed'] and aliases == [(start, start + 1, '金币')])
            if name in scoped_cases:
                key, wanted = scoped_cases[name]
                matched = any(h.get('rule_id')==key for s in result['spans'] for h in s['matches'])
                item.update(expected_rule=key,expected_match=wanted,passed=matched==wanted)
        except Exception as exc:
            item.update(passed=False,error=type(exc).__name__)
        tests.append(item)
    passed = not version['problems'] and all(c['passed'] for c in tests)
    ident = uuid4().hex
    at = datetime.now(timezone.utc).isoformat()
    with closing(lexicon.connect()) as db, db:
        db.execute('INSERT INTO trials VALUES(?,?,?,?,?,?,?)',
                   (ident,rev,actor,mode,at,int(passed),json.dumps(tests,ensure_ascii=False)))
    return {'run_id':ident,'rev':rev,'mode':mode,'passed':passed,'tests':tests,'at':at}


def detail(lexicon, ident, account):
    with closing(lexicon.connect()) as db:
        row=db.execute('SELECT * FROM trials WHERE id=?',(ident,)).fetchone()
    if not row or (row['actor'] != account['id'] and not account.get('is_super')):
        return None
    return {'run_id':ident,'actor':row['actor'],'at':row['at'],'rev':row['rev'],'mode':row['mode'],
            'passed':bool(row['passed']),'tests':json.loads(row['details'])}
