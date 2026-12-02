"""Independently reconcile the frozen labels, visible choices and actual consumer observations."""
import argparse
import ast
import json
from pathlib import Path
import re
import sys

SITE = Path(__file__).resolve().parents[2]
EXEC = SITE/'docs/design/duihua_jiucuo/execution'
OUT = EXEC/'evidence/v2'


def labels():
    tree=ast.parse((SITE/'kb-api/tests/test_coin_alias_scenarios.py').read_text())
    groups=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and n.targets[0].id=='SCENARIOS')
    marked=[raw for group in groups.values() for raw in group]
    words=(SITE/'feature-interaction/tests/correction-unlisted-targets.cjs').read_text().split('const cases = [',1)[1].split('\n];',1)[0]
    specs={}
    for i,marked_raw in enumerate(marked,1):
        raw=marked_raw.replace('〔','').replace('〕','')
        positions=[len(marked_raw[:m.start()].replace('〔','').replace('〕','')) for m in re.finditer('〔[BbＢｂ]〕',marked_raw)]
        specs['B%02d'%i]=(raw,[(p,p+1,'金币',False) for p in positions])
    for i,line in enumerate((l for l in words.splitlines() if 'raw:' in l),1):
        raw=re.search("raw:'([^']+)'",line)[1]
        pairs=ast.literal_eval(re.search(r'pairs:(\[\[.*?\]\])',line)[1])
        if i==11:pairs.append(['冲直','充值'])
        if i==13:pairs.append(['VIP体验卷','VIP体验券'])
        specs['W%02d'%i]=(raw,[(raw.index(a),raw.index(a)+len(a),b,a=='VIP体验卷') for a,b in pairs])
    assert list(specs)==[m[0] for m in re.findall(r'^- \*\*([BW]\d+)\*\*　(.+)$',(EXEC/'纠错顺序实测-69条原句清单.md').read_text(),re.M)]
    assert len(specs)==69 and sum(not auto for _,ts in specs.values() for *_,auto in ts)==56
    return specs


def score(row,raw,targets):
    assert row['raw']==raw and row['card']['raw_text']==raw
    card=row['card']
    visible={item['ordinal']:item for item in row['cards']}
    letters=row['id'].startswith('B')
    selectable=set()
    extras=[]
    position_rows=[]
    for s in card['spans']:
        if s['action']=='keep':continue
        i,left,right=s['ordinal'],s['start_cp'],s['end_cp']
        assert s['original']==raw[left:right]
        observed=visible[i]
        labels=observed['visible'][:-1] if s['action']=='suggest' else [observed['chosen']]
        if s['action']=='suggest':assert observed['visible'][-1]=='保留原文'
        for label in labels:
            semantic=label=='按金币理解'
            whole=raw[:left]+('金币' if semantic else label)+raw[right:]
            matched=next((a for a,b,value,auto in targets if (not auto or s['action']=='auto')
                          and (not letters or semantic) and whole==raw[:a]+value+raw[b:]),None)
            if matched is not None:
                selectable.add(matched)
            elif s['action']=='suggest' and (not letters or semantic):
                extras.append([left,right,label])
            position_rows.append(dict(start=left,end=right,option=label,target_start=matched))
    facts=row['facts']; revision,=facts['revisions']; job,=facts['executions']
    assert card['input_id']==facts['input_id'] and job['input_revision_id']==revision['input_revision_id']
    assert [m['content'] for m in facts['messages'] if m['role']=='user']==[raw] and row['userEcho']==raw
    text=meaning=raw
    for i,s in reversed(list(enumerate(card['spans']))):
        if s['action']=='keep':continue
        chosen=visible[i]['chosen']
        d=next(d for d in revision['decisions'] if d['ordinal']==i)
        if chosen=='保留原文':
            assert d['action']=='kept'
            continue
        c=next(c for c in s['candidates'] if c['term_id']==d['term_id'])
        assert (c.get('label') or c['text'])==chosen
        l,r=s['start_cp'],s['end_cp']
        text=text[:l]+c['text']+text[r:]
        meaning=meaning[:l]+('金币' if chosen=='按金币理解' else c['text'])+meaning[r:]
    assert text==revision['effective_text']==row['expectedText']
    if 'preview' in row:assert row['preview']==text
    route=[c['query'] for c in facts['calls'] if c['stage']=='router' and c['exec_id']==job['exec_id']]
    assert route==[meaning] and meaning==row['expectedMeaning']
    retrieved=[c for c in facts['calls'] if c['stage']=='retrieval' and c['exec_id']==job['exec_id']]
    assert bool(retrieved)==(job['facts']['retrieval']['state']=='sent')
    terminal=row['terminal'];review=[]
    if retrieved:
        for obs in retrieved:
            assert obs['query_text']==obs['effective_text']+'\n'+obs['rewrite_query']
            if not all(meaning in obs[k] for k in ('effective_text','rewrite_query')):
                review.append([obs['effective_text'],obs['rewrite_query']])
    return dict(id=row['id'],raw=raw,input_id=card['input_id'],revision=revision['input_revision_id'],execution=job['exec_id'],
                position_options=position_rows,targets=[dict(start=a,end=b,expected=v,auto=auto,reached=a in selectable) for a,b,v,auto in targets],
                correct=sum(a in selectable for a,_,_,auto in targets if not auto),reachable=len(selectable)==len(targets),
                extra=extras,final_text=text,route_input=meaning,retrieval=[c['query_text'] for c in retrieved],
                review_retrieval=review,terminal=terminal)


