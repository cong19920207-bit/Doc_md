"""Real MySQL input lifecycle with synthetic accounts and a released isolated lexicon."""
import os
from datetime import datetime,timedelta
from uuid import uuid4
from contextlib import contextmanager
from tests.test_auth_mysql_reliability import ObservedConnection

import pytest
from app import main, settings
from app.correction_lexicon import SaveDraft
from app.correction_seed import LONG,SHORT
from app.correction_trials import run
from app.correction_release import publish
from tests.test_correction_operations import seed
from tests.test_auth_m1 import harness,_login


@pytest.fixture
def questions(harness,tmp_path,monkeypatch):
    if not os.environ.get('KB_CORRECTION_MYSQL_TEST_DATABASE'):
        pytest.skip('requires dedicated MySQL')
    assert settings.MYSQL_DATABASE.startswith('correction_test_') and settings.MYSQL_HOST=='127.0.0.1'
    from app import correction_model
    monkeypatch.setattr(correction_model, 'inspect', lambda raw: ('completed', []))
    client,auth=harness
    main.inputs.ensure_schema()
    monkeypatch.setattr(main.lexicon,'path',tmp_path/'lexicon.sqlite')
    v=main.lexicon.save(SaveDraft(expected_rev=0,vocabulary=seed()),'isolated')
    assert run(main.lexicon,v['rev'],'suite','isolated')['passed']
    assert publish(main.lexicon,'isolated',dict(op_id='first',expected_release=None,rev=v['rev'],reason='fixture'))['status']=='success'
    role=auth.create_custom_role('qa-input-test',['知识问答'])
    actor=auth.create_user('questioner','synthetic',role['id'])
    conv=uuid4().hex
    with main.inputs.connect() as conn,conn.cursor() as cur:
        cur.execute("INSERT INTO kb_conversations(id,account_id,title,created_at,updated_at) VALUES(%s,%s,'isolated',NOW(),NOW())",(conv,actor['id']))
    assert _login(client,'questioner','synthetic').status_code==200
    return client,conv,role,auth,actor


def send(client,conv,text,key=None,path='/inputs'):
    return client.post('/api/kb'+path,json={'conversation_id':conv,'client_request_id':key or uuid4().hex,'query':text})


def resolve_sample(client, card):
    base='/api/kb/conversations/'+card['conversation_id']+'/inputs/'+card['input_id']
    if card['state']=='waiting':
        assert client.post(base+'/decision',json={'action_id':'end-case','mode':'cancel'}).json()['state']=='cancelled'
    elif card['state']=='finalized':
        assert client.post(base+'/abandon',json={'action_id':'end-case'}).json()['state']=='abandoned'


def new_conversation(actor):
    conv=uuid4().hex
    with main.inputs.connect() as conn,conn.cursor() as cur:
        cur.execute("INSERT INTO kb_conversations(id,account_id,title,created_at,updated_at) VALUES(%s,%s,'isolated',NOW(),NOW())",(conv,actor['id']))
    return conv


def formal_count(conv):
    with main.inputs.connect() as conn,conn.cursor() as cur:
        cur.execute('SELECT COUNT(*) n,COUNT(DISTINCT round_id) rounds FROM kb_conv_messages WHERE conv_id=%s',(conv,))
        messages=cur.fetchone()
        cur.execute('SELECT COUNT(*) n FROM qa_rounds WHERE conv_id=%s',(conv,))
        executes=cur.fetchone()['n']
        cur.execute('SELECT run_exec_id,run_until FROM kb_conversations WHERE id=%s',(conv,))
        return messages['n'],messages['rounds'],executes,cur.fetchone()


