"""Atomic correction releases and their idempotent operation receipts."""
from __future__ import annotations

from contextlib import closing
from datetime import datetime, timezone
import json
import sqlite3
from uuid import uuid4

from .correction_lexicon import problems, Vocabulary, RevisionConflict
from .correction_trials import summary


def schema(db):
    db.execute('CREATE TABLE IF NOT EXISTS operations(op_id TEXT PRIMARY KEY, kind TEXT NOT NULL, '
               'actor TEXT NOT NULL, request TEXT NOT NULL, at TEXT NOT NULL, status TEXT NOT NULL, result TEXT)')


def now():
    return datetime.now(timezone.utc).isoformat()


def active(db):
    row=db.execute('SELECT * FROM releases ORDER BY rowid DESC LIMIT 1').fetchone()
    return dict(row) if row else None


def operation(lexicon, ident, actor):
    with closing(lexicon.connect()) as db:
        row=db.execute('SELECT * FROM operations WHERE op_id=? AND actor=?',(ident,actor)).fetchone()
        if row is None:
            raise LookupError('操作记录不存在')
        return {'op_id':ident,'status':row['status'],'kind':row['kind'],'at':row['at'],
                'result':json.loads(row['result']) if row['result'] else None}


def transact(lexicon, kind, actor, body, apply):
    """Reserve the receipt before applying. The mutation and its success receipt commit together."""
    ident=body['op_id']
    request=json.dumps(body,ensure_ascii=False,sort_keys=True)
    with closing(lexicon.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        existing=db.execute('SELECT * FROM operations WHERE op_id=?',(ident,)).fetchone()
        if existing:
            if (existing['actor'],existing['kind'],existing['request'])!=(actor,kind,request):
                raise RevisionConflict('操作号已用于其他提交')
            if existing['status']!='pending':
                return operation(lexicon,ident,actor)
        else:
            db.execute('INSERT INTO operations VALUES(?,?,?,?,?,?,NULL)',(ident,kind,actor,request,now(),'pending'))
    try:
        with closing(lexicon.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            row=db.execute('SELECT status FROM operations WHERE op_id=?',(ident,)).fetchone()
            if row['status']=='pending':
                result=apply(db)
                db.execute("UPDATE operations SET status='success',result=? WHERE op_id=?",
                           (json.dumps(result,ensure_ascii=False),ident))
    except (ValueError,LookupError,RevisionConflict,sqlite3.Error) as exc:
        # A concurrent retry may already have committed. Never overwrite its receipt.
        reason='词库写入失败' if isinstance(exc,sqlite3.Error) else str(exc)
        with closing(lexicon.connect()) as db, db:
            db.execute("UPDATE operations SET status='failed',result=? WHERE op_id=? AND status='pending'",
                       (json.dumps({'message':reason},ensure_ascii=False),ident))
    return operation(lexicon,ident,actor)


def review(lexicon, rev):
    with closing(lexicon.connect()) as db:
        db.execute('BEGIN')
        live=active(db)
        before=lexicon._snapshot(db,live['rev'] if live else 0)
        after=lexicon._snapshot(db,rev)
        diffs=[]
        for group,id_key in [('terms','term_id'),('rules','rule_id'),('params',None)]:
            left,right=before[group],after[group]
            if id_key:
                left={r[id_key]:r for r in left}
                right={r[id_key]:r for r in right}
            for key in sorted(left.keys()|right.keys()):
                if left.get(key)!=right.get(key):
                    diffs.append({'group':group,'id':key,'before':left.get(key),'after':right.get(key)})
        return {'rev':rev,'active':live,'diffs':diffs,'validation':summary(db,rev),
                'problems':problems(Vocabulary.model_validate(after))}


def publish(lexicon, actor, body):
    def apply(db):
        live=active(db)
        current=live['release_id'] if live else None
        rev=body['rev']
        latest=db.execute('SELECT MAX(rev) FROM revisions').fetchone()[0]
        if rev != latest or current != body['expected_release']:
            raise RevisionConflict('审阅后词库或草稿已变化，请重新审阅')
        validation=summary(db,rev)
        if not validation:
            raise ValueError('本修订缺少发布必测')
        failures=[x['name'] for x in validation['checks'] if not x['passed']]
        issues=problems(Vocabulary.model_validate(lexicon._snapshot(db,rev)))
        if issues or failures or not validation['passed']:
            raise ValueError('必测或规则未通过：'+'、'.join(issues+failures))
        return insert_release(db,rev,current,actor)
    return transact(lexicon,'publish',actor,body,apply)


def insert_release(db,rev,current,actor):
    release_id=uuid4().hex
    db.execute('INSERT INTO releases VALUES(?,?,?,?,?)',(release_id,rev,current,actor,now()))
    return {'before':current,'after':release_id,'rev':rev}


def versions(lexicon):
    with closing(lexicon.connect()) as db:
        return [dict(row) for row in db.execute('SELECT * FROM releases ORDER BY rowid DESC')]


def rollback(lexicon, actor, body):
    def apply(db):
        live=active(db)
        target=db.execute('SELECT * FROM releases WHERE release_id=?',(body['target'],)).fetchone()
        if not live or not target:
            raise LookupError('词库版本不存在')
        latest=db.execute('SELECT MAX(rev) FROM revisions').fetchone()[0]
        if live['release_id'] != body['expected_release'] or latest != body['expected_rev']:
            raise RevisionConflict('词库或草稿已变化，请重新比较')
        data=lexicon._snapshot(db,target['rev'])
        validation=summary(db,target['rev'])
        if not validation or not validation['passed'] or problems(Vocabulary.model_validate(data)):
            raise ValueError('历史版本未通过词库检查')
        if latest != target['rev'] and lexicon._snapshot(db,latest)!=data:
            if not body['replace_draft']:
                raise ValueError('回退会替换当前词库草稿，请先确认影响')
            db.execute('INSERT INTO revisions VALUES(?,?,?,?)',
                       (latest+1,json.dumps(data,ensure_ascii=False),actor,now()))
        result=insert_release(db,target['rev'],live['release_id'],actor)
        result['source_release']=target['release_id']
        return result
    return transact(lexicon,'rollback',actor,body,apply)
