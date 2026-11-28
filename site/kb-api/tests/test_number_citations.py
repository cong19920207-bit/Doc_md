# -*- coding: utf-8 -*-
import pytest
from app.evidence import number_issue
from app.pipeline import numbers_ok
from app.util import extract_numbers, strip_citation_markers

BLOCKS=[{'chunk_id':'fixture-1','content':'VIP是付费身份。'}]

@pytest.mark.parametrize('answer',['VIP是付费身份。出处 fixture-1','VIP是付费身份。〔fixture-1〕','VIP是付费身份。[fixture-1]'])
def test_actual_chunk_id_digits_are_citation_identity_not_new_business_numbers(answer):
    assert number_issue(answer,BLOCKS) is None
    assert numbers_ok(answer,BLOCKS) is True

@pytest.mark.parametrize('answer',['价格999，出处fixture-1','价格12，出处伪造fixture-12','价格21，出处fixture-1-extra'])
def test_citation_handling_does_not_hide_unsupported_numeric_claims(answer):
    assert number_issue(answer,BLOCKS) is not None
    assert numbers_ok(answer,BLOCKS) is False


def test_bare_numeric_chunk_identity_does_not_hide_a_business_number():
    assert number_issue('价格为 999',[{'chunk_id':'999','content':'没有价格定义'}]) is not None
    assert numbers_ok('价格为 999',[{'chunk_id':'999','content':'没有价格定义'}]) is False


@pytest.mark.parametrize('answer', [
    '1. VIP11需999金币。',
    '2) VIP11需999金币。',
    '3、VIP11需999金币。',
    '（4） VIP11需999金币。',
    '  5. VIP11需999金币。',
])
def test_structural_list_prefix_keeps_business_numbers(answer):
    assert extract_numbers(strip_citation_markers(answer)) == {'11', '999'}


@pytest.mark.parametrize('answer', [
    'T2：VIP11需999金币。',
    '- T2：VIP11需999金币。',
    '## T2：VIP11需999金币。',
    '**T2**：VIP11需999金币。',
    'T2任务：VIP11需999金币。',
    'T2 核验：VIP11需999金币。',
    '- **T2** 核验：VIP11需999金币。',
    '1. T2：VIP11需999金币。',
])
def test_structural_actual_task_label_keeps_business_numbers(answer):
    cleaned = strip_citation_markers(answer, task_ids=('T2',))
    assert extract_numbers(cleaned) == {'11', '999'}


@pytest.mark.parametrize('answer', [
    'VIP11需999金币。[E2]',
    'VIP11需999金币。（E2）',
    'VIP11需999金币。〔E2〕',
    'VIP11需999金币。[E2、E9]',
    'VIP11需999金币。出处：E2 / E9',
])
def test_structural_actual_evidence_reference_keeps_business_numbers(answer):
    cleaned = strip_citation_markers(answer, evidence_ids=('E2', 'E9'))
    assert extract_numbers(cleaned) == {'11', '999'}


@pytest.mark.parametrize(('answer', 'expected'), [
    ('T20：金额999金币。', {'20', '999'}),
    ('T2-extra：金额999金币。', {'2', '999'}),
    ('金额为T2，VIP11需999金币。', {'2', '11', '999'}),
    ('[E20]金额999金币。', {'20', '999'}),
    ('[E2-extra]金额999金币。', {'2', '999'}),
    ('[E2、E99]金额999金币。', {'99', '999'}),
    ('E2是业务字段，金额999金币。', {'2', '999'}),
    ('1.5%是比例，金额999金币。', {'1.5', '999'}),
    ('金额999金币，条目1. 尚待核验。', {'999', '1'}),
    ('2026-10-13提问；注册72小时未经证实；20000/200=100。',
     {'2026', '10', '13', '72', '20000', '200', '100'}),
])
def test_structural_filter_does_not_generalize_business_or_unknown_numbers(answer, expected):
    cleaned = strip_citation_markers(answer, task_ids=('T2',), evidence_ids=('E2', 'E9'))
    assert extract_numbers(cleaned) == expected


def test_structural_task_and_evidence_ids_require_explicit_context():
    cleaned = strip_citation_markers('T2：业务说明。[E9]')
    assert extract_numbers(cleaned) == {'2', '9'}


def test_structural_context_cannot_mark_vip_or_bare_amount_as_an_id():
    cleaned = strip_citation_markers('VIP11：价格999。[999]',
                                     task_ids=('VIP11', '999'), evidence_ids=('VIP11', '999'))
    # [999]沿用既有出处序号行为；正文中的等级和金额必须保留。
    assert extract_numbers(cleaned) == {'11', '999'}
