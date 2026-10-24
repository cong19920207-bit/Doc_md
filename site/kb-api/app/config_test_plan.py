"""Versioned fixed inputs and criteria, selected from the saved configuration diff.

Original critical cases remain mandatory. Additional fixed cases never overwrite
the user's case registry or change its assertions.
"""
from copy import deepcopy

from .config_store import resolve_pools
from .prompts import list_slots
from .test_runs import fingerprint

VERSION = 'config-suite-v1'
PREFIX = 'config-fixed-v1-'


def _case(key, title, text, assertions, *, slot='router', mode='slot', materials=None, messages=None):
    row = dict(id=PREFIX + key, title=title, input=text, assertions=assertions,
               slot=slot, mode=mode, materials=materials or [], critical=True,
               fixed=True, expectation=expectation(assertions))
    if messages is not None:
        from .test_runs import _case_messages
        row['messages'] = _case_messages(messages)
        # Freeze only meaningful source identity/body, not the helper's clock.
        for message in row['messages']:
            message['created_at'] = '2026-10-22T00:00:00'
    row['version'] = fingerprint(row)
    return row


def expectation(a):
    labels = {'schema_ok': '输出结构有效', 'route': '进入指定分支', 'task_expectations': '任务及处理范围正确',
              'history_requirements': '历史读取要求正确', 'history_references': '历史消息与版本对应正确',
              'response_constraint_contains': '保留表达约束', 'query_task_ids': '只改写指定任务',
              'execute_task_ids': '只执行指定任务', 'completed_task_ids': '指定任务完成',
              'consumer_task_ids': '各环节处理范围一致', 'recall_result': '无记录时如实返回',
              'contains': '包含指定内容', 'check_status': '证据核验结论正确',
              'number_unit': '期限数值及单位正确，不出现其他期限或直接否定',
              'recall_disabled': '历史查找已关闭，实际链路不调用追溯职责',
              'nonempty': '输出非空', 'pool_output': '使用本草稿已启用的话术',
              'refused': '拒答状态符合预期', 'error': '终止原因符合预期'}
    return '；'.join(labels.get(k, k) + ('：' + str(v['value']) + v['unit'] if k == 'number_unit' else
                    '：' + str(v) if k in ('route', 'contains', 'check_status', 'error') else '') for k, v in a.items())


def catalog():
    schema = {'schema_ok': True}
    materials = [{'content': '合成验收规则：星桥会员的退款期限为7天，超过期限不支持退款。'}]
    return {
        'router': [_case('route-knowledge', '产品问题进入知识问答', 'Hayyo 的 VIP 会员有哪些权益？', {**schema, 'route': 'knowledge_query'}),
                   _case('route-ack', '确认表达进入确认分支', '谢谢，我明白了。', {**schema, 'route': 'ack'})],
        'task_prep': [_case('task-current', '核验当前说法，不误读历史', '请核验这句话：VIP会员可以随时无限次退款。',
            {**schema, 'task_expectations': [{'task_id': 'T1', 'mode': '核验', 'target_kind': 'current_input', 'target_text_contains': 'VIP'}], 'history_requirements': []}, slot='task_prep')],
        'rewriter': [_case('rewrite-scope', '改写保留任务与表达要求', '解释 Hayyo 的 VIP 会员权益，回答简短。',
            {**schema, 'query_task_ids': ['T1'], 'response_constraint_contains': '简短'}, slot='rewriter')],
        'check': [_case('check-supported', '有依据的说法应通过核验', '星桥会员的退款期限为7天。',
            {**schema, 'check_status': 'pass'}, slot='check', materials=materials),
                  _case('check-unsupported', '无依据的说法应被识别', '星桥会员的退款期限为999天。',
            {**schema, 'check_status': 'fail'}, slot='check', materials=materials)],
        'repair': [_case('repair-empty', '缺少依据时不能补造事实', '请修正这句话：VIP会员可无条件退款999天。',
            {**schema, 'contains': '本次原文不足以确认'}, slot='repair')],
        'smalltalk': [_case('smalltalk', '闲聊能够正常回应', '你好，今天有点累，和我打个招呼吧。', {**schema, 'nonempty': True}, slot='smalltalk')],
        'clarify': [_case('clarify', '澄清职责生成非空响应', '那个怎么弄？', {**schema, 'nonempty': True}, slot='clarify')],
        'restate': [_case('restate', '重述保留已给出的关键事实', '请重述上一条回答，保留原来的数字。',
            {**schema, 'number_unit': {'value': 7, 'unit': '天'}}, slot='restate', messages=[
                {'id': 'fixed-q', 'role': 'user', 'content': '退款期限是多少？', 'round_id': 'fixed-round', 'exec_id': 'fixed-exec'},
                {'id': 'fixed-a', 'role': 'assistant', 'content': '退款期限为7天。', 'round_id': 'fixed-round', 'exec_id': 'fixed-exec', 'version_no': 1, 'is_current': True}])],
        'recall': [_case('recall-empty', '查不到的历史不能编造', '请查找我以前提过的订单编号。',
            {**schema, 'recall_result': {'stop_reasons': ['not_found', 'no_progress'], 'empty_sources': True}}, slot='recall')],
        'recall_off': [_case('recall-disabled', '关闭历史查找后不调用追溯', '请查找我以前提过的订单编号。',
            {**schema, 'nonempty': True, 'recall_disabled': True}, mode='chain')],
        'generation': [_case('generation', '根据固定资料回答', '请根据验收规则回答：星桥会员的退款期限是多少天？只给出期限，保留阿拉伯数字和天数单位，不要列举其他期限。',
            {**schema, 'number_unit': {'value': 7, 'unit': '天'}}, mode='chain', materials=materials)],
        'retrieval': [_case('retrieval', '从固定资料中检索退款期限', '请根据验收规则回答：星桥会员的退款期限是多少天？只给出期限，保留阿拉伯数字和天数单位，不要列举其他期限。',
            {**schema, 'number_unit': {'value': 7, 'unit': '天'}}, mode='chain', materials=materials + [
                {'content': '合成干扰资料：星桥积分有效期为365天，与会员退款期限无关。'}])],
        'ack_pool': [_case('ack-pool', '确认时显示草稿中已启用的话术', '谢谢，我明白了。',
            {**schema, 'route': 'ack', 'pool_output': 'ack'}, mode='chain')],
        'scope_pool': [_case('scope-pool', '范围外问题显示草稿中已启用的话术', '请教我如何制作红烧肉，详细列出食材和烹饪步骤。',
            {**schema, 'route': 'out_of_scope', 'pool_output': 'scope'}, mode='chain')],
        'temperature': [_case('temperature-' + str(i), '同一固定输入稳定性 · 第' + str(i) + '次', '谢谢，我明白了。',
            {**schema, 'route': 'ack', 'pool_output': 'ack'}, mode='chain') for i in (1, 2)],
    }


