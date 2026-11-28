"""Acceptance for operation receipts, restricted roles and physical deletion in the dedicated fixture."""
import asyncio
from contextlib import closing
from datetime import datetime
from uuid import uuid4

import pytest
from app import main,input_dispatch,correction_release,correction_settings
from app.correction_trials import run
from app.issues import IssueBook,MemoryIssueRepo
from app.purge import PurgeBook,MemoryPurgeRepo
from app.test_runs import TestBook as Runs
from tests.test_auth_m1 import harness,_login
from tests.test_question_inputs import questions,send
from tests.test_correction_workflow import flow
from tests.test_correction_audit import BASE,SHORT


def test_031_filtered_operational_receipts(questions):
    client,conv,role,auth,actor=questions
    lex=main.lexicon
    assert client.get('/api/kb/admin/audits').status_code==403
    auth.set_custom_role_perms(role['id'],['操作审计'])
    rid=run(lex,1,'free',actor['id'],SHORT)['run_id']
    release=lex.view()['release']['release_id']
    changes=[
        correction_settings.store(lex,actor['id'],dict(op_id='time-draft',name='wait_hours',expected_rev=0,value=4)),
        correction_settings.store(lex,actor['id'],dict(op_id='time-live',name='wait_hours',expected_rev=1),True),
        correction_settings.store(lex,actor['id'],dict(op_id='bad-time',name='wait_hours',expected_rev=1,value=-7)),
    ]
    assert [s['status'] for s in changes]==['success','success','failed']
    request=dict(op_id='switch-back',expected_rev=1,expected_release=release,target=release,replace_draft=True,reason='合成回退验证')
    rollback=correction_release.rollback(lex,actor['id'],request)
    assert correction_release.rollback(lex,actor['id'],request)==rollback
    def log(**params):
        r=client.get('/api/kb/admin/audits',params=params)
        assert r.status_code==200,r.text
        return r.json()['items']
    for op,action,status in [('time-draft','correction_setting_save','success'),('time-live','correction_setting_apply','success'),
                             ('bad-time','correction_setting_save','failed'),('switch-back','correction_rollback','success'),
                             (rid,'correction_trial','success')]:
        row,=log(actor='questioner',op_id=op,action=action,result=status,since='2026-11-26',until='2026-11-28')
        assert row['op_id']==op and row['actor_username']=='questioner' and SHORT not in str(row)
        assert log(op_id=op,since='2026-11-01',until='2026-11-02')==[]
    assert log(op_id='time-live')[0]['detail']['后值或版本']==4
    assert log(op_id='switch-back')[0]['detail']['前值或版本']==release
    assert len(log(action='correction_publish',op_id='first'))==1
    with closing(lex.connect()) as db,db:
        db.execute("INSERT INTO operations VALUES('lost','publish',?,'{}',?,'pending',NULL)",(actor['id'],correction_release.now()))
    assert log(op_id='lost')[0]['pending_check']
    assert log(op_id='lost',actor='someone-else')==[]


def test_029_feedback_reader_and_auditor_same_real_feedback(flow):
    f=flow
    card,one=f.ask(SHORT,['VIP8充值多少美金'],{'mode':'confirm','choices':{'0':'recharge'}})
    eid=one['round_id']
    assert f.client.post('/api/kb/rounds/'+eid+'/feedback',json={'feedback':'down'}).status_code==200
    before=main.inputs.read(card['input_id'])
    suite=main.lexicon.view()
    expected=card['revision']['effective_text']
    f.auth.set_custom_role_perms(f.role['id'],['进管理模块','反馈汇总'])
    for url in ['/api/kb/admin/feedback?exec_id='+eid,'/api/kb/admin/feedback/'+eid]:
        res=f.client.get(url)
        assert res.status_code==200 and eid in res.text and SHORT not in res.text and 'correctionNotice' not in res.text
        if '?' not in url:
            assert res.json()['question']==expected
    query=dict(conversation_id=f.conv,target_type='input',target_id=card['input_id'])
    assert f.client.get(BASE+'/lookup',params=query).status_code==403
    f.auth.set_custom_role_perms(f.role['id'],['进管理模块','对话审计'])
    assert f.client.get('/api/kb/rounds/'+eid).status_code==403
    assert f.client.get(BASE+'/lookup',params=query).json()['raw_text']==SHORT
    assert main.inputs.read(card['input_id'])==before and suite==main.lexicon.view()
    records=[r for r in f.auth.repo.list_audits() if r.get('object')==card['input_id']]
    assert any(r['actor_id']==f.actor['id'] and r['created_at'] for r in records) and SHORT not in str(records)
    print('029 feedback',card['input_id'],eid)


