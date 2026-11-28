"""Revisioned correction vocabulary. Its SQLite transactions are independent of QA configuration."""
from __future__ import annotations

from contextlib import closing
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sqlite3
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from . import settings


class Fields(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Term(Fields):
    term_id: str = Field(min_length=1, max_length=80)
    text: str = Field(min_length=1, max_length=120)
    language: str = 'zh'
    readings: list[str] = Field(default_factory=list)
    domain: str = Field(min_length=1)
    features: list[str] = Field(default_factory=list)
    source: str = Field(min_length=1)
    enabled: bool = True


class Rule(Fields):
    rule_id: str = Field(min_length=1, max_length=80)
    form: str = Field(min_length=1, max_length=120)
    target: str
    strategy: Literal['exact', 'alias', 'phonetic', 'fuzzy', 'protect']
    action: Literal['keep', 'auto', 'suggest']
    scope: str = ''
    requires: list[str] = Field(default_factory=list)
    excludes: list[str] = Field(default_factory=list)
    priority: int = 0
    source: str = ''
    positives: list[str] = Field(default_factory=list)
    negatives: list[str] = Field(default_factory=list)
    reviewed: bool = False
    enabled: bool = True


class Parameters(Fields):
    near_pairs: list[str] = Field(default_factory=lambda: ['z/zh'])
    threshold: float = Field(default=1, gt=0, le=1)
    objects: list[str] = Field(default_factory=lambda: ['VIP', '等级'])
    actions: list[str] = Field(default_factory=lambda: ['需要', '要', '得'])
    amounts: list[str] = Field(default_factory=lambda: ['多少美金', '多少美元', '多少钱'])
    excludes: list[str] = Field(default_factory=lambda: ['皮肤', '头像'])


class Vocabulary(Fields):
    terms: list[Term] = Field(default_factory=list)
    rules: list[Rule] = Field(default_factory=list)
    params: Parameters = Field(default_factory=Parameters)


class SaveDraft(Fields):
    expected_rev: int = Field(ge=0)
    vocabulary: Vocabulary


def known_source(locator):
    path, sep, anchor = locator.partition('#')
    if not sep or not re.fullmatch(r'prd/design/[a-z0-9_-]+/brief/current\.md', path):
        return False
    file = settings.CORE_DOCS_ROOT / path
    if not file.is_file() or not re.fullmatch(r'[A-Za-z0-9._-]+', anchor):
        return False
    return bool(re.search(r'\bid=' + re.escape(anchor) + r'(?=\s|-->)', file.read_text('utf-8')))


def problems(vocab):
    errors = []
    terms = {t.term_id: t for t in vocab.terms}
    for term in vocab.terms:
        if not known_source(term.source):
            errors.append(f'{term.term_id}：找不到标准词来源小节')
    for rows, field in [(vocab.terms, 'term_id'), (vocab.rules, 'rule_id')]:
        seen = set()
        for row in rows:
            key = getattr(row, field)
            if key in seen:
                errors.append(f'{key}：标识重复')
            seen.add(key)
    autos = {}
    protective = []
    for rule in vocab.rules:
        if not rule.enabled:
            continue
        if rule.target not in terms or not terms[rule.target].enabled:
            errors.append(f'{rule.rule_id}：目标 {rule.target} 不存在或已停用')
        if rule.action == 'keep' and rule.strategy in {'protect', 'alias'}:
            protective.append(rule)
        if rule.action == 'auto':
            if rule.strategy != 'exact' or not rule.reviewed:
                errors.append(f'{rule.rule_id}：自动采用需要已审核的精确规则')
            if not known_source(rule.source) or not all(any(x.strip() for x in cases) for cases in [rule.positives, rule.negatives]):
                errors.append(f'{rule.rule_id}：自动采用需来源小节及正反例')
            autos.setdefault(rule.form.casefold(), []).append(rule)
    for form, rules in autos.items():
        for index, rule in enumerate(rules):
            for other in [*rules[:index], *protective]:
                if other.form.casefold() == form and (not other.scope or not rule.scope or other.scope == rule.scope):
                    errors.append(f'{rule.rule_id} 与 {other.rule_id}：相同范围的自动或保护规则冲突')
    return errors


class RevisionConflict(Exception):
    pass


class Lexicon:
    def __init__(self, path=None):
        self.path = path or settings.DATA_DIR / 'correction-lexicon.sqlite3'

    def connect(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        db = sqlite3.connect(self.path)
        db.row_factory = sqlite3.Row
        db.execute('CREATE TABLE IF NOT EXISTS revisions(rev INTEGER PRIMARY KEY, body TEXT NOT NULL, '
                   'actor TEXT NOT NULL, created_at TEXT NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS releases(release_id TEXT PRIMARY KEY, rev INTEGER NOT NULL, '
                   'previous_id TEXT, actor TEXT NOT NULL, created_at TEXT NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS sample_sources(rev INTEGER PRIMARY KEY, conv_id TEXT NOT NULL, '
                   'input_id TEXT NOT NULL, ordinal INTEGER NOT NULL, rule_id TEXT NOT NULL, confirmed INTEGER NOT NULL)')
        from .correction_trials import trial_schema
        trial_schema(db)
        from .correction_release import schema
        schema(db)
        from .correction_settings import schema as runtime_schema
        runtime_schema(db)
        return db

    @staticmethod
    def _snapshot(db, rev):
        if rev == 0:
            return Vocabulary().model_dump()
        row = db.execute('SELECT body FROM revisions WHERE rev=?', (rev,)).fetchone()
        if not row:
            raise LookupError('找不到词库修订')
        return json.loads(row['body'])

    def view(self, rev=None):
        with closing(self.connect()) as db:
            db.execute('BEGIN')
            latest = db.execute('SELECT COALESCE(MAX(rev),0) FROM revisions').fetchone()[0]
            selected = latest if rev is None else rev
            release = db.execute('SELECT release_id,rev FROM releases ORDER BY rowid DESC LIMIT 1').fetchone()
            from .correction_trials import summary
            body = self._snapshot(db, selected)
            return {'rev': selected, 'latest_rev': latest, 'vocabulary': body,
                    'release': dict(release) if release else None, 'validation': summary(db, selected),
                    'problems': problems(Vocabulary.model_validate(body))}

    def remove_sources(self, conversation_id):
        if self.path.is_file():
            with closing(self.connect()) as db, db:
                db.execute('DELETE FROM sample_sources WHERE conv_id=?',(conversation_id,))

    def save(self, draft, actor, sample=None):
        with closing(self.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            latest = db.execute('SELECT COALESCE(MAX(rev),0) FROM revisions').fetchone()[0]
            if latest != draft.expected_rev:
                raise RevisionConflict(f'草稿已更新至修订 {latest}。本地编辑已保留，请比对后再保存。')
            # Drafts may contain unresolved references. Ambiguous identities cannot be addressed later.
            for rows, key in [(draft.vocabulary.terms, 'term_id'), (draft.vocabulary.rules, 'rule_id')]:
                keys = [getattr(row, key) for row in rows]
                if len(keys) != len(set(keys)):
                    raise ValueError('词条或规则标识重复')
            db.execute('INSERT INTO revisions VALUES(?,?,?,?)',
                       (latest + 1, draft.vocabulary.model_dump_json(), actor, datetime.now(timezone.utc).isoformat()))
            if sample:
                db.execute('INSERT INTO sample_sources VALUES(?,?,?,?,?,?)',(latest+1,*sample))
        return self.view(latest + 1)
