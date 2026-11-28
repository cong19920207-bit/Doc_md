from copy import deepcopy
from contextlib import closing
import os

import pytest
from app import main, settings
from app.correction_seed import first_draft, SHORT
from tests.test_auth_m1 import harness, _login

API = '/api/kb/config/correction'


@pytest.fixture
def operators(harness,tmp_path,monkeypatch):
    client,auth=harness
    monkeypatch.setattr(main.lexicon,'path',tmp_path/'lexicon.sqlite')
    for user,extras in [('editor',['配置编辑']),('tester',['Prompt查看','Prompt调试']),
                        ('other',['Prompt查看','Prompt调试']),('publisher',['Prompt查看','配置发布']),('reader',[])]:
        role=auth.create_custom_role(user,['进管理模块','配置查看',*extras])
        auth.create_user(user,'test-only',role['id'])
    def login(name):
        assert _login(client,name,'test-only').status_code==200
        return client
    return login


def save(client,rev,body):
    response=client.put(API,json={'expected_rev':rev,'vocabulary':body})
    assert response.status_code==200,response.text
    return response.json()['rev']


def seed():
    body=first_draft().model_dump()
    next(r for r in body['rules'] if r['action']=='auto')['reviewed']=True
    return body


def trial(client,rev,mode='suite',query=''):
    return client.post(API+'/trials',json={'rev':rev,'mode':mode,'query':query})


def test_trials_permissions_version_and_outcomes(operators):
    client=operators('editor')
    body=seed()
    rev=save(client,0,body)
    assert trial(client,rev).status_code==403
    client=operators('tester')
    assert client.post(API+'/trials',json={'rev':rev,'mode':'suite','passed':True}).status_code==422
    free=trial(client,rev,'free',SHORT).json()
    assert free['tests'][0]['result']['spans'][0]['candidates'][0]['text']=='充值'
    assert client.get(API).json()['validation'] is None
    suite=trial(client,rev).json()
    assert suite['passed'] and len(suite['tests'])>=12
    assert client.get(API+'/trials/'+suite['run_id']).json()['tests']==suite['tests']
    client=operators('other')
    assert client.get(API+'/trials/'+suite['run_id']).status_code==404
    own=trial(client,rev).json()
    assert client.get(API+'/trials/'+own['run_id']).status_code==200
    body['params']['near_pairs']=[]
    next_rev=save(operators('editor'),rev,body)
    client=operators('tester')
    assert client.get(API).json()['validation'] is None
    spans=trial(client,next_rev,'free',SHORT).json()['tests'][0]['result']['spans']
    assert [(s['original'],s['action'],s['candidates']) for s in spans]==[('美金','keep',[])]
    failed=trial(client,next_rev).json()
    assert not failed['passed']
    for user in ['reader','publisher']:
        client=operators(user)
        public=client.get(API,params={'rev':rev}).json()['validation']
        assert public['passed'] and public['run_id']==own['run_id']
        assert all(set(check)=={'name','passed','error'} for check in public['checks'])
        assert client.get(API+'/trials/'+own['run_id']).status_code==403
    print('runs',suite['run_id'],own['run_id'],failed['run_id'],'rev',rev,next_rev)


def test_trials_do_not_write_questions(operators):
    if not os.environ.get('KB_CORRECTION_MYSQL_TEST_DATABASE'):
        pytest.skip('requires isolated MySQL counts')
    assert settings.MYSQL_DATABASE.startswith('correction_test_')
    def counts():
        with main.inputs.connect() as conn,conn.cursor() as cur:
            totals=[]
            for table in ('kb_qa_inputs','kb_qa_input_revisions','kb_conv_messages','qa_rounds'):
                cur.execute('SELECT COUNT(*) n FROM '+table)
                totals.append(cur.fetchone()['n'])
            return totals
    rev=save(operators('editor'),0,seed())
    before=counts()
    client=operators('tester')
    assert trial(client,rev).json()['passed']
    assert trial(client,rev,'free',SHORT).status_code==200
    assert counts()==before
    print('isolated MySQL input/revision/message/execution counts',before,counts())


def op(client, kind, body):
    response=client.post(API+'/'+kind,json=body)
    assert response.status_code==200,response.text
    return response.json()


