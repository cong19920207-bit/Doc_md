"""Acceptance-only observations, scoped to a loopback server and synthetic conversations."""
from collections import defaultdict
from contextvars import ContextVar
from hashlib import sha256
from pathlib import Path
import json
import os
from fastapi import Request


def install(main, docs, features):
    from app import correction_model, correction_detection
    from app.llm_usage import observe_requests
    from app.models_ext import ModelClients

    calls = defaultdict(list)
    conversation = ContextVar('acceptance_conv', default=None)
    execution = ContextVar('acceptance_exec', default=None)
    mode = os.environ['HAYYO_CORRECTION_V2']
    controlled = {}
    original = correction_detection.detect
    def detect(lexicon, raw, *, conversation_id=None, history=()):
        token = conversation.set(conversation_id)
        try:
            with observe_requests(lambda fact: calls[conversation_id].append({'stage':'transmission', **fact})):
                return original(lexicon, raw, conversation_id=conversation_id, history=history)
        finally:
            conversation.reset(token)
    correction_detection.detect = detect

    correction = ModelClients.correction
    async def observe_model(self, messages):
        calls[conversation.get()].append(dict(stage='correction', messages=messages))
        if mode == 'controlled':
            return controlled['content']
        result = await correction(self, messages)
        calls[conversation.get()].append(dict(stage='correction_output', content=result))
        return result
    ModelClients.correction = observe_model

    scan = correction_detection.scan
    def observe_scan(raw, vocabulary, **kwargs):
        hits, protected, history = scan(raw, vocabulary, **kwargs)
        calls[conversation.get()].append(dict(stage='lexicon', raw=raw, protected=protected,
                                            hits=[[*loc, rows] for loc, rows in hits.items()]))
        return hits, protected, history
    correction_detection.scan = observe_scan
    consume = main._consume_input
    async def observe_job(exec_id, feed):
        token = execution.set(exec_id)
        try:
            return await consume(exec_id, feed)
        finally:
            execution.reset(token)
    main._consume_input = observe_job
    route = main.router.route
    async def observe_route(original, turns, cfg, carry=None):
        calls[execution.get()].append(dict(stage='router', query=original))
        return await route(original, turns, cfg, carry)
    main.router.route = observe_route
    retrieve = main.pipeline.retrieve
    async def observe_retrieve(original, rewrite_query, named_ids, cfg):
        callback = cfg.get('_observe_retrieval')
        def observed(data):
            calls[execution.get()].append(dict(stage='retrieval', **data))
            if callback:
                callback(data)
        return await retrieve(original, rewrite_query, named_ids, dict(cfg, _observe_retrieval=observed))
    main.pipeline.retrieve = observe_retrieve

    @main.app.get('/api/kb/acceptance/v2/{conv}/{ident}')
    def facts(conv: str, ident: str, request: Request):
        assert main.convs.get_owned(request.state.account['id'],conv)
        facts = main.inputs.audit_read(conv,ident)
        assert facts
        jobs = facts['executions']
        events = list(calls[conv])
        for job in jobs:
            events.extend(dict(e, exec_id=job['exec_id']) for e in calls[job['exec_id']])
        with main.inputs.connect() as conn,conn.cursor() as cur:
            cur.execute('SELECT role,content FROM kb_conv_messages WHERE conv_id=%s ORDER BY seq',(conv,))
            messages = cur.fetchall()
            cur.execute('SELECT COUNT(*) n FROM qa_rounds WHERE conv_id=%s',(conv,))
            rounds = cur.fetchone()['n']
        return dict(input_id=ident, state=facts['state'], detection=facts['detection'], spans=facts['spans'],
                    revisions=facts['revisions'], executions=jobs, calls=events, messages=messages, rounds=rounds)

    @main.app.get('/api/kb/acceptance/v2-environment')
    def environment():
        from app.chunking import scan_briefs
        vocab = main.lexicon.view()
        owner=Path(__file__).resolve().parents[1]
        files=[*sorted((owner/'app').glob('correction_*.py')),*(owner/'app'/n for n in
               ('models_ext.py','question_inputs.py','main.py','input_constraints.py','input_dispatch.py')),
               *(owner.parent/'feature-interaction'/n for n in ('qa.js','qa.css'))]
        bag = next(c for c in scan_briefs() if c.chunk_id == 'mall.page-bag')
        indexed = main.store.lookup_payload(bag.path, bag.chunk_id) or {}
        assert indexed.get('content_hash') == bag.content_hash
        return dict(indexed_bag_hash=bag.content_hash, source_sha256={p.name:sha256(p.read_bytes()).hexdigest() for p in files},
                    launch='tests/correction_real_server.py', cwd=str(owner), port=main.settings.MYSQL_PORT,
                    mode=mode,model=main.settings.LLM_MODEL,prompt=correction_model.INSTRUCTION,
                    version=vocab['release'], vocabulary_sha256=correction_detection.digest(vocab['vocabulary']),
                    briefs={f:sha256((docs/'prd/design'/f/'brief/current.md').read_bytes()).hexdigest() for f in features},
                    db=main.settings.MYSQL_DATABASE, index_ready=main.index_ready)

    if mode == 'controlled':
        from app.correction_lexicon import Vocabulary, Rule, Term
        from app.correction_release import insert_release
        from contextlib import closing
        base = main.lexicon.view()['vocabulary']
        @main.app.post('/api/kb/acceptance/v2-condition')
        def condition(body:dict, request:Request):
            assert request.state.account and main.settings.MYSQL_DATABASE == 'correction_test_v2'
            controlled['content'] = body['content']
            vocab = Vocabulary.model_validate(base)
            for i,(form, value) in enumerate(body.get('rules', [])):
                key = 'fixture-' + str(i)
                vocab.terms.append(Term(term_id=key,text=value,domain='隔离',source=vocab.terms[0].source))
                vocab.rules.append(Rule(rule_id=key,form=form,target=key,strategy='exact',action='suggest',priority=100-i))
            # Synthetic competing outputs need not satisfy an admin publication suite.
            # Bind the fixture snapshot to a distinct release; regular detection still reads it normally.
            from app.correction_lexicon import SaveDraft
            current = main.lexicon.view()
            rev = main.lexicon.save(SaveDraft(expected_rev=current['rev'], vocabulary=vocab),'fixture')['rev']
            with closing(main.lexicon.connect()) as db, db:
                return insert_release(db,rev,current['release']['release_id'],'v2-constructed')
