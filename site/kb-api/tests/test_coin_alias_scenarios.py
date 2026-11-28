"""Hayyo 金币别名的逐位置用例。〔B〕表示仅此处应在问答输入中展开为金币。"""
import re

import pytest

from app.correction_match import match
from app.correction_seed import first_draft
from app.input_constraints import execution_text


SCENARIOS = {
    '充值与VIP': [
        '到VIP8需要冲值多少〔B〕',
        '我昨天充了100〔B〕',
        '充值10美元能拿多少〔B〕？',
        '升到VIP8总共要充满多少〔B〕？',
        '首充6元能得到多少〔B〕？',
    ],
    '钱包与退款': [
        '钱包里还剩多少〔B〕？',
        '这笔充值退回了80〔B〕',
        '我的金币钱包余额：300〔B〕',
        '钱包里现在一共有多少〔B〕？',
        '充值失败退还的50〔B〕到账了吗？',
    ],
    '礼物与商城': [
        '买这个礼物要多少〔B〕？',
        '送这份礼物扣了20〔B〕',
        '商城里的头像框标价99〔B〕',
        '这件礼物的价格是300〔B〕',
        '买这个座驾需要支付多少〔B〕？',
    ],
    '转账与奖励': [
        '币商给我转了100〔B〕',
        '钱包到账200〔B〕',
        '充值返还了50〔B〕',
        '邀请奖励写着可得50〔B〕，会发到金币钱包吗？',
        '从金币钱包转给好友30〔B〕怎么查记录？',
    ],
    '兑换与其他币种': [
        '100〔B〕能换多少美元？',
        '1美元等于多少〔B〕，会进金币钱包吗？',
        '充了多少BTC？',
        '支付100BRL能拿多少〔B〕？',
        '公司估值还剩2B（十亿美元）',
    ],
    '金额书写格式': [
        '充值１２０〔ｂ〕',
        '充值 1.5 万 〔Ｂ〕',
        '充值1,000〔B〕',
        '充值1万2千〔B〕',
        '充了十万〔B〕',
    ],
    '用户与交易对象': [
        'B用户充了多少钱？',
        '用户B给A充了100元',
        'A给B转了100元',
        '这笔退款应该退给B还是A？',
        'A和B的金币余额分别是多少？',
    ],
    '选项编号与专名': [
        '充值套餐B多少钱？',
        '充值活动的A/B测试里，B组留存怎么样？',
        '订单PAY-B100充值成功了吗？',
        'B站会员充值多少钱？',
        'B端商户支付后怎么查单？',
    ],
    '字节与传输速率': [
        '充值页面的文件大小为100B',
        '服务器内存还剩100B',
        '缓存还剩100B',
        '下载速度还剩100B/s',
        '商城图片从2MB压缩到了100KB',
    ],
    '引用与含义不明': [
        '逐字查找「B用户冲了多少B」',
        '日志里的代码是`充值100B`',
        '他说“充了100B”，我自己充了20〔B〕',
        'B是什么意思？',
        '订单里单独写了个B',
    ],
    '同句多义与并列金额': [
        'B用户冲了多少〔B〕',
        '用户B给用户A转了100〔B〕',
        '套餐B充100〔B〕送20〔B〕',
        'B用户先充了100〔B〕又花了30〔B〕',
        '充值10〔B〕、20〔B〕和30〔B〕分别有什么奖励？',
        'A充了100〔B〕，B充了200〔B〕，两人一共300〔B〕',
    ],
}


def expected_question(marked):
    parts = re.split(r'〔([BbＢｂ])〕', marked)
    positions = []
    offset = 0
    for index, part in enumerate(parts):
        if index % 2:
            positions.append((offset, offset + 1))
        offset += len(part)
    return ''.join(parts), positions, '金币'.join(parts[::2])


def observe(raw, vocabulary):
    result = match(raw, vocabulary)
    spans = result['spans']
    aliases = [(s['start_cp'], s['end_cp']) for s in spans if s.get('query_alias') == '金币']
    actions = [s['action'] for s in spans if s['action'] != 'keep']
    # These inputs should continue without a correction card or automatic text edits.
    if actions:
        return aliases, result['preview'], None, actions
    decisions = [dict(ordinal=i, action='protected') for i in range(len(spans))]
    binding = dict(raw_text=raw, effective_text=result['preview'], source='original', spans=spans, decisions=decisions)
    return aliases, result['preview'], execution_text(binding), actions


@pytest.fixture(scope='module')
def vocabulary():
    return first_draft().model_dump()


@pytest.mark.parametrize('marked', [
    pytest.param(marked, id=f'{group}-{index}')
    for group, questions in SCENARIOS.items() for index, marked in enumerate(questions, 1)
])
def test_coin_alias_scenario(marked, vocabulary):
    raw, positions, expected = expected_question(marked)
    actual = observe(raw, vocabulary)
    assert actual == (positions, raw, expected, []), f'{raw} → {actual[2]}（期望：{expected}）'
