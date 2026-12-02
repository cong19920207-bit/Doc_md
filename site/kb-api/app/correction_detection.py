"""Select an actual release for a new detection; old inputs are read from InputStore."""
from __future__ import annotations

from contextlib import closing
import hashlib
import json
import logging
import os
from pathlib import Path
import sqlite3
from tempfile import NamedTemporaryFile

from pydantic import ValidationError
from .correction_lexicon import Vocabulary
from . import correction_model
from .correction_match import scan
from .correction_merge import merge
from .correction_release import active
from .correction_settings import item

log=logging.getLogger(__name__)


def live_snapshot(db, lexicon):
    release=active(db)
    if not release:
        raise LookupError('no_active_release')
    body=lexicon._snapshot(db,release['rev'])
    return {'release_id':release['release_id'],'rev':release['rev'],'vocabulary':Vocabulary.model_validate(body).model_dump()}


def digest(snapshot):
    return hashlib.sha256(json.dumps(snapshot,sort_keys=True,ensure_ascii=False).encode()).hexdigest()


def remember(path, snapshot):
    record={'snapshot':snapshot,'sha256':digest(snapshot)}
    try:
        if path.is_file() and path.read_text('utf8')==json.dumps(record,ensure_ascii=False):
            return
        with NamedTemporaryFile(dir=path.parent,delete=False,mode='w',encoding='utf8') as out:
            json.dump(record,out,ensure_ascii=False)
            temporary=out.name
        try:
            os.replace(temporary,path)
        finally:
            Path(temporary).unlink(missing_ok=True)
    except OSError:
        log.warning('Could not persist verified correction fallback')


def fallback(path):
    rec=json.loads(path.read_text('utf8'))
    snap=rec['snapshot']
    if digest(snap)!=rec['sha256'] or not snap['release_id']:
        raise ValueError('invalid_fallback')
    Vocabulary.model_validate(snap['vocabulary'])
    return snap


def detect(lexicon, raw, *, conversation_id=None, history=()):
    backup=lexicon.path.with_name(lexicon.path.name+'.last-good.json')
    empty={'spans':[],'preview':raw,'history_refs':[]}
    state='unavailable'
    try:
        with closing(lexicon.connect()) as db:
            db.execute('BEGIN')
            if not item(db,'enabled')['value']:
                return dict(empty,detection={'mode':'disabled','release_id':None,'outcome':'disabled'})
            snap=live_snapshot(db,lexicon)
        state='active'
    except (LookupError,ValueError,TypeError,sqlite3.Error):
        try:
            snap=fallback(backup)
            state='fallback'
        except (OSError,KeyError,ValueError,TypeError):
            return dict(empty,detection={'mode':'unavailable','release_id':None,'outcome':'unavailable'})
    model_state, proposals = correction_model.inspect(raw)
    scanned = scan(raw, snap['vocabulary'], conversation_id=conversation_id, history=history)
    result = merge(raw, proposals, scanned)
    if state=='active':
        remember(backup,snap)
    actions={s['action'] for s in result['spans']}
    outcome='suggestions' if 'suggest' in actions else 'auto' if 'auto' in actions else 'no_suggestion'
    return dict(result,detection={'mode':state,'release_id':snap['release_id'],'rev':snap['rev'],'outcome':outcome,
                                 'version':2,'model':model_state,'history_refs':result['history_refs']})