@pytest.mark.parametrize('partial',[False,True])
def test_030_delete_scoped_copies_and_late_writes(flow,monkeypatch,tmp_path,partial):
    f=flow
    card,one=f.ask(SHORT,['VIP8充值多少美金'],{'mode':'confirm','choices':{'0':'recharge'}})
    f.auth.set_custom_role_perms(f.role['id'],['知识问答','对话审计','配置查看','配置编辑'])
    fields=dict(input_id=card['input_id'],conversation_id=f.conv,ordinal=0,expected_rev=1,rule_id='literal',
                target='recharge',scope='服装',positives=['合成虫子服装'],negatives=['VIP7需要虫子多少钱'])
    assert f.client.post(BASE+'/drafts',json=fields).status_code==200
    issues=IssueBook(MemoryIssueRepo())
    runs=Runs(tmp_path/'managed.json')
    monkeypatch.setattr(main,'issues',issues)
    monkeypatch.setattr(main,'test_book',runs)
    monkeypatch.setattr(main,'purge_book',PurgeBook(MemoryPurgeRepo()))
    issue=issues.create(f.actor['id'],dict(title=SHORT,symptom=SHORT,source_type='conv',source_id=f.conv))
    note=issues.add_note(issue['id'],f.actor['id'],SHORT)
    run_id='run-'+uuid4().hex
    runs.runs[run_id]=dict(id=run_id,source_conv=f.conv,input=SHORT,output=SHORT,snapshot={'messages':[{'content':SHORT}]})
    runs.save()
    root='/api/kb/admin/conversations/'+f.conv
    assert f.client.post(root+'/purge',json={'confirm':f.conv}).status_code==403
    assert f.client.post('/api/kb/conversations/'+f.conv+'/clear').status_code==200
    assert f.client.get(BASE+'/source/2').status_code==200
    user=f.messages.get_by_ids(f.conv,[one['user_msg_id']])[0]
    f.index.write_guard=main.inputs.surviving_conversation
    f.index.vec.delete_conv=lambda cid: f.index.vec.points.clear()
    if partial:
        monkeypatch.setattr(main.lexicon,'remove_sources',lambda _:(_ for _ in ()).throw(OSError()))
    _login(f.client,'admin','secret')
    res=f.client.post(root+'/purge',json={'confirm':f.conv})
    assert res.status_code==200 and res.json()['status']==('partial' if partial else 'done'),res.text
    assert f.client.get(BASE+'/source/2').status_code==404
    assert f.client.get(root+'/inputs/'+card['input_id']).status_code==404
    assert main.inputs.read(card['input_id']) is None and main.logs.get_round(one['round_id']) is None
    assert not f.messages.get_by_ids(f.conv,[one['user_msg_id']])
    with closing(main.lexicon.connect()) as db:
        assert bool(db.execute('SELECT * FROM sample_sources WHERE rev=2').fetchone())==partial
    assert SHORT not in str(issues.get(issue['id'])) and SHORT not in runs.path.read_text()
    assert SHORT not in str(main.lexicon.view()) and main.lexicon.view()['vocabulary']['rules'][-1]['rule_id']=='literal'
    input_dispatch.record_facts(main.inputs,one['round_id'],retrieval={'query_text':SHORT})
    assert input_dispatch.execution_facts(main.inputs,one['round_id']) is None
    assert not f.index.note_saved(user)
    assert asyncio.run(f.index.index_rows([user]))['indexed']==0 and not f.index.vec.points
    assert main._write_reply(f.conv,user,one['round_id'],dict(content=SHORT))['_purged']
    assert f.client.post('/api/kb/conversations/'+f.conv+'/inputs/'+card['input_id']+'/display',json={'action_id':'late'}).status_code==404
    print('030',partial,f.conv,res.json()['id'],issue['id'],run_id)


