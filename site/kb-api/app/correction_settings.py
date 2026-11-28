import json
import math

from .correction_lexicon import RevisionConflict
from .correction_release import now, transact
from contextlib import closing

DEFAULTS={'enabled': True, 'wait_hours': 8}


def schema(db):
    db.execute('CREATE TABLE IF NOT EXISTS runtime_settings(name TEXT PRIMARY KEY, rev INTEGER NOT NULL, '
               'draft TEXT NOT NULL, value TEXT NOT NULL, live_rev INTEGER NOT NULL, actor TEXT, changed_at TEXT)')


def item(db,name):
    if name not in DEFAULTS:
        raise ValueError('未知运行设置')
    row=db.execute('SELECT * FROM runtime_settings WHERE name=?',(name,)).fetchone()
    if not row:
        return dict(name=name,rev=0,draft=DEFAULTS[name],value=DEFAULTS[name],live_rev=0,actor=None,changed_at=None)
    return dict(dict(row),draft=json.loads(row['draft']),value=json.loads(row['value']))


def read(lexicon):
    with closing(lexicon.connect()) as db:
        db.execute('BEGIN')
        return {name:item(db,name) for name in DEFAULTS}


def store(lexicon,actor,body,publish=False):
    name=body['name']
    def apply(db):
        old=item(db,name)
        if old['rev']!=body['expected_rev']:
            raise RevisionConflict('设置草稿已经变化，请重新核对')
        if publish:
            if old['rev']==old['live_rev']:
                raise ValueError('尚无待生效修订')
            db.execute('UPDATE runtime_settings SET value=draft,live_rev=rev,actor=?,changed_at=? WHERE name=?',
                       (actor,now(),name))
            return {'name':name,'before':old['value'],'after':old['draft'],'rev':old['rev']}
        value=body['value']
        if name=='enabled':
            if type(value) is not bool:
                raise ValueError('检测开关必须是布尔值')
        elif type(value) not in (int,float) or not math.isfinite(value) or value<=0:
            raise ValueError('等待时长须为正数，单位为小时')
        db.execute('INSERT INTO runtime_settings(name,rev,draft,value,live_rev) VALUES(?,?,?,?,0) '
                   'ON CONFLICT(name) DO UPDATE SET rev=excluded.rev,draft=excluded.draft',
                   (name,old['rev']+1,json.dumps(value),json.dumps(old['value'])))
        return {'name':name,'before':old['draft'],'after':value,'rev':old['rev']+1}
    return transact(lexicon,'setting_apply' if publish else 'setting_save',actor,body,apply)