def test_preflight_only_records_received_inputs(questions,monkeypatch):
    client,conv,role,auth,actor=questions
    for raw,text in [('VIP8需要充值多少美金','VIP8需要充值多少美金'),('VIP体验卷怎么领','VIP体验券怎么领')]:
        response=send(client,conv,raw).json()
        assert response['raw_text']==raw and response['state']=='finalized' and response['revision']['effective_text']==text
        resolve_sample(client,response)
    direct=client.post('/api/kb/ask',json={'conversation_id':conv,'query':LONG,'client_request_id':'long','input_protocol':1})
    result=direct.json()
    assert result['state']=='waiting' and result['revision'] is None and result['raw_text']==LONG
    assert [s['action'] for s in result['spans'] if s['original']!='美金']==['auto','suggest','keep']
    assert send(client,conv,LONG,'long').json()['input_id']==result['input_id']
    with main.inputs.connect() as conn,conn.cursor() as cur:
        cur.execute('SELECT COUNT(*) n FROM kb_qa_inputs WHERE conversation_id=%s',(conv,))
        assert cur.fetchone()['n']==3
    assert formal_count(conv)==(0,0,0,{'run_exec_id':None,'run_until':None})
    resolve_sample(client,result)
    auth.set_custom_role_perms(role['id'],[])
    for path in ['/inputs','/ask']:
        assert send(client,conv,SHORT,'revoked',path).status_code==403
    auth.set_custom_role_perms(role['id'],['知识问答'])
    restored=send(client,conv,SHORT,'revoked').json()
    assert restored['state']=='waiting'
    resolve_sample(client,restored)
    from app import correction_detection
    observed=[]
    original=correction_detection.detect
    def track(*args,**kwargs):
        observed.append(1);return original(*args,**kwargs)
    monkeypatch.setattr(correction_detection,'detect',track)
    with sql_fault(monkeypatch,'INSERT INTO kb_qa_inputs('):
        assert send(client,conv,SHORT,'failure').status_code==503
        assert observed==[]
    with sql_fault(monkeypatch,'INSERT INTO kb_qa_input_spans('):
        assert send(client,conv,SHORT,'failure').status_code==503
        with main.inputs.connect() as conn,conn.cursor() as cur:
            cur.execute('SELECT input_id,state FROM kb_qa_inputs WHERE conversation_id=%s AND request_id=%s',(conv,'failure'))
            pending=cur.fetchone()
            assert pending['state']=='received'
    retry=send(client,conv,SHORT,'failure').json()
    assert retry['input_id']==pending['input_id'] and retry['state']=='waiting'
    assert formal_count(conv)==(0,0,0,{'run_exec_id':None,'run_until':None})


@contextmanager
def sql_fault(monkeypatch,prefix):
    original=main.inputs.connect
    def failing(*args,**kwargs):
        conn=original(*args,**kwargs)
        def observe(sql,before):
            if before and sql.startswith(prefix):
                with conn.cursor() as cur:
                    cur.execute("SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='isolated acceptance failure'")
        return ObservedConnection(conn,observe)
    with monkeypatch.context() as fault:
        fault.setattr(main.inputs,'connect',failing)
        yield


def test_two_sessions_display_expiry_and_existing_final(questions,monkeypatch):
    from fastapi.testclient import TestClient
    a,conv,_,auth,actor=questions
    b=TestClient(main.app)
    assert _login(b,'questioner','synthetic').status_code==200
    assert a.cookies.get(settings.AUTH_COOKIE_NAME)!=b.cookies.get(settings.AUTH_COOKIE_NAME)
    start=datetime(2026,11,27,10,0)
    now=[start]
    monkeypatch.setattr(main.inputs,'clock',lambda: now[0])
    card=send(a,conv,SHORT).json()
    other=send(a,new_conversation(actor),SHORT).json()
    fixed=send(a,new_conversation(actor),SHORT).json()
    def url(row):
        return '/api/kb/conversations/'+row['conversation_id']+'/inputs/'+row['input_id']
    now[0]=start+timedelta(hours=6)
    recovered=b.get(url(card)).json()
    assert recovered['state']=='waiting' and recovered['spans']==card['spans'] and not recovered['displayed']
    assert recovered['wait_started_at']=='2026-11-27T10:00:00Z' and recovered['expires_at']=='2026-11-27T18:00:00Z'
    for device in (b,a):
        assert device.post(url(card)+'/display',json={'action_id':'actual-paint'}).json()['displayed']
    events=main.inputs.read(card['input_id'])['events']
    assert [e['kind'] for e in events].count('displayed')==1
    now[0]=start+timedelta(hours=8,seconds=-1)
    fixed=b.post(url(fixed)+'/decision',json={'mode':'original','action_id':'just-before'}).json()
    assert fixed['state']=='finalized'
    now[0]=start+timedelta(hours=8)
    expired=b.post(url(other)+'/display',json={'action_id':'late'}).json()
    assert expired['state']=='expired' and not expired['displayed'] and expired['revision'] is None
    assert a.get(url(card)).json()['state']=='expired'
    assert b.get(url(fixed)).json()['revision']==fixed['revision']
    assert _login(b,'admin','secret').status_code==200 and b.get(url(card)).status_code==404
    assert formal_count(conv)==(0,0,0,{'run_exec_id':None,'run_until':None})
    b.close()


