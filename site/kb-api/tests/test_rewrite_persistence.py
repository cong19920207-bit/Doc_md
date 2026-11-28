"""Release evidence must contain the actual parsed rewrite, including its task scope."""
import json
import pytest
from app.pipeline import parse_rewrite_v3
from tests.test_m5_orchestration import (env, _new_conv, _ask, _last, _router_json,
    _prep_json, _task, _rw_json, _chk05_rewrite_queue)  # noqa: F401


@pytest.mark.parametrize('second',[False,True])
def test_runtime_rewrite_remains_parseable_with_exact_task_scope(env,monkeypatch,second):
    cid=_new_conv(env['client']);env['models'].replies=[_router_json('knowledge_query',False)]
    if second:
        env['prep'].replies=[_prep_json([_task('T1','查未指定渠道退款'),_task('T2','解释VIP')],rc='简短')]
        first=parse_rewrite_v3(_rw_json(status='needs_context',query='',missing=[{'task_id':'T1','type':'user_condition','clue':'退款渠道'}],rc='简短'),['T1','T2'])
        expected=parse_rewrite_v3(_rw_json(query='VIP规则',rc='简短',query_task_ids=['T2']),['T2'])
        _chk05_rewrite_queue(env,monkeypatch,[first,expected]);query='查未指定渠道退款并解释VIP，简短回答'
    else:
        env['prep'].replies=[_prep_json([_task('T1','解释VIP')],rc='简短')]
        expected=parse_rewrite_v3(_rw_json(query='VIP规则',rc='简短'),['T1']);env['pipe'].rw=expected;query='解释VIP，简短回答'
    done=_last(_ask(env['client'],cid,query,'persist-exact-rewrite'),'done');assert done
    persisted=env['logs'].rows[done['exec_id']]['rewrite']
    parsed=parse_rewrite_v3(json.dumps(persisted,ensure_ascii=False),expected['query_task_ids'])
    for key in ['schema_version','query_task_ids','standalone_query','same_topic','named_feature_ids','response_constraint','missing_context']:
        assert parsed[key]==expected[key]