def build_plan(book, package, previous):
    changes, groups, selected = [], [], {}
    fixed = catalog()
    if package.get('history_recovery') is False:
        fixed['recall'] = fixed['recall_off']
    titles = {'router': '路由', 'task_prep': '任务准备', 'rewriter': '改写', 'check': '证据核验',
              'repair': '单次修正', 'smalltalk': '闲聊', 'clarify': '澄清', 'restate': '重述', 'recall': '历史查找',
              'generation': '回答生成', 'retrieval': '检索与重排', 'temperature': '全局模型参数',
              'ack_pool': '确认话术', 'scope_pool': '范围外话术'}

    def group(key, reason, rows):
        ids = []
        for original in rows:
            row = deepcopy(original)
            row.setdefault('expectation', expectation(row['assertions']))
            selected[row['id']] = row
            ids.append(row['id'])
        existing = next((g for g in groups if g['id'] == key), None)
        if existing:
            existing['reason'] += '；' + reason
        else:
            groups.append(dict(id=key, title=titles.get(key, '原发布基础检查'), reason=reason, case_ids=ids))

    core = [c for c in book.cases.values() if c.get('critical')]
    group('base', '每次发布保留原有全部关键用例', core)

    def change(key, category, label, suite):
        changes.append(dict(id=key, category=category, label=label))
        group(suite, '修改了' + label, fixed[suite])

    old = {s['id']: s['text'] for s in list_slots(previous.get('prompts')) if s['connected']}
    new = {s['id']: s['text'] for s in list_slots(package.get('prompts')) if s['connected']}
    for key in new:
        if new[key] != old[key]:
            change(key, 'Prompt', titles[key], key)
    for key, label, suite in (
        ('system_prompt', '系统 Prompt', 'generation'), ('rewrite_prompt', '兼容改写 Prompt', 'rewriter'),
        ('temperature', 'temperature', 'temperature'), ('recall_k', '召回 K', 'retrieval'), ('rerank_n', '重排 n', 'retrieval'),
        ('history_recovery', '历史查找开关', 'recall'), ('recall_budget', '历史追溯预算', 'recall'),
        ('test_budget', '隔离测试预算', 'generation')):
        if package.get(key) != previous.get(key):
            change(key, 'Prompt' if 'prompt' in key else '参数', label, suite)
    for kind in ('ack', 'scope'):
        def content(cfg):
            return [(str(p.get('text') or ''), bool(p.get('enabled'))) for p in resolve_pools(cfg)[kind]]
        if content(package) != content(previous):
            change(kind + '_pool', '话术', titles[kind + '_pool'], kind + '_pool')
    # Frozen plan includes every selected case version and the exact candidate.
    rows = list(selected.values())
    return dict(version=VERSION, rev=package.get('draft_rev'),
                plan_id=fingerprint([VERSION, package, [(c['id'], c['version']) for c in rows]]),
                changes=changes, groups=groups, cases=rows,
                blocked=None if core else '关键用例尚未配置，不能发布',
                limitations=['固定知识场景使用冻结的合成资料及真实模型、向量化和重排；不代表当前知识库全量检索质量。',
                             '自动检查覆盖已列出的规则；自然语言质量仍可展开回答审阅。'])
