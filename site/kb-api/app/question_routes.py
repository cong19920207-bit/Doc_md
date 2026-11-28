from fastapi.responses import JSONResponse
from .question_inputs import OpenQuestion
from fastapi import APIRouter, Request
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field
import pymysql
import sqlite3
from . import listing


class SendInput(BaseModel):
    model_config=ConfigDict(extra='forbid')
    conversation_id: str = Field(min_length=1,max_length=64)
    client_request_id: str = Field(min_length=1,max_length=64)
    query: str = Field(min_length=1)
    replace_waiting: Optional[str] = Field(default=None, max_length=64)


class CardAction(BaseModel):
    action_id: str = Field(min_length=1,max_length=80)


class Decision(CardAction):
    model_config=ConfigDict(extra='forbid')
    mode: Literal['confirm','edit','original','cancel']
    text: Optional[str] = None
    choices: dict[str,str] = Field(default_factory=dict)


def guarded(request, has_perm, operation):
    account=request.state.account
    if not has_perm(account,'知识问答'):
        return listing.error(403,'没有知识问答权限','forbidden')
    try:
        return operation(account['id'])
    except OpenQuestion as exc:
        return JSONResponse({'ok':False, 'code':'open_question', 'message':str(exc), 'card':exc.card}, status_code=409)
    except LookupError as exc:
        return listing.error(404,str(exc),'not_found')
    except (ValueError, OverflowError) as exc:
        return listing.error(409,str(exc),'invalid_input')
    except (pymysql.MySQLError,sqlite3.Error,OSError):
        return listing.error(503,'输入未能完成保存或读取，请用原请求重试','input_unavailable')


def input_router(store,lexicon,has_perm):
    router=APIRouter(prefix='/api/kb')
    @router.post('/inputs')
    def send(request: Request,body: SendInput):
        return guarded(request,has_perm,lambda account:
                       store.prepare(lexicon,account,body.conversation_id,body.client_request_id,body.query,body.replace_waiting))

    @router.get('/conversations/{conv}/return-state')
    def return_state(request: Request, conv: str):
        return guarded(request,has_perm,lambda account:store.return_state(account,conv))

    @router.get('/conversations/{conv}/current-input')
    def current(request: Request, conv: str):
        return guarded(request,has_perm,lambda account: {'card':store.current(account,conv)})

    @router.get('/conversations/{conv}/inputs/{ident}')
    def restore(request: Request,conv: str,ident: str):
        return guarded(request,has_perm,lambda account:store.restore(account,conv,ident))

    @router.post('/conversations/{conv}/inputs/{ident}/display')
    def display(request: Request,conv: str,ident: str,body: CardAction):
        return guarded(request,has_perm,lambda account:store.display(account,conv,ident,body.action_id))

    @router.post('/conversations/{conv}/inputs/{ident}/decision')
    def decision(request: Request,conv: str,ident: str,body: Decision):
        return guarded(request,has_perm,lambda account:store.decide(account,conv,ident,body.model_dump()))

    @router.post('/conversations/{conv}/inputs/{ident}/abandon')
    def abandon(request: Request,conv: str,ident: str,body: CardAction):
        return guarded(request,has_perm,lambda account:store.abandon(account,conv,ident,body.action_id))

    return router
