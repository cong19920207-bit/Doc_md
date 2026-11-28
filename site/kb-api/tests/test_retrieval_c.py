import asyncio
import pytest
from app.pipeline import RewriteInvalid, block_key


def block(cid, feature='vip'):
    return dict(path='rules.md', chunk_id=cid, feature_id=feature, content=cid, collection='hayyo-client')


class Models:
    def __init__(self): self.queries=[]
    async def embed(self, texts): return [[0.] for t in texts]
    async def rerank(self, query, documents, top_n):
        self.queries.append(query)
        if query == 'task two': return [documents.index('b')]
        return list(range(min(top_n,len(documents))))


class Store:
    def hybrid_search(self, query, vector, k, collections, feature_id=None):
        return [block('a'),block('b')] if query != 'task two' else [block('b')]


def pipeline():
    from app.retrieval_c import TaskRetrievalPipeline
    p=TaskRetrievalPipeline(Store(), Models(), lambda:{}, local_n=1)
    p.task_queries=[dict(task_id='T1',query='task one',named_feature_ids=[]),dict(task_id='T2',query='task two',named_feature_ids=[])]
    return p


def cfg():
    return {'recall_k':64,'rerank_n':2,'_task_ids':['T1','T2'],'_effective_input':{'text':'effective','task_ids':['T1','T2']}}


def test_c_runs_task_specific_ranking_and_keeps_shared_provenance():
    p=pipeline()
    async def run():
        r=await p.retrieve('raw','whole',[],cfg())
        selected=await p.rerank('whole',r['candidates'],[],[],False,cfg())
        assert [b['chunk_id'] for b in selected]==['a','b']
        assert p.models.queries==['task one','task two','whole']
        assert p.trace['final_task_candidates']=={'T1':['rules.md::a'],'T2':['rules.md::b']}
        assert len({block_key(b) for b in r['candidates']})==2
    asyncio.run(run())


def test_c_rejects_stale_scope_before_retrieval():
    p=pipeline(); c=cfg(); c['_task_ids']=['T1']
    with pytest.raises(RewriteInvalid): asyncio.run(p.retrieve('raw','whole',[],c))


def test_query_plan_cannot_introduce_unknown_tasks():
    from app.retrieval_c import validate_task_queries
    with pytest.raises(RewriteInvalid):
        validate_task_queries([{'task_id':'T9','query':'invented','named_feature_ids':[]}],['T1'])


def test_empty_pool_does_not_call_reranker():
    p=pipeline()
    assert asyncio.run(p.rerank('whole',[],[],[],False,cfg()))==[]
    assert p.models.queries==[]


def test_c_does_not_silently_fallback_after_local_failure():
    p=pipeline()
    async def fail(*args,**kwargs): raise RuntimeError('provider unavailable')
    p.models.rerank=fail
    async def run():
        r=await p.retrieve('raw','whole',[],cfg())
        await p.rerank('whole',r['candidates'],[],[],False,cfg())
    with pytest.raises(RuntimeError): asyncio.run(run())


def test_rewriter_bridges_exact_active_scope_and_confirmed_history():
    import json
    p=pipeline()
    class Reply(Models):
        async def rewrite(self, messages, temperature):
            self.request=messages
            return json.dumps({'status':'ready','schema_version':'rewrite-v4',
                'standalone_query':'whole','response_constraint':'简短','missing_context':[],
                'confidence':1,'named_feature_ids':[],'same_topic':True,'query_task_ids':['T1','T2'],
                'task_queries':[{'task_id':'T1','query':'付款人规则','named_feature_ids':[]},
                                {'task_id':'T2','query':'收货人规则','named_feature_ids':[]}]})
    p.models=Reply();c=cfg();c['_effective_input']['history_text']='已确认原交易：付款人甲，收货人乙'
    result=asyncio.run(p.rewrite('raw',[],c))
    assert result['rewrite_query']=='whole'
    assert [r['query'] for r in p.task_queries]==['付款人规则','收货人规则']
    assert '付款人甲，收货人乙' in p.models.request[1]['content']


def test_global_lane_preserves_relational_block_missing_from_local_lanes():
    p=pipeline()
    class RelationalStore(Store):
        def hybrid_search(self, query, *args, **kwargs):
            if query.startswith('effective\n'): return [block('relationship')]
            return super().hybrid_search(query,*args,**kwargs)
    p.store=RelationalStore();c=cfg();c['rerank_n']=3
    async def run():
        r=await p.retrieve('raw','whole',[],c)
        result=await p.rerank('whole',r['candidates'],[],[],False,c)
        assert {b['chunk_id'] for b in result}=={'a','b','relationship'}
    asyncio.run(run())


def test_different_source_conflicts_are_not_deduplicated_by_text():
    p=pipeline();c=cfg();c['rerank_n']=4
    class ConflictStore(Store):
        def hybrid_search(self, *args, **kwargs):
            return [dict(block('rule'),path='source-a.md'),dict(block('rule'),path='source-b.md')]
    p.store=ConflictStore()
    async def run():
        r=await p.retrieve('raw','whole',[],c)
        assert {b['path'] for b in r['candidates']}=={'source-a.md','source-b.md'}
    asyncio.run(run())


def test_effective_scope_does_not_reintroduce_unrelated_l1_history():
    import json
    p=pipeline()
    class Reply(Models):
        async def rewrite(self,messages,temperature):
            self.request=messages
            return json.dumps({'status':'ready','schema_version':'rewrite-v4','standalone_query':'whole',
                'response_constraint':'','missing_context':[],'confidence':1,'named_feature_ids':[],
                'same_topic':False,'query_task_ids':['T1','T2'],
                'task_queries':[{'task_id':'T1','query':'one','named_feature_ids':[]},
                                {'task_id':'T2','query':'two','named_feature_ids':[]}]})
    p.models=Reply()
    asyncio.run(p.rewrite('raw',[{'role':'assistant','text':'unrelated-private-history'}],cfg()))
    assert 'unrelated-private-history' not in p.models.request[1]['content']
