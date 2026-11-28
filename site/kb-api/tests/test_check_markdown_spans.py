"""Check 定位容错：仅格式差异唯一映射回原文，实质差异仍拒绝。"""
import json
from pathlib import Path

import pytest

from app.evidence import CheckError, parse_check


def output(span, ids=None):
    return json.dumps({'check_status': 'fail', 'issues': [
        {'answer_span': span, 'evidence_ids': ids or ['E1'], 'reason': '原文要求登记。'}
    ], 'conflict': False}, ensure_ascii=False)


@pytest.mark.parametrize('draft,span,restored', [
    ('**无需登记**即可领取。', '无需登记即可领取', '无需登记**即可领取'),
    ('__无需登记__即可领取。', '无需登记即可领取', '无需登记__即可领取'),
    ('*无需登记*即可领取。', '无需登记即可领取', '无需登记*即可领取'),
    ('_无需登记_即可领取。', '无需登记即可领取', '无需登记_即可领取'),
    ('`无需登记`即可领取。', '无需登记即可领取', '无需登记`即可领取'),
    ('**无需登记**即可领取。', '*无需登记即可领取*', '无需登记**即可领取'),
    ('**无需 *事前登记* 即可**领取。', '无需事前登记即可领取', '无需 *事前登记* 即可**领取'),
])
def test_format_only_span_restores_original_without_changing_verdict(draft, span, restored):
    got = parse_check(output(span), ['E1'], draft)
    assert got == {'check_status': 'fail', 'issues': [
        {'answer_span': restored, 'evidence_ids': ['E1'], 'reason': '原文要求登记。'}
    ], 'conflict': False}
    assert restored in draft


@pytest.mark.parametrize('draft,span', [
    ('**无需登记**即可领取；`无需登记`即可领取。', '无需登记即可领取'),
    ('**必须登记**即可领取。', '无需登记即可领取'),
    ('**200 金币** = 1 财富值。', '20 金币 = 1 财富值'),
    ('**200 金币** = 1 财富值。', '200 美元 = 1 财富值'),
    ('**无需登记**，即可领取。', '无需登记即可领取'),
    ('无需登记**即可领取。', '无需登记即可领取'),
    ('计算 `2*3*4` 得到结果。', '计算 234 得到结果'),
    ('计算 2*3*4 得到结果。', '计算 234 得到结果'),
    ('金额*比例*手续费', '金额比例手续费'),
    ('领取数量为 ***，无需登记。', '领取数量为 ，无需登记'),
    ('~~无需登记~~即可领取。', '无需登记即可领取'),
    ('[无需登记](https://example.com/rule)即可领取。', '无需登记即可领取'),
    (r'\**无需登记**即可领取。', '无需登记即可领取'),
])
def test_ambiguity_and_business_changes_are_not_format_tolerance(draft, span):
    with pytest.raises(CheckError) as error:
        parse_check(output(span), ['E1'], draft)
    assert (error.value.code, error.value.detail) == ('check_invalid', 'answer_span')


def test_existing_exact_and_empty_spans_and_protocol_stay_compatible():
    assert parse_check(output('无需登记'), ['E1'], '**无需登记**')['issues'][0]['answer_span'] == '无需登记'
    assert parse_check(output(''), ['E1'], '**无需登记**')['issues'][0]['answer_span'] == ''
    body = json.loads(output('无需登记即可领取')); body.pop('conflict')
    assert parse_check(json.dumps(body), ['E1'], '**无需登记**即可领取')['conflict'] is None
    with pytest.raises(CheckError, match='evidence_ids'):
        parse_check(output('无需登记即可领取', ['E9']), ['E1'], '**无需登记**即可领取')
    with pytest.raises(CheckError, match='missing:conflict'):
        parse_check('{"check_status":"pass","issues":[]}', ['E1'], '**无需登记**')


@pytest.mark.parametrize('record', [
    'check-scope-terms-retest-20261012/00-fixed_linkpay_16-repeat1.json',
    'check-batch-diagnosis-20261012/02-fixed_linkpay_16-repeat3.json',
])
def test_real_failed_outputs_keep_all_issues_and_restore_source_span(record):
    evidence = Path(__file__).resolve().parents[2] / 'docs/design/kb-qa-task-check/execution/evidence/M5'
    row = json.loads((evidence / record).read_text())
    draft = row['messages'][1]['content'].rpartition('待检查答案：\n')[2].removesuffix('\n\n只输出 JSON。')
    raw = json.loads(row['raw'])
    got = parse_check(row['raw'], [f'E{i}' for i in range(1,17)], draft)
    assert got['check_status'] == raw['check_status'] == 'fail'  # 容错不把误报改为pass。
    assert len(got['issues']) == len(raw['issues'])
    for actual, original in zip(got['issues'], raw['issues']):
        assert actual['answer_span'] in draft
        assert actual['evidence_ids'] == original['evidence_ids']
        assert actual['reason'] == original['reason']
