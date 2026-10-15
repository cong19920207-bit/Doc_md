"""Isolated browser acceptance server. Never imported by the production app.

Run from kb-api: .venv/bin/python tests/session_lock_browser_server.py
The real API/SSE and message stores run with memory repos; only model/retrieval
boundaries are replaced. All controls and synthetic data die with this process.
"""
from __future__ import annotations

import asyncio
import json
from collections import Counter
from fastapi import Request


class ControlledPipeline:
    def __init__(self):
        self.queues = {}
        self.generated = Counter()

    def queue(self, query):
        return self.queues.setdefault(query, asyncio.Queue())

    async def rewrite(self, original, history, cfg):
        return {"rewrite_query": original, "same_topic": False, "named_feature_ids": []}

    async def retrieve(self, original, rewrite_query, named_ids, cfg):
        return {"mode": "hybrid", "lanes": {}, "candidates": [{"query": original}]}

    async def rerank(self, query, candidates, named, prev_blocks, same_topic, cfg):
        marker = candidates[0]["query"]
        return [{"path": marker + ".md", "chunk_id": marker + "_chunk", "content": marker + " source",
                 "excerpt": marker + " source", "feature_id": "vip", "collection": "hayyo-client"}]

    async def stream_answer(self, original, rw, c_gen, cfg):
        self.generated[original] += 1
        yield original + " partial "
        while True:
            action, text = await self.queue(original).get()
            if action == "fail":
                from app.models_ext import ModelError
                raise ModelError("gen_fail", "controlled failure")
            yield text
            if action == "finish":
                return

    def token(self, query, text):
        self.queue(query).put_nowait(("token", text))

    def finish(self, query, text="final"):
        self.queue(query).put_nowait(("finish", text))


def build_app():
    import tempfile
    import os
    import sys
    from pathlib import Path

    api = Path(__file__).resolve().parents[1]
    root = api.parents[1]
    sys.path.insert(0, str(api))
    os.environ.update(DATA_DIR=tempfile.mkdtemp(prefix="hayyo-session-browser-"), KB_AUTH_MEMORY="1",
                      DASHSCOPE_API_KEY="", DEEPSEEK_API_KEY="", KB_PBKDF2_ITERATIONS="1000",
                      CORE_DOCS_ROOT=str(root / "site/core-docs"), ALIASES_PATH=str(api / "feature_aliases.json"))
    from fastapi import Request
    from fastapi.staticfiles import StaticFiles
    from fastapi.responses import JSONResponse
    from app import main, settings
    from app.auth_store import AuthStore, MemoryAuthRepo, ROLE_USER_ID
    from app.conv_store import ConvStore, MemoryConvRepo
    from app.msg_store import MsgStore, MemoryMsgRepo
    from conftest import DefaultRouter, DefaultTaskPreparer, DefaultChecker
    from test_m5_orchestration import FakeLogs

    main.auth = AuthStore(MemoryAuthRepo())
    main.auth.ensure_schema()
    main.auth.bootstrap_if_empty("admin", "local-test-only")
    main.auth.create_account("session-test", "local-test-only", ROLE_USER_ID)
    main.convs = ConvStore(MemoryConvRepo())
    main.msgs = MsgStore(MemoryMsgRepo())
    main.logs = FakeLogs()
    main.logs.heatmap = lambda: {"items": [], "unclassified": 0}
    main.router, main.task_preparer, main.evidence_checker = DefaultRouter(), DefaultTaskPreparer(), DefaultChecker()
    pipe = main.pipeline = ControlledPipeline()
    main._fail_type = lambda *a, **kw: None
    main._health = lambda: {"qdrant_ready": True, "config_ready": True, "index_ready": True,
                            "key_dashscope": "测试替身", "key_deepseek": "测试替身", "chunk_count": 1}

    async def noop():
        pass

    main._startup_index = main._startup_memory = noop
    faults = {"drop": set(), "put_gate": None, "writes": [], "user_fail": False}
    real_append = main.msgs.append_user

    def append_user(*args, **kwargs):
        if faults["user_fail"]:
            faults["user_fail"] = False
            raise RuntimeError("controlled user save failure")
        return real_append(*args, **kwargs)

    main.msgs.append_user = append_user

    # Insert below auth middleware: all real API operations keep their Session check.
    @main.app.middleware("http")
    async def control_network(request, call_next):
        path = request.url.path
        if request.method == "PUT" and path.startswith("/api/kb/conversations/"):
            if faults["put_gate"] is not None:
                await faults["put_gate"].wait()
            faults["writes"].append("PUT " + path)
        if path.endswith("/clear"):
            faults["writes"].append("CLEAR " + path)
        res = await call_next(request)
        if path == "/api/kb/ask" and res.status_code == 200:
            original = res.body_iterator

            async def subscription():
                async for chunk in original:
                    text = chunk.decode() if isinstance(chunk, bytes) else chunk
                    # Truncate only the subscription; server task continues.
                    if "event: token" in text:
                        for query in list(faults["drop"]):
                            if query in text:
                                faults["drop"].remove(query)
                                return
                    yield chunk
            res.body_iterator = subscription()
        return res

    # These endpoints are test-only and exposed only on the loopback test listener.
    @main.app.post("/__test/control")
    async def control(request: Request):
        body = await request.json()
        action, query = body["action"], body.get("query", "")
        if action == "token":
            pipe.token(query, body.get("text", " continuation "))
        elif action == "finish":
            pipe.finish(query, body.get("text", " final"))
        elif action == "drop":
            faults["drop"].add(query)
        elif action == "hold_put":
            faults["put_gate"] = asyncio.Event()
        elif action == "release_put":
            if faults["put_gate"] is not None:
                faults["put_gate"].set()
        elif action == "user_fail":
            faults["user_fail"] = True
        elif action == "gen_fail":
            pipe.queue(query).put_nowait(("fail", ""))
        return {"ok": True}

    @main.app.get("/__test/facts")
    async def facts():
        return {"generated": dict(pipe.generated), "writes": faults["writes"],
                "conversations": list(main.convs.repo.rows.values()),
                "messages": list(main.msgs.repo.rows), "executions": main.logs.rows}

    @main.app.post("/__test/login")
    async def login_test():
        # Use the actual login route via browser; this helper only returns fixture credentials.
        return {"username": "session-test", "password": "local-test-only"}

    main.app.mount("/feature-interaction", StaticFiles(directory=root / "site/feature-interaction", html=True))
    main.app.mount("/login", StaticFiles(directory=root / "site/login", html=True))
    return main.app


if __name__ == "__main__":
    import socket
    import uvicorn

    app = build_app()
    listener = socket.socket()
    listener.bind(("127.0.0.1", 0))
    print(json.dumps({"url": "http://127.0.0.1:%s/feature-interaction/" % listener.getsockname()[1],
                      "username": "session-test", "password": "local-test-only"}), flush=True)
    server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
    asyncio.run(server.serve(sockets=[listener]))