def replay_impact(live):
    # Use the recorded provider output and the complete observed lexicon scan from that input.
    sys.path.insert(0,str(SITE/'kb-api'))
    from app.correction_merge import merge
    from app.correction_model import parse
    def comparable(spans):
        return [[s['start_cp'],s['end_cp'],s['original'],s['action'],
                 [{k:v for k,v in c.items() if k!='term_id'} for c in s['candidates']]] for s in spans]
    impact={}
    for row in live['rows']:
        calls=row['facts']['calls']
        checked=next(c for c in calls if c['stage']=='lexicon')
        content=next((c['content'] for c in calls if c['stage']=='correction_output'),None)
        try:
            suggestions=parse(row['raw'],content)
        except (ValueError,TypeError):
            suggestions=[]
        scanned=({(a,b):hits for a,b,hits in checked['hits']},checked['protected'],[])
        before=comparable(row['facts']['spans'])
        after=comparable(merge(row['raw'],suggestions,scanned)['spans'])
        impact[row['id']]={'unchanged':before==after}
        if before!=after:
            impact[row['id']].update(before=before,after=after)
    (OUT/'合并修正影响复核.json').write_text(json.dumps(impact,ensure_ascii=False,indent=2)+'\n')
    return impact


def merge_original_supplement(live, raw):
    impact=replay_impact(live)
    affected=[k for k,v in impact.items() if not v['unchanged']]
    supplement=json.loads((OUT/('live-'+'-'.join(affected)+'.json')).read_text())
    assert set(affected)=={r['id'] for r in supplement['rows']}
    assert supplement['environment']['prompt']==live['environment']['prompt']
    assert supplement['environment']['vocabulary_sha256']==live['environment']['vocabulary_sha256']
    assert supplement['environment']['briefs']==live['environment']['briefs']
    raw.update({r['id']:r for r in supplement['rows']})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--batch', type=Path, help='Score one independent complete live.json and save beside it.')
    parser.add_argument('--resumed-row', type=Path, help='Read the same execution after the browser observation timed out.')
    args = parser.parse_args()
    batch = args.batch
    output = batch.parent if batch else OUT
    cases=labels()
    live=json.loads((batch or OUT/'live.json').read_text())
    assert live.get('finished') and len(live['rows']) == len(cases)
    raw={r['id']:r for r in live['rows']}
    if not batch:
        merge_original_supplement(live, raw)
    if args.resumed_row:
        resumed = json.loads(args.resumed_row.read_text())
        row = raw[resumed['id']]
        assert row['error']=='未读到执行终态' and row['conv']==resumed['conv']
        assert row['card']['input_id']==resumed['input_id']==resumed['facts']['input_id']
        assert len(row['facts']['executions'])==len(resumed['facts']['executions'])==1
        for key in ('exec_id','input_revision_id','user_msg_id','round_id'):
            assert row['facts']['executions'][0][key]==resumed['facts']['executions'][0][key]
        assert resumed['terminal']['status'] in ('completed','failed','interrupted')
        row.update({k:resumed[k] for k in ('terminal','userEcho','facts')})
    assert raw.keys()==cases.keys()
    rows=[score(raw[id],*expected) for id,expected in cases.items()]
    metrics=[sum(r['correct'] for r in rows),sum(r['reachable'] for r in rows),
             sum(r['reachable'] and not r['extra'] for r in rows),sum(len(r['extra']) for r in rows)]
    required=[53,66,61,7]
    metric_pass=[actual>=limit for actual,limit in zip(metrics[:3],required[:3])]+[metrics[3]<=required[3]]
    result=dict(metrics=metrics,thresholds=required,metric_pass=metric_pass,
                admitted=len(rows),retrieved=sum(bool(r['retrieval']) for r in rows),
                failed_before_retrieval=[r['id'] for r in rows if r['terminal']['status']!='completed' and not r['retrieval']],
                rows=rows)
    (output/'AC10-逐句核对.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print('metrics',metrics)
    for r in rows:
        if r['review_retrieval'] or r['terminal']['status']!='completed':
            print(r['id'],r['terminal'],r['route_input'],r['review_retrieval'])


if __name__=='__main__':
    main()
