"""Isolated HTTP entry for suites that exercise the business workflow after the input gate.

The public /ask route retains its old-page upgrade behavior. Input admission itself is
exercised via production routes and durable MySQL in test_question_inputs.
"""
from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse

from app import main


def business_flow_app():
    app=FastAPI(lifespan=main.lifespan,routes=list(main.app.router.routes))
    app.middleware("http")(main.auth_guard)

    @app.post('/api/kb/test/accepted-flow')
    async def exercise_workflow(request:Request):
        if not main.auth.has_perm(request.state.account,'知识问答'):
            return main._deny(403,'没有知识问答权限')
        return StreamingResponse(main._ask_events(request,await request.json()),media_type='text/event-stream')

    return app
