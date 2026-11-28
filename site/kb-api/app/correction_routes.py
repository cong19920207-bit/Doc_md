from fastapi import APIRouter, Request

from typing import Literal, Optional, Any
from pydantic import Field
from . import listing, correction_trials, correction_release, correction_settings
from .correction_lexicon import Fields
from .correction_lexicon import RevisionConflict, SaveDraft


class ReleaseRequest(Fields):
    rev: int = Field(ge=1)
    expected_release: Optional[str] = None
    op_id: str = Field(min_length=1,max_length=128)
    reason: str = Field(min_length=1,max_length=255)


class RollbackRequest(Fields):
    expected_rev: int = Field(ge=1)
    expected_release: str
    target: str
    replace_draft: bool = False
    op_id: str = Field(min_length=1,max_length=128)
    reason: str = Field(min_length=1,max_length=255)


class SettingRequest(Fields):
    name: Literal['enabled','wait_hours']
    expected_rev: int = Field(ge=0)
    op_id: str = Field(min_length=1,max_length=128)


class SettingDraft(SettingRequest):
    value: Any


class TrialRequest(Fields):
    rev: int = Field(ge=1)
    mode: Literal['free','suite']
    query: str = Field(default='', max_length=12000)
    history: list[dict] = Field(default_factory=list, max_length=3)


def configuration_router(lexicon, has_perm):
    router = APIRouter(prefix='/api/kb/config/correction')

    @router.get('')
    def view(request: Request, rev: int = None):
        if not has_perm(request.state.account, '配置查看'):
            return listing.error(403, '需要配置查看权限', 'forbidden')
        try:
            return lexicon.view(rev)
        except LookupError as exc:
            return listing.error(404, str(exc), 'not_found')

    @router.get('/first-draft')
    def template(request: Request):
        from .correction_seed import first_draft
        if not has_perm(request.state.account, '配置查看'):
            return listing.error(403, '需要配置查看权限', 'forbidden')
        return first_draft()

    @router.put('')
    def save(request: Request, draft: SaveDraft):
        account = request.state.account
        if not all(has_perm(account, p) for p in ['配置查看', '配置编辑']):
            return listing.error(403, '需要配置查看与编辑权限', 'forbidden')
        try:
            return lexicon.save(draft, account['id'])
        except RevisionConflict as exc:
            return listing.error(409, str(exc), 'draft_conflict')
        except ValueError as exc:
            return listing.error(422, str(exc), 'invalid_draft')

    def may_test(account):
        return all(has_perm(account, p) for p in ('配置查看', 'Prompt查看', 'Prompt调试'))

    @router.post('/trials')
    def run_trial(request: Request, body: TrialRequest):
        account=request.state.account
        if not may_test(account):
            return listing.error(403, '缺少词库试跑权限', 'forbidden')
        history=[dict(turn, conversation_id='synthetic') for turn in body.history]
        try:
            return correction_trials.run(lexicon, body.rev, body.mode, account['id'], body.query, history)
        except LookupError as exc:
            return listing.error(404, str(exc), 'not_found')
        except ValueError as exc:
            return listing.error(422, str(exc), 'invalid_run')

    @router.get('/trials/{ident}')
    def read_trial(request: Request, ident: str):
        account=request.state.account
        if not may_test(account):
            return listing.error(403, '缺少词库试跑权限', 'forbidden')
        result=correction_trials.detail(lexicon, ident, account)
        return result if result else listing.error(404, '没有可读取的试跑记录', 'not_found')

    def may_publish(account):
        return all(has_perm(account, p) for p in ('配置查看','Prompt查看','配置发布'))

    @router.get('/review')
    def review(request: Request, rev: int):
        if not may_publish(request.state.account):
            return listing.error(403, '需要词库发布权限', 'forbidden')
        try:
            return correction_release.review(lexicon, rev)
        except LookupError as exc:
            return listing.error(404, str(exc), 'not_found')

    @router.post('/publish')
    def publish(request: Request, body: ReleaseRequest):
        account=request.state.account
        if not may_publish(account):
            return listing.error(403, '需要词库发布权限', 'forbidden')
        try:
            return correction_release.publish(lexicon,account['id'],body.model_dump())
        except RevisionConflict as exc:
            return listing.error(409, str(exc), 'op_conflict')

    @router.get('/versions')
    def versions(request: Request):
        if not has_perm(request.state.account,'配置查看'):
            return listing.error(403, '需要配置查看权限', 'forbidden')
        return correction_release.versions(lexicon)

    @router.post('/rollback')
    def rollback(request: Request, body: RollbackRequest):
        account=request.state.account
        if not may_publish(account):
            return listing.error(403, '需要词库发布权限', 'forbidden')
        try:
            return correction_release.rollback(lexicon,account['id'],body.model_dump())
        except RevisionConflict as exc:
            return listing.error(409, str(exc), 'op_conflict')

    @router.get('/settings')
    def read_settings(request: Request):
        if not has_perm(request.state.account,'配置查看'):
            return listing.error(403, '需要配置查看权限', 'forbidden')
        return correction_settings.read(lexicon)

    def setting_change(request, body, apply):
        account=request.state.account
        allowed = may_publish(account) if apply else all(has_perm(account,p) for p in ('配置查看','配置编辑'))
        if not allowed:
            return listing.error(403, '缺少设置操作权限', 'forbidden')
        try:
            return correction_settings.store(lexicon,account['id'],body.model_dump(),apply)
        except RevisionConflict as exc:
            return listing.error(409, str(exc), 'op_conflict')

    @router.post('/settings/save')
    def save_setting(request: Request, body: SettingDraft):
        return setting_change(request,body,False)

    @router.post('/settings/apply')
    def apply_setting(request: Request, body: SettingRequest):
        return setting_change(request,body,True)

    @router.get('/operations/{ident}')
    def receipt(request: Request, ident: str):
        account=request.state.account
        if not (may_publish(account) or all(has_perm(account,p) for p in ('配置查看','配置编辑'))):
            return listing.error(403, '没有操作读取权限', 'forbidden')
        try:
            return correction_release.operation(lexicon,ident,account['id'])
        except LookupError as exc:
            return listing.error(404, str(exc), 'not_found')

    return router
