from collections import Counter
from uuid import uuid4

from app import main, correction_audit
from tests.test_auth_m1 import harness
from tests.test_question_inputs import questions, send, resolve_sample
from tests.test_correction_workflow import flow
from tests.test_m5_orchestration import _prep_json, _task

BASE = '/api/kb/admin/input-corrections'
SHORT = 'VIP等级8级需要虫子多少美金'


def test_025_pages_as_independent_ordered_sets(questions,monkeypatch):
    client,conv,role,auth,actor=questions
    auth.set_custom_role_perms(role['id'],['知识问答','对话审计'])
    samples=[('虫子皮肤多少钱',False),(SHORT,True),('VIP8头像里的虫子是什么',False),
             (SHORT+'，VIP9需要虫子多少美金',True),(SHORT,True),('单独无关输入',False)]
    rows=[]
    for raw,suggested in samples:
        card=send(client,conv,raw).json()
        resolve_sample(client,card)
        rows.append((card['input_id'],raw,suggested))
    common=dict(conversation_id=conv,page_size=1)
    with main.inputs.connect() as conn, conn.cursor() as cur:
        cur.execute("UPDATE kb_qa_inputs SET received_at=UTC_TIMESTAMP(6)-INTERVAL 1 DAY WHERE conversation_id=%s",(conv,))
    first=client.get(BASE,params=dict(common,raw='虫子'))
    assert first.status_code==200,first.text
    cutoff=first.json()['data_cutoff']
    inserted=send(client,conv,SHORT).json()
    for kind,text,expected in [('raw','虫子',[key for key,raw,_ in rows if '虫子' in raw]),
                               ('candidate','充值',[key for key,_,hit in rows if hit])]:
        filters=dict(common,cutoff=cutoff,**{kind:text})
        actual=[]
        while True:
            page=client.get(BASE,params=filters).json()
            actual.extend(x['input_id'] for x in page['items'])
            if not page['has_more']:
                break
            filters['cursor']=page['next_cursor']
        assert actual==sorted(expected,reverse=True) and Counter(actual)==Counter(expected)
        print(kind,'cutoff',cutoff,actual)
    assert client.get(BASE,params=dict(common,started='no',state='waiting')).json()['items'][0]['input_id']==inserted['input_id']
    assert client.get(BASE,params=dict(common,candidate='不存在的词')).json()['items']==[]
    with monkeypatch.context() as fault:
        fault.setattr(correction_audit,'inputs_page',lambda *args:(_ for _ in ()).throw(RuntimeError()))
        assert client.get(BASE,params=common).status_code==503
    auth.set_custom_role_perms(role['id'],['问答明细'])
    denied=client.get(BASE,params=common)
    assert denied.status_code==403 and 'items' not in denied.json()


def test_026_exact_targets_legacy_and_failures(flow,monkeypatch):
    f=flow
    f.auth.set_custom_role_perms(f.role['id'],['知识问答','对话审计'])
    card,one=f.ask(SHORT,['VIP8充值美元'],{'mode':'confirm','choices':{'0':'recharge'}})
    f.prep.replies.append(_prep_json([_task('T1','VIP8充值美元')]))
    second=f.client.post('/api/kb/ask',json=dict(conversation_id=f.conv,op_type='refresh',input_protocol=1,
                          logical_round_id=one['logical_round_id'],client_request_id='next',query='不参与')).json()['exec_id']
    f.run(second)
    def lookup(kind,ident,conv=None):
        return f.client.get(BASE+'/lookup',params=dict(conversation_id=conv or f.conv,target_type=kind,target_id=ident))
    for kind,ident,n in [('input',card['input_id'],2),('revision',card['revision']['input_revision_id'],2),
                         ('message',one['user_msg_id'],2),('execution',one['round_id'],1),('execution',second,1)]:
        res=lookup(kind,ident)
        assert res.status_code==200,res.text
        facts=res.json()
        assert facts['input_id']==card['input_id'] and len(facts['executions'])==n
        if kind=='execution':
            assert facts['executions'][0]['exec_id']==ident
        assert lookup(kind,ident,'another-conversation').status_code==404
    legacy=f.messages.append_user(f.conv,'旧问题',uuid4().hex,'legacy-'+uuid4().hex,'send')
    assert lookup('message',legacy['id']).json()['collection_status']=='legacy_uncollected'
    assert lookup('message',uuid4().hex).status_code==404
    assert lookup('unknown',card['input_id']).status_code==400
    with monkeypatch.context() as fault:
        fault.setattr(correction_audit,'lookup',lambda *args:(_ for _ in ()).throw(RuntimeError()))
        assert lookup('input',card['input_id']).status_code==503
    assert f.client.get(BASE,params={'exec_id':second}).json()['items'][0]['input_id']==card['input_id']


def test_028_source_is_separate_and_samples_run_against_revision(questions):
    from app.correction_trials import run
    from app.correction_release import publish
    f,conv,role,auth,actor=questions
    card=send(f,conv,SHORT).json()
    resolve_sample(f,card)
    args=dict(input_id=card['input_id'],conversation_id=conv,ordinal=0,expected_rev=1,rule_id='skin-literal',
              target='recharge',scope='皮肤',positives=['合成虫子皮肤的颜色'],negatives=['VIP7需要虫子多少钱'],
              verified_false_positive=True)
    for perms in (['对话审计'],['配置查看','配置编辑']):
        auth.set_custom_role_perms(role['id'],perms)
        assert f.post(BASE+'/drafts',json=args).status_code==403
    auth.set_custom_role_perms(role['id'],['对话审计','配置查看','配置编辑'])
    rejected=f.post(BASE+'/drafts',json=dict(args,negatives=[SHORT]))
    assert rejected.status_code==400
    created=f.post(BASE+'/drafts',json=args)
    assert created.status_code==200,created.text
    rev=created.json()['rev']
    assert f.get(BASE+'/source/'+str(rev)).json()['input_id']==card['input_id']
    saved=main.lexicon.view(rev)
    assert SHORT not in str(saved) and conv not in str(saved) and card['input_id'] not in str(saved)
    assert saved['release']['rev']==1
    trial=run(main.lexicon,rev,'suite',actor['id'])
    assert trial['passed'] and [c['expected_match'] for c in trial['tests'] if c.get('expected_rule')=='skin-literal']==[True,False]
    auth.set_custom_role_perms(role['id'],['配置查看'])
    assert f.get(BASE+'/source/'+str(rev)).status_code==403
    assert f.get('/api/kb/config/correction').status_code==200
    facts=main.inputs.read(card['input_id'])
    assert facts['state']=='cancelled' and not facts['revisions']