def test_release_gate_exact_revision_failure_and_dedup(operators,monkeypatch,tmp_path):
    from app.correction_match import match
    from app.config_store import ConfigStore
    qa=ConfigStore(tmp_path/'qa-config.json')
    monkeypatch.setattr(main,'config_store',qa)
    original=qa.package_id
    client=operators('editor')
    qa_draft=client.put('/api/kb/config',json={'recall_k':qa.data['recall_k']+1})
    assert qa_draft.status_code==200
    qa_before=qa.snapshot()
    body=seed()
    rev=save(client,0,body)
    request=dict(rev=rev,expected_release=None,reason='合成首发校验',op_id='missing')
    assert client.post(API+'/publish',json=request).status_code==403
    assert op(operators('publisher'),'publish',request)['status']=='failed'
    tester=operators('tester')
    assert trial(tester,rev).json()['passed']
    publisher=operators('publisher')
    check=publisher.get(API+'/review',params={'rev':rev}).json()
    assert check['validation']['passed'] and any(d['id']=='recharge' for d in check['diffs'])
    request['op_id']='first'
    released=op(publisher,'publish',request)
    assert released['status']=='success' and op(publisher,'publish',request)==released
    assert publisher.get(API+'/operations/first').json()==released
    first_id=released['result']['after']
    def live(raw):
        v=main.lexicon.view()
        snap=main.lexicon.view(v['release']['rev'])
        return v['release']['release_id'],[s['action'] for s in match(raw,snap['vocabulary'])['spans'] if s['original']=='虫子']
    probe='会员需要虫子多少美金'
    assert live(probe)==(first_id,[])
    body['params']['objects'].append('会员')
    rev2=save(operators('editor'),rev,body)
    stale=dict(request,op_id='stale',expected_release=first_id)
    assert op(operators('publisher'),'publish',stale)['status']=='failed'
    request2=dict(request,op_id='untested',expected_release=first_id,rev=rev2)
    assert op(operators('publisher'),'publish',request2)['status']=='failed'
    assert trial(operators('tester'),rev2).json()['passed']
    pub=operators('publisher')
    diff=pub.get(API+'/review',params={'rev':rev2}).json()['diffs']
    assert [x['id'] for x in diff]==['objects'] and '会员' not in diff[0]['before'] and '会员' in diff[0]['after']
    with closing(main.lexicon.connect()) as db,db:
        db.execute("CREATE TRIGGER release_fault BEFORE INSERT ON releases BEGIN SELECT RAISE(ABORT,'fixture'); END")
    assert op(pub,'publish',dict(request2,op_id='fault'))['status']=='failed'
    assert live(probe)==(first_id,[])
    with closing(main.lexicon.connect()) as db,db:
        db.execute('DROP TRIGGER release_fault')
    ok=op(pub,'publish',dict(request2,op_id='second'))
    restored=pub.get(API+'/operations/second').json()
    assert restored==ok and live(probe)==(ok['result']['after'],['suggest'])
    assert qa.package_id==original and qa.snapshot()['draft']==qa_before['draft']
    bad=deepcopy(body)
    bad['params']['near_pairs']=[]
    rev3=save(operators('editor'),rev2,bad)
    assert not trial(operators('tester'),rev3).json()['passed']
    rejected=op(operators('publisher'),'publish',dict(request2,op_id='bad',rev=rev3,expected_release=ok['result']['after']))
    assert rejected['status']=='failed' and '未登记近音' in rejected['result']['message']
    assert live(probe)[0]==ok['result']['after']
    print('releases',first_id,ok['result']['after'],'receipts missing,first,stale,untested,fault,second,bad')


def settled_lexicon(operators):
    data=seed()
    editor=operators('editor')
    rev=save(editor,0,data)
    assert trial(operators('tester'),rev).json()['passed']
    first=op(operators('publisher'),'publish',dict(op_id='baseline',rev=rev,expected_release=None,reason='baseline'))['result']['after']
    data['params']['objects'].append('会员')
    rev2=save(operators('editor'),rev,data)
    assert trial(operators('tester'),rev2).json()['passed']
    second=op(operators('publisher'),'publish',dict(op_id='variation',rev=rev2,expected_release=first,reason='variation'))['result']['after']
    return first,second,rev2,data


