"""First-release draft and fixed synthetic acceptance examples from the approved PRD."""
from .correction_lexicon import Vocabulary

SHORT = 'VIP等级8级需要虫子多少美金'
LONG = 'VIP体验卷怎么领，VIP等级8级需要虫子多少美金，VIP8头像里的虫子是什么？'
COUPON = 'prd/design/coupon/brief/current.md#coupon.scope'
RECHARGE = 'prd/design/recharge/brief/current.md#recharge.logic-first'
COIN_ALIAS_CASES = [
    ('用户代号与金币同句', 'B用户冲了多少B', 7),
    ('VIP 充值金额的单位', '到VIP8需要冲值多少B', 11),
]


def first_draft():
    terms = []
    rules = []
    entries = [
        ('recharge', '充值', 'recharge', 'recharge.scope', ['chong','zhi']),
        ('gold-coin', '金币', 'recharge', 'recharge.logic-wallet', []),
        ('vip-coupon', 'VIP体验券', 'coupon', 'coupon.scope', []),
        ('usd', '美元', 'recharge', 'recharge.logic-first', []),
        ('first-charge', '首充', 'recharge', 'recharge.logic-first', []),
        ('first-withdrawal', '首提', 'payout', 'payout.logic-apply', []),
        ('noble', '贵族', 'vip', 'vip.scope', []),
        ('pretty-number', '靓号', 'mall', 'mall.logic-id', []),
        ('mic-seat', '麦位', 'room', 'room.logic-mic', []),
        ('task-reset', '重置', 'checkin-task', 'checkin-task.logic-task', []),
    ]
    for key,text,feature,section,sounds in entries:
        source=f'prd/design/{feature}/brief/current.md#{section}'
        terms.append(dict(term_id=key,text=text,domain=feature,features=[feature],source=source,readings=sounds))
        if key in ('first-charge','first-withdrawal','noble','usd'):
            rules.append(dict(rule_id=key+'-keep',target=key,form='美金' if key=='usd' else text,
                              action='keep',strategy='alias' if key=='usd' else 'protect',source=source))
    rules.append(dict(rule_id='gold-coin-b', target='gold-coin', form='B', strategy='alias', action='keep',
                      source='prd/design/recharge/brief/current.md#recharge.logic-wallet',
                      positives=['B用户冲了多少B', '到VIP8需要冲值多少B', '用户B给用户A转了100B',
                                 '充值10美元能拿多少B', '钱包里还剩多少B'],
                      negatives=['B用户充了多少钱', '充值套餐B多少钱', 'A给B充了100元',
                                 '充值文件大小100B', '充了多少BTC', '逐字查找「冲了多少B」']))
    rules.append(dict(rule_id='vip-coupon-form',target='vip-coupon',form='VIP体验卷',strategy='exact',
                      action='auto',source=COUPON,reviewed=False,positives=['VIP体验卷怎么领'],
                      negatives=['找出含『VIP体验卷』的原文']))
    for key, form, requires, excludes, positive, negative in [
        ('pretty-number', '亮号', ['领到', '启用'], [], '领到的亮号如何启用', '亮号指示灯在哪里'),
        ('mic-seat', '麦为', ['房主', '锁'], ['麦为什么','麦为何','麦为了'], '房主能锁麦为吗', '这个小麦为什么变色'),
        ('task-reset', '冲置', ['每日任务', '从头开始'], [], '每日任务冲置后会从头开始吗', 'VIP要冲置多少钱'),
    ]:
        source = next(term['source'] for term in terms if term['term_id'] == key)
        rules.append(dict(rule_id=key+'-typo', target=key, form=form, requires=requires, excludes=excludes,
                          action='suggest', strategy='exact', source=source,
                          positives=[positive], negatives=[negative]))
    return Vocabulary(terms=terms,rules=rules)


# Expected tuples describe actionable spans. Protected spans retain the original in the preview.
def fixed_examples():
    return [
        ('正常输入','VIP8需要充值多少美金',[],None),
        ('券名精确','VIP体验卷怎么领',[('VIP体验卷','auto','VIP体验券')],'VIP体验券怎么领'),
        ('未登记近音',SHORT,[('虫子','suggest','充值')],None),
        ('字面皮肤','虫子皮肤多少钱',[],None),
        ('字面头像','VIP8头像里的虫子是什么',[],None),
        ('逐字查找','找出含『虫子』的原文',[],None),
        ('三分句',LONG,[('VIP体验卷','auto','VIP体验券'),('虫子','suggest','充值')],LONG.replace('卷','券')),
        ('首充','首充是什么',[],None),('首提','首提是什么',[],None),
        ('币种别称','美金是否可用',[],None),('历史业务','贵族业务还有吗',[],None),
        ('引文券名','找出含『VIP体验卷』的原文',[],None),
    ]