def test_030_recorded_m3_sample(questions,monkeypatch,tmp_path):
    """One-time M7 acceptance on the three recorded STEP-013 receipts in the isolated fixture."""
    import os
    from app.conv_store import ConvStore,MysqlConvRepo
    from app.msg_store import MsgStore,MysqlMsgRepo
    if os.getenv('CORRECTION_PURGE_RECORDED_M3')!='1':
        pytest.skip('requires the recorded M3 isolated fixture')
    client,_,role,auth,actor=questions
    conv='c7085aeb2c304459ac309d3106a58b65'
    ids=('in-1a21c1a4d56-04425061','in-1a21c1a4d71-9766cc9d','in-1a21c1a4d87-b48f5175')
    rows=[main.inputs.audit_read(conv,k) for k in ids]
    assert all(rows) and [r['state'] for r in rows]==['cancelled','expired','abandoned']
    assert [len(r['executions']) for r in rows]==[0,0,0] and rows[-1]['revisions'][0]['input_revision_id']=='ir-1a21c1a4d90-c7c220ae'
    monkeypatch.setattr(main,'convs',ConvStore(MysqlConvRepo()))
    monkeypatch.setattr(main,'msgs',MsgStore(MysqlMsgRepo()))
    from app.purge import MysqlPurgeRepo
    book=PurgeBook(MysqlPurgeRepo());book.ensure_schema()
    monkeypatch.setattr(main,'purge_book',book)
    monkeypatch.setattr(main,'mem_index',None)
    issues=IssueBook(MemoryIssueRepo());runs=Runs(tmp_path/'copies.json')
    monkeypatch.setattr(main,'issues',issues);monkeypatch.setattr(main,'test_book',runs)
    _login(client,'admin','secret')
    source=next(r for r in rows if r['spans'])
    result=client.post(BASE+'/drafts',json=dict(conversation_id=conv,input_id=source['input_id'],ordinal=0,
        target='recharge',expected_rev=1,rule_id='m3-sample-rule',scope='合成场景',
        positives=['合成场景里虫子的颜色'],negatives=['独立头像例句'],verified_false_positive=True))
    assert result.status_code==200,result.text
    issue=issues.create(actor['id'],dict(source_type='conv',source_id=conv,title=rows[0]['raw_text'],symptom=rows[-1]['raw_text']))
    issues.add_note(issue['id'],actor['id'],rows[1]['raw_text'])
    run_id='snap-'+uuid4().hex
    runs.runs[run_id]=dict(id=run_id,source_conv=conv,input=rows[0]['raw_text'],output=rows[1]['raw_text'],
                            snapshot={'messages':[{'content':rows[-1]['raw_text']}]})
    runs.save()
    op=client.post('/api/kb/admin/conversations/'+conv+'/purge',json={'confirm':conv})
    assert op.status_code==200 and op.json()['status']=='done',op.text
    for r in rows:
        assert main.inputs.read(r['input_id']) is None
        assert r['raw_text'] not in runs.path.read_text() and r['raw_text'] not in str(issues.get(issue['id']))
        assert client.get(BASE+'/lookup',params=dict(conversation_id=conv,target_type='input',target_id=r['input_id'])).status_code==404
    assert client.get(BASE+'/source/2').status_code==404
    print('030 M3 physical purge',conv,ids,op.json()['id'],'sample source rev 2, issue',issue['id'],'test copy',run_id)