def frozen_inputs(release):
    from app.util import uid
    from app.correction_match import match
    raw='会员需要虫子多少美金'
    account,conv=uid('a'),uid('c')
    with main.inputs.connect() as conn,conn.cursor() as cur:
        cur.execute("INSERT INTO kb_conversations(id,account_id,title,created_at,updated_at) VALUES(%s,%s,'fixture',NOW(),NOW())",(conv,account))
    frozen={}
    snap=main.lexicon.view()
    spans=match(raw,snap['vocabulary'])['spans']
    for state in ('waiting','finalized','accepted'):
        ident=main.inputs.receive(account,conv,state,raw,detection={'release_id':release},spans=spans)
        with main.inputs.connect() as conn,conn.cursor() as cur:
            cur.execute("UPDATE kb_qa_inputs SET state=%s,wait_started_at=NOW(6),expires_at=NOW(6)+INTERVAL 8 HOUR WHERE input_id=%s",(state,ident))
            if state!='waiting':
                rev=uid('r')
                cur.execute("INSERT INTO kb_qa_input_revisions(input_revision_id,input_id,effective_text,source,actor_id,decisions) "
                            "VALUES(%s,%s,%s,'fixture',%s,'[]')",(rev,ident,raw.replace('虫子','充值'),account))
                if state=='accepted':
                    cur.execute("INSERT INTO kb_qa_input_executions VALUES(%s,%s,%s,%s,'qa-fixture','accepted','{}')",
                                (uid('e'),rev,uid('m'),uid('lr')))
        frozen[ident]=main.inputs.read(ident)
    return frozen


def test_rollback_keeps_input_deadlines_independent_config_and_qa(operators,monkeypatch,tmp_path):
    if not os.environ.get('KB_CORRECTION_MYSQL_TEST_DATABASE'):
        pytest.skip('requires isolated MySQL historical cards')
    assert settings.MYSQL_DATABASE.startswith('correction_test_')
    from app.correction_match import match
    from app.config_store import ConfigStore
    qa=ConfigStore(tmp_path/'qa.json')
    monkeypatch.setattr(main,'config_store',qa)
    first,second,rev,data=settled_lexicon(operators)
    frozen=frozen_inputs(second)
    probe='会员需要虫子多少美金'
    def decisions():
        release=main.lexicon.view()['release']
        result=match(probe,main.lexicon.view(release['rev'])['vocabulary'])
        return [s['action'] for s in result['spans'] if s['original']=='虫子']
    assert decisions()==['suggest']
    client=operators('editor')
    assert client.put('/api/kb/config',json={'recall_k':qa.data['recall_k']+5}).status_code==200
    old_qa=qa.snapshot()
    data['params']['actions'].append('得要')
    changed=save(client,rev,data)
    # STEP-007 deliberately uses separate synthetic settings; real settings are verified in 008/033.
    settings_fixture=tmp_path/'runtime.json'
    settings_fixture.write_text('{"enabled":true,"hours":4}')
    pub=operators('publisher')
    req=dict(op_id='cancelled',target=first,expected_release=second,expected_rev=changed,reason='隔离回退',replace_draft=False)
    assert op(pub,'rollback',req)['status']=='failed'
    assert main.lexicon.view()['latest_rev']==changed
    with closing(main.lexicon.connect()) as db,db:
        db.execute("CREATE TRIGGER fail_rollback BEFORE INSERT ON releases BEGIN SELECT RAISE(ABORT,'fixture'); END")
    assert op(pub,'rollback',dict(req,op_id='write-failed',replace_draft=True))['status']=='failed'
    assert main.lexicon.view()['latest_rev']==changed and main.lexicon.view()['release']['release_id']==second
    with closing(main.lexicon.connect()) as db,db: db.execute('DROP TRIGGER fail_rollback')
    rollback=dict(req,op_id='revert',replace_draft=True)
    result=op(pub,'rollback',rollback)
    assert op(pub,'rollback',rollback)==result and result['status']=='success'
    assert decisions()==[] and main.lexicon.view()['release']['release_id']==result['result']['after']
    assert qa.snapshot()['draft']==old_qa['draft'] and qa.package_id==old_qa['package_id']
    assert settings_fixture.read_text()=='{"enabled":true,"hours":4}'
    assert all(main.inputs.read(ident)==original for ident,original in frozen.items())
    print('rollback',second,result['result'],'frozen',list(frozen))


