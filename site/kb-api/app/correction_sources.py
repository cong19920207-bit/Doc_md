"""Store a protected source relation separately from the public vocabulary revision."""
from contextlib import closing

from fastapi import APIRouter, Request
from pydantic import Field

from . import listing
from .correction_lexicon import Fields, RevisionConflict, Rule, SaveDraft, Vocabulary


class SampleDraft(Fields):
    conversation_id: str
    input_id: str
    ordinal: int = Field(ge=0)
    expected_rev: int = Field(ge=0)
    rule_id: str = Field(min_length=1,max_length=80)
    target: str
    scope: str = Field(min_length=1,max_length=120)
    positives: list[str] = Field(min_length=1,max_length=12)
    negatives: list[str] = Field(min_length=1,max_length=12)
    verified_false_positive: bool = False


def router(store,lexicon,allowed,log_read):
    api=APIRouter(prefix='/api/kb/admin/input-corrections')
    @api.post('/drafts')
    def create(body: SampleDraft, request: Request):
        actor=request.state.account
        if not all(allowed(actor,p) for p in ('对话审计','配置查看','配置编辑')):
            return listing.error(403,'需要对话审计、配置查看及配置编辑权限','forbidden')
        try:
            with store.connect(autocommit=False) as conn,conn.cursor() as cur:
                cur.execute('SELECT id FROM kb_conversations WHERE id=%s AND purged_at IS NULL FOR SHARE',(body.conversation_id,))
                if not cur.fetchone():
                    raise LookupError
                cur.execute('SELECT input_id FROM kb_qa_inputs WHERE input_id=%s AND conversation_id=%s',(body.input_id,body.conversation_id))
                if not cur.fetchone():
                    raise LookupError
                data=store._read(cur,body.input_id)
                if body.ordinal>=len(data['spans']):
                    raise LookupError
                if not log_read(request,body.input_id):
                    return listing.error(503,'审计暂不可用','audit_unavailable')
                span=data['spans'][body.ordinal]
                config=Vocabulary.model_validate(lexicon.view(body.expected_rev)['vocabulary'])
                term=next((t for t in config.terms if t.term_id==body.target and t.enabled),None)
                if not term:
                    raise ValueError('请选择现有的启用标准词')
                public=[*body.positives,*body.negatives,body.scope,body.rule_id]
                private=(data['raw_text'],body.input_id,body.conversation_id,data['account_id'],data['request_id'])
                if any(not v.strip() or any(p and p in v for p in private) for v in public):
                    raise ValueError('请单独编写通用规则及合成正反例，移除原文或用户标识')
                if set(body.positives)&set(body.negatives):
                    raise ValueError('正反例必须独立')
                original=span['original']
                rule=Rule(rule_id=body.rule_id,form=original,target=term.term_id,scope=body.scope,
                          strategy='protect' if body.verified_false_positive else 'exact',
                          action='keep' if body.verified_false_positive else 'suggest',source=term.source,
                          positives=body.positives,negatives=body.negatives,priority=100)
                config.rules.append(rule)
                link=(body.conversation_id,body.input_id,body.ordinal,body.rule_id,int(body.verified_false_positive))
                result=lexicon.save(SaveDraft(expected_rev=body.expected_rev,vocabulary=config),actor['id'],sample=link)
                return {'rev':result['rev'],'rule_id':body.rule_id}
        except RevisionConflict as err:
            return listing.error(409,str(err),'revision_conflict')
        except LookupError:
            return listing.error(404,'样本不可见','not_found')
        except ValueError as err:
            return listing.error(400,str(err),'invalid_request')
        except Exception:
            return listing.error(503,'草稿保存失败','write_failed')

    @api.get('/source/{rev}')
    def read(rev:int,request:Request):
        if not all(allowed(request.state.account,p) for p in ('对话审计','配置查看')):
            return listing.error(403,'需要对话审计和配置查看权限','forbidden')
        with closing(lexicon.connect()) as db:
            row=db.execute('SELECT * FROM sample_sources WHERE rev=?',(rev,)).fetchone()
        if row:
            sample=store.audit_read(row['conv_id'],row['input_id'])
            if sample:
                if not log_read(request,row['input_id']):
                    return listing.error(503,'审计暂不可用','audit_unavailable')
                return dict(row)
        return listing.error(404,'来源不存在或已删除','not_found')
    return api