def test_decisions_race_retry_failure_and_revocation(questions,monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    from fastapi.testclient import TestClient
    a,conv,role,auth,actor=questions
    b=TestClient(main.app)
    assert _login(b,'questioner','synthetic').status_code==200
    def decide(client,card,mode,key,**kwargs):
        return client.post('/api/kb/conversations/'+conv+'/inputs/'+card['input_id']+'/decision',
                           json=dict(mode=mode,action_id=key,**kwargs))
    for mode,expected in [('edit','自行更正'),('original',LONG),('cancel',None),('confirm',LONG.replace('卷','券').replace('需要虫子','需要充值'))]:
        card=send(a,conv,LONG).json()
        args={'text':'自行更正'} if mode=='edit' else {'choices':{'1':card['spans'][1]['candidates'][0]['term_id']}} if mode=='confirm' else {}
        reply=decide(a,card,mode,'one',**args).json()
        if expected is None:
            assert reply['revision'] is None and reply['state']=='cancelled'
        else:
            assert reply['revision']['effective_text']==expected
        resolve_sample(a,reply)
    raw='😀ＡVIP8需要虫子多少美金，VIP9需要虫子多少美金'
    card=send(a,conv,raw).json()
    targets=[s for s in card['spans'] if s['action']=='suggest']
    assert [(s['start_cp'],s['end_cp']) for s in targets]==[(8,10),(21,23)]
    choices={str(targets[0]['ordinal']):'keep',str(targets[1]['ordinal']):targets[1]['candidates'][0]['term_id']}
    other=dict(choices);other[str(targets[0]['ordinal'])]=targets[0]['candidates'][0]['term_id'];other[str(targets[1]['ordinal'])]='skip'
    with ThreadPoolExecutor(2) as pool:
        results=[f.result().json() for f in [pool.submit(decide,a,card,'confirm','a',choices=choices),pool.submit(decide,b,card,'confirm','b',choices=other)]]
    win=results[0]['revision']
    assert results[1]['revision']==win and win['actor_id']==actor['id']
    for client,key,options in [(a,'a',choices),(b,'b',other)]:
        assert decide(client,card,'confirm',key,choices=options).json()['revision']==win
    facts=main.inputs.read(card['input_id'])
    assert len(facts['revisions'])==1 and [e['kind'] for e in facts['events']].count('finalized')==1
    resolve_sample(a,results[0])
    fresh=send(a,conv,SHORT).json()
    with sql_fault(monkeypatch,'INSERT INTO kb_qa_input_revisions('):
        assert decide(a,fresh,'original','fault').status_code==503
    assert not main.inputs.read(fresh['input_id'])['revisions']
    auth.set_custom_role_perms(role['id'],[])
    assert decide(a,fresh,'original','noauth').status_code==403
    assert not main.inputs.read(fresh['input_id'])['revisions']
    b.close()
    assert formal_count(conv)==(0,0,0,{'run_exec_id':None,'run_until':None})


def test_clear_and_hide_restored_same_input_set(questions,monkeypatch):
    from app.conv_store import ConvStore,MysqlConvRepo
    from app.msg_store import MsgStore,MysqlMsgRepo
    client,conv,role,auth,actor=questions
    monkeypatch.setattr(main,'convs',ConvStore(MysqlConvRepo()))
    monkeypatch.setattr(main,'msgs',MsgStore(MysqlMsgRepo()))
    clock=[datetime.utcnow()]
    monkeypatch.setattr(main.inputs,'clock',lambda:clock[0])
    root='/api/kb/conversations/'+conv
    def url(card):
        return root+'/inputs/'+card['input_id']
    cancelled=send(client,conv,SHORT).json()
    assert client.post(url(cancelled)+'/decision',json={'action_id':'cancel','mode':'cancel'}).json()['state']=='cancelled'
    expired=send(client,conv,SHORT).json()
    clock[0]+=timedelta(hours=9)
    assert client.get(url(expired)).json()['state']=='expired'
    abandoned=send(client,conv,'合成无歧义原句').json()
    assert client.post(url(abandoned)+'/abandon',json={'action_id':'abandon'}).json()['state']=='abandoned'
    pending=send(client,conv,SHORT).json()
    cases=[cancelled,expired,abandoned]
    def audit(card):
        return '/api/kb/admin/conversations/'+conv+'/inputs/'+card['input_id']
    assert client.get(audit(cancelled)).status_code==403
    assert _login(client,'admin','secret').status_code==200
    before=[client.get(audit(c)).json() for c in cases]
    assert [c['state'] for c in before]==['cancelled','expired','abandoned']
    assert all(c['executions']==[] for c in before)
    assert [len(c['revisions']) for c in before]==[0,0,1]
    for change in ['clear','hide']:
        assert _login(client,'questioner','synthetic').status_code==200
        if change=='clear':
            assert client.post(root+'/clear').json()['clear_seq']==0
        else:
            assert client.delete(root).status_code==200
        for c in cases+[pending]:
            assert client.get(url(c)).status_code==404
            assert client.post(url(c)+'/decision',json={'action_id':'late','mode':'original'}).status_code==404
        assert formal_count(conv)[0:3]==(0,0,0)
        assert _login(client,'admin','secret').status_code==200
        assert [client.get(audit(c)).json() for c in cases]==before
        if change=='clear':
            # Restore the synthetic fixture's only changed fact for the independent hide branch.
            with main.inputs.connect() as conn,conn.cursor() as cur:
                cur.execute('SELECT id,boundary_seq FROM kb_conv_clears WHERE conv_id=%s',(conv,))
                clears=cur.fetchall()
                assert len(clears)==1 and clears[0]['boundary_seq']==0
                cur.execute('DELETE FROM kb_conv_clears WHERE conv_id=%s AND id=%s',(conv,clears[0]['id']))
                print('zero-seq clear',clears[0]['id'])
    print('handoff 013→030',conv,[(f['input_id'],f['state'],[r['input_revision_id'] for r in f['revisions']]) for f in before],
          'executions=[], source copies=[]')


def test_atomic_accept_and_dispatch_restart(questions,monkeypatch,tmp_path):
    from pathlib import Path
    import json
    import subprocess
    import sys
    from app import input_dispatch
    from app.conv_store import ConvStore,MysqlConvRepo
    from app.msg_store import MsgStore,MysqlMsgRepo
    client,conv,role,auth,actor=questions
    monkeypatch.setattr(main,'convs',ConvStore(MysqlConvRepo()))
    monkeypatch.setattr(main,'msgs',MsgStore(MysqlMsgRepo()))
    main.logs.ensure_feedback_columns()
    # Simulate losing the accepting process after the commit and before consumer creation.
    monkeypatch.setattr(main,'schedule_input',lambda _:None)
    cfg=dict(main.config_store.accept_config(),temperature=0.42,_package_id='accepted-test-package')
    monkeypatch.setattr(main.config_store,'accept_config',lambda:dict(cfg))
    def accept(card):
        return client.post('/api/kb/conversations/'+conv+'/inputs/'+card['input_id']+'/accept',
                           json={'input_revision_id':card['revision']['input_revision_id']})
    first=send(client,conv,'VIP体验卷怎么领').json()
    with sql_fault(monkeypatch,'INSERT INTO kb_qa_input_dispatch'):
        assert accept(first).status_code==503
    assert formal_count(conv)==(0,0,0,{'run_exec_id':None,'run_until':None})
    auth.set_custom_role_perms(role['id'],[])
    assert accept(first).status_code==403
    assert main.inputs.read(first['input_id'])['state']=='finalized'
    auth.set_custom_role_perms(role['id'],['知识问答'])
    trace=tmp_path/'calls'
    def worker(exec_id,mode):
        env=dict(os.environ,KB_AUTH_MEMORY='0',DATA_DIR=str(tmp_path),DASHSCOPE_API_KEY='',DEEPSEEK_API_KEY='')
        result=subprocess.run([sys.executable,str(Path(__file__).with_name('correction_dispatch_worker.py')),str(trace),mode,exec_id],
                              timeout=30,env=env)
        assert result.returncode==(74 if mode=='crash' else 0)
    cfg['temperature']=0.45
    exec_id=accept(first).json()['exec_id']
    assert accept(first).json()['exec_id']==exec_id
    busy=send(client,conv,'另一条定稿').json()
    assert accept(busy).status_code==409 and not main.inputs.read(busy['input_id'])['executions']
    cfg['temperature']=0.99
    before=client.get('/api/kb/rounds/'+exec_id+'/status').json()
    assert not before['terminal'] and not before['derived']
    assert formal_count(conv)[:3]==(1,1,1)
    worker(exec_id,'normal')
    assert json.loads(trace.read_text())=={'query':'VIP体验券怎么领','temperature':0.45}
    assert client.get('/api/kb/rounds/'+exec_id+'/status').json()['statuses']['exec_state']=='completed'
    assert accept(first).json()['exec_id']==exec_id and input_dispatch.phase(main.inputs,exec_id)=='done'
    after=main.inputs.read(first['input_id'])
    assert after['executions'][0]['config_version']=='accepted-test-package'
    second=accept(busy).json()['exec_id']
    worker(second,'late')
    timed=client.get('/api/kb/rounds/'+second+'/status').json()
    assert timed['terminal'] and timed['error_type']=='exec_timeout'
    assert len(trace.read_text().splitlines())==1
    third=send(client,conv,'合成未知结果').json()
    third_id=accept(third).json()['exec_id']
    worker(third_id,'crash')
    assert len(trace.read_text().splitlines())==2
    worker(third_id,'normal')
    interrupted=client.get('/api/kb/rounds/'+third_id+'/status').json()
    assert interrupted['terminal'] and interrupted['error_type']=='service_interrupted'
    assert len(trace.read_text().splitlines())==2
    print('atomic dispatch first/timeout/interrupted',exec_id,second,third_id,'router calls:',trace.read_text())


def test_waiting_exclusion_replacement_and_direct_refresh(questions):
    client,conv,_,_,actor=questions
    card=send(client,conv,SHORT).json()
    current='/api/kb/conversations/'+conv+'/current-input'
    assert client.get(current).json()['card']['input_id']==card['input_id']
    other=send(client,new_conversation(actor),'在另一个会话提问').json()
    assert other['state']=='finalized'
    args={'input_protocol':1,'op_type':'refresh','conversation_id':conv,
          'logical_round_id':'old-question','client_request_id':'direct-refresh'}
    response=client.post('/api/kb/ask',json=args)
    assert response.status_code==409 and '先处理' in response.json()['message']
    new={'conversation_id':conv,'query':'独立的新问题','client_request_id':'new'}
    denied=client.post('/api/kb/inputs',json=new)
    assert denied.status_code==409 and denied.json()['card']['input_id']==card['input_id']
    wrong=client.post('/api/kb/inputs',json=dict(new,replace_waiting=other['input_id']))
    assert wrong.status_code==409 and main.inputs.read(card['input_id'])['state']=='waiting'
    new['replace_waiting']=card['input_id']
    replaced=client.post('/api/kb/inputs',json=new).json()
    assert replaced['input_id']!=card['input_id'] and replaced['state']=='finalized'
    assert client.post('/api/kb/inputs',json=new).json()['input_id']==replaced['input_id']
    ended=main.inputs.read(card['input_id'])
    assert (ended['state'],ended['events'][-1]['details'])==('cancelled',{'reason':'send_new_question','next_request_id':'new'})
    resolve_sample(client,replaced)
    with main.inputs.connect() as conn,conn.cursor() as cur:
        cur.execute("UPDATE kb_conversations SET run_exec_id='older',run_until=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 MINUTE) WHERE id=%s",(conv,))
    assert '会话忙' in client.post('/api/kb/ask',json=args).json()['message']
    with main.inputs.connect() as conn,conn.cursor() as cur:
        cur.execute("UPDATE kb_conversations SET run_exec_id=NULL,run_until=NULL,save_block_exec_id='older' WHERE id=%s",(conv,))
    assert '待补存' in client.post('/api/kb/ask',json=args).json()['message']
    assert formal_count(conv)[:3]==(0,0,0)
    print('waiting replacement',conv,card['input_id'],replaced['input_id'],'other',other['conversation_id'])


def test_retry_repairs_same_answer_and_abandon_race(questions,monkeypatch):
    from app.conv_store import ConvStore,MysqlConvRepo
    from app.msg_store import MsgStore,MysqlMsgRepo
    from app import correction_detection
    client,conv,role,auth,actor=questions
    monkeypatch.setattr(main,'msgs',MsgStore(MysqlMsgRepo()))
    monkeypatch.setattr(main,'convs',ConvStore(MysqlConvRepo()))
    monkeypatch.setattr(main,'schedule_input',lambda _:None)
    old='prev-'+uuid4().hex
    user=main.msgs.append_user(conv,'先前原题','old-request',old,'send')
    body={'user_msg_id':user['id'],'content':'已经生成的同一份回答','completeness':'complete','op_type':'send','adopt':True}
    monkeypatch.setitem(main._PENDING_REPLIES,old,body)
    assert main.convs.set_save_block(conv,old)
    card=send(client,conv,'VIP体验卷怎么领').json()
    def url(row,action):
        return '/api/kb/conversations/'+conv+'/inputs/'+row['input_id']+'/'+action
    retry={'input_revision_id':card['revision']['input_revision_id'],'manual_retry':True,'action_id':'click'}
    assert client.post(url(card,'accept'),json={'input_revision_id':retry['input_revision_id']}).status_code==409
    with monkeypatch.context() as guard:
        def no_detection(*a,**k):
            pytest.fail('重试不应再检测')
        guard.setattr(correction_detection,'detect',no_detection)
        auth.set_custom_role_perms(role['id'],[])
        assert client.post(url(card,'accept'),json=retry).status_code==403
        auth.set_custom_role_perms(role['id'],['知识问答'])
        with monkeypatch.context() as fault:
            def fail_write(*a,**k):
                raise OSError('isolated previous answer write failed')
            fault.setattr(main,'_write_reply',fail_write)
            assert client.post(url(card,'accept'),json=retry).status_code==503
        assert main.convs.save_block_of(conv)==old and formal_count(conv)[:3]==(1,1,0)
        original=main.input_dispatch.accept
        observed=[]
        def check_before_accept(*a,**k):
            replies=[r for r in main.msgs.round_rows(conv,user['round_id']) if r['role']=='assistant']
            assert [(r['exec_id'],r['content']) for r in replies]==[(old,body['content'])]
            assert main.convs.save_block_of(conv) is None
            observed.append(replies[0]['id'])
            return original(*a,**k)
        guard.setattr(main.input_dispatch,'accept',check_before_accept)
        accepted=client.post(url(card,'accept'),json=retry).json()
        assert accepted['input_revision_id']==retry['input_revision_id'] and len(observed)==1
    lost=client.post(url(card,'abandon'),json={'action_id':'lost'}).json()
    assert lost['state']=='accepted' and lost['exec_id']==accepted['exec_id']
    second=send(client,conv,'另一条已定稿问题').json()
    abandoned=client.post(url(second,'abandon'),json={'action_id':'win'}).json()
    assert abandoned['state']=='abandoned' and not abandoned['exec_id']
    assert client.post(url(second,'accept'),json=dict(retry,input_revision_id=second['revision']['input_revision_id'])).status_code==409
    fresh=send(client,conv,SHORT).json()
    assert fresh['input_id']!=second['input_id'] and fresh['state']=='waiting'
    assert formal_count(conv)[:3]==(3,2,1)
    print('repair before accept',old,observed[0],accepted['exec_id'],'abandoned',second['input_id'],'new',fresh['input_id'])


def test_legacy_snapshot_both_orders_and_index(questions,monkeypatch,tmp_path):
    import asyncio
    import json
    import subprocess
    import sys
    from app.conv_store import ConvStore,MysqlConvRepo
    from app.msg_store import MsgStore,MysqlMsgRepo
    from app.memory_index import MemoryIndex,MemoryRecordRepo
    client,first,role,auth,actor=questions
    monkeypatch.setattr(main,'convs',ConvStore(MysqlConvRepo()))
    monkeypatch.setattr(main,'msgs',MsgStore(MysqlMsgRepo()))
    second,control=new_conversation(actor),new_conversation(actor)
    page_user={'id':'u-m00001-user','role':'user','text':SHORT}
    key='q-m00000-send'
    old_round='r-m00001-reply'
    receipt={}
    for conv in [first,second]:
        response=client.post('/api/kb/ask',json={'conversation_id':conv,'query':SHORT,'client_request_id':key,'round_id':old_round})
        assert '请刷新到新版' in response.text
        receipt[conv]=client.get('/api/kb/conversations/'+conv+'/current-input').json()['card']['input_id']
    historic=[dict(page_user,id='u-h00000-other'),{'id':'old-answer','role':'assistant','text':'合成旧回答','round_id':'unrelated'}]
    with main.inputs.connect() as conn,conn.cursor() as cur:
        for conv,items in [(first,[page_user]),(control,historic)]:
            cur.execute("UPDATE kb_conversations SET payload=%s WHERE id=%s",(json.dumps({'messages':items}),conv))
    def start():
        code="""import asyncio
from app import main
async def quiet(): pass
main._startup_all=quiet
main.recover_inputs=lambda:None
async def start():
    async with main.lifespan(main.app): pass
asyncio.run(start())
"""
        result=subprocess.run([sys.executable,'-c',code],env=dict(os.environ,KB_AUTH_MEMORY='0',DATA_DIR=str(tmp_path),
                              DASHSCOPE_API_KEY='',DEEPSEEK_API_KEY=''),capture_output=True,timeout=30)
        assert result.returncode==0,result.stderr[-2000:]
    start()
    answer={'id':'old-system','role':'system','text':'请刷新到新版','round_id':old_round}
    late=client.put('/api/kb/conversations/'+second,json={'messages':[page_user,answer]})
    assert late.status_code==200 and late.json()['messages']==[]
    start()
    class Vector:
        def upsert(self,points):
            pass
    async def embed(texts):
        return [[1.0] for _ in texts]
    index=MemoryIndex(MemoryRecordRepo(),Vector(),embed,lambda _:actor['id'])
    index.connected=True
    count=asyncio.run(index.backfill(main.msgs,[first,second,control]))
    assert count['failed']==0 and count['indexed']==2
    for conv in (first,second):
        assert not index.records.list_conv(conv)
        assert formal_count(conv)[:3]==(0,0,0)
        assert client.get('/api/kb/conversations/'+conv+'/answer-history').json()['messages']==[]
        assert client.get('/api/kb/conversations/'+conv+'/inputs/'+receipt[conv]).json()['raw_text']==SHORT
    assert [m['content'] for m in main.msgs.admin_messages(control)]==[SHORT,'合成旧回答']
    print('legacy startup vs late PUT',receipt,'real history',control,count)