def test_setting_values_roles_isolation_and_lost_receipt(operators):
    editor=operators('editor')
    rev=save(editor,0,seed())
    initial=editor.get(API+'/settings').json()
    assert initial['enabled']['value'] is True and initial['wait_hours']['value']==8
    def request(name,value,key):
        return dict(name=name,value=value,op_id=key,expected_rev=0)
    reader=operators('reader')
    assert reader.post(API+'/settings/save',json=request('wait_hours',4,'ro')).status_code==403
    editor=operators('editor')
    for i,bad in enumerate(['',None,-1,0,'abc',True]):
        assert op(editor,'settings/save',request('wait_hours',bad,'invalid'+str(i)))['status']=='failed'
    assert op(editor,'settings/save',request('wait_hours',4,'draft4'))['status']=='success'
    apply=dict(name='wait_hours',op_id='apply4',expected_rev=1)
    assert editor.post(API+'/settings/apply',json=apply).status_code==403
    assert op(editor,'settings/save',request('enabled',False,'disable-draft'))['status']=='success'
    pub=operators('publisher')
    result=op(pub,'settings/apply',apply)
    assert result['status']=='success' and pub.get(API+'/operations/apply4').json()==result
    assert op(pub,'settings/apply',apply)==result
    both=pub.get(API+'/settings').json()
    assert both['wait_hours']['value']==4 and both['wait_hours']['actor'] and both['wait_hours']['changed_at']
    assert both['enabled']['value'] is True and both['enabled']['draft'] is False
    assert op(pub,'settings/apply',dict(name='enabled',op_id='off',expected_rev=1))['status']=='success'
    assert op(operators('editor'),'settings/save',dict(name='enabled',value=True,op_id='on-draft',expected_rev=1))['status']=='success'
    assert op(operators('publisher'),'settings/apply',dict(name='enabled',op_id='on',expected_rev=2))['status']=='success'
    assert main.lexicon.view()['rev']==rev and main.lexicon.view()['release'] is None


def test_detection_freezes_existing_input_while_snapshots_fail(operators,monkeypatch):
    if not os.environ.get('KB_CORRECTION_MYSQL_TEST_DATABASE'):
        pytest.skip('requires isolated input history')
    assert settings.MYSQL_DATABASE.startswith('correction_test_')
    from app import correction_detection as detect
    first,second,_,_=settled_lexicon(operators)
    frozen=frozen_inputs(second)
    def run(raw=SHORT):
        return detect.detect(main.lexicon,raw)
    def check_frozen():
        assert all(main.inputs.read(i)==v for i,v in frozen.items())
    def fail(db, lexicon):
        raise ValueError('isolated corrupt release')
    assert run('VIP需要充值多少美金')['detection']['outcome']=='no_suggestion'
    good=run()
    assert good['detection']['mode']=='active' and good['detection']['release_id']==second
    assert next(s for s in good['spans'] if s['original']=='虫子')['candidates'][0]['text']=='充值'
    with monkeypatch.context() as fault:
        fault.setattr(detect,'live_snapshot',fail)
        alt=run()
        assert alt['detection']['mode']=='fallback' and alt['detection']['release_id']==second and alt['spans']==good['spans']
        main.lexicon.path.with_name(main.lexicon.path.name+'.last-good.json').unlink()
        unavailable=run()
        assert unavailable['detection']['mode']=='unavailable' and unavailable['preview']==SHORT
        check_frozen()
    assert op(operators('editor'),'settings/save',dict(name='enabled',value=False,expected_rev=0,op_id='off-draft'))['status']=='success'
    assert op(operators('publisher'),'settings/apply',dict(name='enabled',expected_rev=1,op_id='off'))['status']=='success'
    assert run()['detection']['mode']=='disabled'
    check_frozen()
    assert op(operators('editor'),'settings/save',dict(name='enabled',value=True,expected_rev=1,op_id='on-draft'))['status']=='success'
    assert op(operators('publisher'),'settings/apply',dict(name='enabled',expected_rev=2,op_id='on'))['status']=='success'
    assert run()['spans']==good['spans']
    check_frozen()


def test_matcher_error_cannot_qualify_for_release(operators,monkeypatch):
    from app import correction_trials
    rev=save(operators('editor'),0,seed())
    def fail(*args,**kwargs):
        raise RuntimeError('isolated trial failure')
    monkeypatch.setattr(correction_trials,'match',fail)
    run=trial(operators('tester'),rev).json()
    assert not run['passed'] and all(c['error']=='RuntimeError' for c in run['tests'])
    result=op(operators('publisher'),'publish',dict(op_id='error-run',rev=rev,expected_release=None,reason='合成错误'))
    assert result['status']=='failed' and main.lexicon.view()['release'] is None
