"""Restore v1.3 snapshots through v2 ownership, decision, admission and regeneration."""
import json
import os
from pathlib import Path
import sys
import time
from uuid import uuid4

import httpx
from app.correction_match import match
from app.correction_seed import first_draft
from app.question_inputs import QuestionInputs


def run(base, output):
    assert os.environ['MYSQL_DATABASE']=='correction_test_v2' and os.environ['MYSQL_HOST']=='127.0.0.1'
    assert httpx.URL(base).host=='127.0.0.1'
    client=httpx.Client(base_url=base,timeout=30)
    def post(url,data):
        result=client.post(url,json=data)
        result.raise_for_status()
        return result.json()
    def get(url):
        result=client.get(url)
        result.raise_for_status()
        return result.json()
    post('/api/kb/auth/login',dict(username='vip-test',password='synthetic-only'))
    assert get('/api/kb/acceptance/v2-environment')['mode']=='controlled'
    account='m8-synthetic-vip'
    store=QuestionInputs()
    quote='他说“充了100B”，我自己充了20B'
    records=[]
    for waiting in (True,False):
        conv=post('/api/kb/conversations',dict(title='旧卡兼容'))['id']
        raw=quote+('，VIP8需要虫子多少美金' if waiting else '')
        spans=match(raw,first_draft().model_dump())['spans']
        assert [s['start_cp'] for s in spans if s.get('query_alias')]==[quote.rindex('B')]
        ident=store.receive(account,conv,uuid4().hex,raw,detection={'mode':'active','release_id':'v1-fixture'},spans=spans)
        with store.owned(account,conv,ident) as (cur,row,_):
            if waiting:
                cur.execute("UPDATE kb_qa_inputs SET state='waiting',wait_started_at=NOW(6),expires_at=NOW(6)+INTERVAL 8 HOUR WHERE input_id=%s",(ident,))
            else:
                store.finalize(cur,ident,raw,'original','system',[dict(ordinal=i,action='protected',term_id=None) for i in range(len(spans))],'auto-finalize')
        url='/api/kb/conversations/'+conv+'/inputs/'+ident
        before=get(url)
        def await_job(eid):
            deadline=time.monotonic()+150
            while time.monotonic()<deadline:
                facts=get('/api/kb/acceptance/v2/'+conv+'/'+ident)
                if any(j['exec_id']==eid and j['status'] in ('completed','failed','interrupted') for j in facts['executions']):
                    return facts
                time.sleep(.4)
            raise AssertionError('missing terminal execution')
        if not waiting:
            revision=before['revision']['input_revision_id']
            first=post(url+'/accept',dict(input_revision_id=revision))['exec_id']
            await_job(first)
        release=post('/api/kb/acceptance/v2-condition',dict(content='[]',rules=[['隔离写法','另一个建议']]))
        restored=get(url)
        assert restored['spans']==before['spans'] and restored['revision']==before['revision']
        expected=raw.replace('20B','20金币').replace('虫子','充值')
        if waiting:
            target=next(s for s in before['spans'] if s['action']=='suggest')
            final=post(url+'/decision',dict(action_id='legacy',mode='confirm',choices={str(target['ordinal']):'recharge'}))
            revision=final['revision']['input_revision_id']
            eid=post(url+'/accept',dict(input_revision_id=revision))['exec_id']
            assert post(url+'/accept',dict(input_revision_id=revision))['exec_id']==eid
        else:
            logical=get('/api/kb/rounds/'+first)['logical_round_id']
            eid=post('/api/kb/ask',dict(op_type='refresh',conversation_id=conv,logical_round_id=logical,
                     client_request_id=uuid4().hex,input_protocol=1,query=raw))['exec_id']
        after=await_job(eid)
        assert len(after['revisions'])==1 and after['revisions'][0]['effective_text']==raw.replace('虫子','充值')
        assert all(j['input_revision_id']==revision for j in after['executions'])
        assert [m['content'] for m in after['messages'] if m['role']=='user']==[raw]
        assert not any(e['stage'] in ('correction','lexicon') for e in after['calls'])
        routes=[e for e in after['calls'] if e['stage']=='router']
        assert routes and all(e['query']==expected for e in routes)
        for e in after['calls']:
            if e['stage']=='retrieval':
                assert '100金币' not in e['query_text'] and '20B' not in e['query_text']
        assert len(after['executions'])==(1 if waiting else 2)
        records.append(dict(before=before,restored=restored,new_release=release,expected=expected,after=after))
        Path(output).write_text(json.dumps(records,ensure_ascii=False,indent=2))
    print('legacy waiting/admitted/regenerated verified')


if __name__=='__main__':
    run(*sys.argv[1:])
