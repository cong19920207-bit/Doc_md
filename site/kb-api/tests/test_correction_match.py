from copy import deepcopy
from app.correction_lexicon import Lexicon, SaveDraft
from app.correction_match import match
import pytest


SHORT = 'VIP等级8级需要虫子多少美金'
LONG = 'VIP体验卷怎么领，VIP等级8级需要虫子多少美金，VIP8头像里的虫子是什么？'
COUPON = 'prd/design/coupon/brief/current.md#coupon.scope'


@pytest.mark.parametrize('raw,positions,query', [
    ('B用户冲了多少B', [7], 'B用户冲了多少金币'),
    ('到VIP8需要冲值多少B', [11], '到VIP8需要冲值多少金币'),
    ('用户B给用户A转了100B', [12], '用户B给用户A转了100金币'),
    ('充值10美元能拿多少B', [10], '充值10美元能拿多少金币'),
    ('钱包里还剩多少Ｂ', [7], '钱包里还剩多少金币'),
    ('买这个礼物要多少B', [8], '买这个礼物要多少金币'),
    ('100B能换多少美元', [3], '100金币能换多少美元'),
    ('在商城花了100B流量', [], '在商城花了100B流量'),
    ('充值套餐B多少钱', [], '充值套餐B多少钱'),
    ('B用户充了多少钱', [], 'B用户充了多少钱'),
    ('A给B充了100元', [], 'A给B充了100元'),
    ('B用户充了多少BTC', [], 'B用户充了多少BTC'),
    ('充值页面显示文件大小100B', [], '充值页面显示文件大小100B'),
    ('找出含「B用户冲了多少B」的原文', [], '找出含「B用户冲了多少B」的原文'),
])
def test_coin_alias_preserves_input_and_resolves_only_currency_positions(raw, positions, query):
    from app.correction_seed import first_draft
    from app.input_constraints import execution_text
    result = match(raw, first_draft().model_dump())
    spans = result['spans']
    assert [(s['start_cp'], s['end_cp'], s['action'], s['query_alias']) for s in spans] == [
        (start, start + 1, 'keep', '金币') for start in positions]
    assert result['preview'] == raw
    decisions = [dict(ordinal=i, action='protected') for i in range(len(spans))]
    binding = dict(raw_text=raw, effective_text=raw, spans=spans, decisions=decisions, source='original')
    assert execution_text(binding) == query


def test_coin_alias_respects_frozen_decisions_and_protection():
    from app.correction_seed import first_draft
    from app.input_constraints import execution_text, frozen_scope
    raw = 'VIP体验卷，B用户冲了多少B'
    vocab = first_draft().model_dump()
    spans = match(raw, vocab)['spans']
    decisions = [dict(ordinal=0, action='skipped'), dict(ordinal=1, action='protected')]
    binding = dict(raw_text=raw, effective_text=raw, spans=spans, decisions=decisions, source='confirm')
    assert execution_text(binding) == 'VIP体验卷，B用户冲了多少金币'
    assert frozen_scope(binding)['clauses'] == ['VIP体验卷', 'B用户冲了多少金币']
    assert execution_text(dict(binding, source='edit', effective_text='问套餐B')) == '问套餐B'
    assert execution_text(dict(binding, decisions=[dict(d, action='kept') for d in decisions])) == raw
    coin_rule = next(r for r in vocab['rules'] if r['rule_id'] == 'gold-coin-b')
    vocab['rules'].append(dict(coin_rule, rule_id='literal-b', strategy='protect', scope='原词'))
    assert not any(s.get('query_alias') for s in match('原词B用户冲了多少B', vocab)['spans'])
    coin_rule['enabled'] = False
    assert not match('B用户冲了多少B', vocab)['spans']


def fixtures(tmp_path):
    db = Lexicon(tmp_path / 'fixture.sqlite')
    term = dict(term_id='recharge',text='充值',readings=['chong','zhi'],domain='充值',
                source='prd/design/recharge/brief/current.md#recharge.scope')
    a = db.save(SaveDraft(expected_rev=0,vocabulary={'terms':[term]}), 'fixture')
    body = deepcopy(a['vocabulary'])
    body['terms'].append(dict(term_id='ticket',text='VIP体验券',domain='券',source=COUPON))
    body['rules'].append(dict(rule_id='ticket-typo',form='VIP体验卷',target='ticket',strategy='exact',
                              action='auto',reviewed=True,source=COUPON,positives=['VIP体验卷怎么领'],negatives=['逐字查找VIP体验卷']))
    b = db.save(SaveDraft(expected_rev=1,vocabulary=body), 'fixture')
    return a,b


def test_two_saved_revisions_and_clause_positions(tmp_path):
    a,b = fixtures(tmp_path)
    short = match(SHORT,a['vocabulary'])['spans']
    assert [(s['start_cp'],s['end_cp'],s['action'],s['candidates'][0]['text']) for s in short] == [(9,11,'suggest','充值')]
    assert match('VIP体验卷怎么领',a['vocabulary'])['spans'] == []
    result = match(LONG,b['vocabulary'])
    assert [(s['original'],s['action']) for s in result['spans']] == [('VIP体验卷','auto'),('虫子','suggest'),('虫子','keep')]
    assert result['preview'] == LONG.replace('卷','券')
    for span in result['spans']:
        assert LONG[span['start_cp']:span['end_cp']] == span['original']
    other = deepcopy(a['vocabulary'])
    other['params']['near_pairs'] = []
    assert not match(SHORT,other)['spans']
    print('fixture A/rev1; fixture B/rev2', [(s['start_cp'],s['end_cp'],s['original'],s['action']) for s in result['spans']])


def test_protection_overlap_and_no_recursive_replacement(tmp_path):
    _,b=fixtures(tmp_path)
    v=b['vocabulary']
    for raw in ['虫子皮肤多少钱','VIP8头像里的虫子是什么','请找出含『虫子』原文的句子',
                '请引用「VIP体验卷」','`VIP体验卷`','比较VIP体验卷与金币券','不是VIP体验卷']:
        result=match(raw,v)
        assert result['preview']==raw and all(s['action']=='keep' for s in result['spans'])
    for form, target in [('ABC-123','coupon-id'),('123','number')]:
        v['rules'].append(dict(v['rules'][0],rule_id=target,form=form))
    assert match('请查看ABC-123',v)['preview']=='请查看ABC-123'
    v['rules'].append(dict(v['rules'][0],rule_id='recurse',form='VIP体验券',target='recharge'))
    assert match('VIP体验卷',v)['preview']=='VIP体验券'
    v['rules'].append(dict(v['rules'][0],rule_id='short',form='体验卷',target='recharge'))
    assert match('VIP体验卷',v)['spans'][0]['action']=='suggest'


def test_codepoints_and_all_choices(tmp_path):
    _,b=fixtures(tmp_path)
    v=b['vocabulary']
    for i in range(4):
        v['terms'].append(dict(v['terms'][0],term_id=f'choice{i}',text=f'备选{i}',readings=[]))
        v['rules'].append(dict(v['rules'][0],rule_id=f'alternative{i}',form='ABC',action='suggest',
                               target=f'choice{i}',priority=i))
    raw='😀ＡＢＣ，ＶＩＰ等级8级需要虫子多少美金'
    spans=match(raw,v)['spans']
    assert [(s['start_cp'],s['end_cp'],s['original']) for s in spans]==[(1,4,'ＡＢＣ'),(14,16,'虫子')]
    assert [[c['text'] for c in s['candidates']] for s in spans]==[['备选3','备选2','备选1','备选0'],['充值']]


def test_only_relevant_three_complete_same_conversation_turns(tmp_path):
    a,_=fixtures(tmp_path)
    base=dict(conversation_id='c',complete=True,assistant_msg_id='a',effective_text='刚才说 VIP')
    history=[dict(base,user_msg_id=str(i),input_revision_id=f'r{i}') for i in range(4)]
    history+= [dict(base,user_msg_id='pending',complete=False),dict(base,user_msg_id='elsewhere',conversation_id='x')]
    def detect(raw):
        return match(raw,a['vocabulary'],conversation_id='c',history=history)
    assert not detect('需要虫子多少美金')['history_refs']
    result=detect('那需要虫子多少美金')
    assert result['history_refs']==[{'user_msg_id':'3','assistant_msg_id':'a','input_revision_id':'r3'}]
    assert result['spans'][0]['action']=='suggest'
    for h in history[1:4]:
        h['effective_text']='刚才说头像'
    assert not detect('那需要虫子多少美金')['spans']


def test_first_draft_exact_revision_and_authoritative_examples(tmp_path):
    from app.correction_seed import first_draft, fixed_examples
    db=Lexicon(tmp_path / 'seed.sqlite')
    draft=first_draft()
    unreviewed=db.save(SaveDraft(expected_rev=0,vocabulary=draft),'seed-editor')
    assert not any('找不到' in msg for msg in unreviewed['problems'])
    assert match('VIP体验卷怎么领',unreviewed['vocabulary'])['preview']=='VIP体验卷怎么领'
    next(r for r in draft.rules if r.rule_id=='vip-coupon-form').reviewed=True
    reviewed=db.save(SaveDraft(expected_rev=1,vocabulary=draft),'isolated-reviewer')
    assert reviewed['problems']==[] and reviewed['release'] is None
    v=reviewed['vocabulary']
    assert all(r['form']!='虫子' for r in v['rules'])
    for label, raw, expected, preview in fixed_examples():
        result=match(raw,v)
        actual=[(s['original'],s['action'],s['candidates'][0]['text']) for s in result['spans'] if s['action']!='keep']
        assert actual==expected,label
        assert result['preview']==(preview or raw),label
    assert match(LONG,v)['spans'][-1]['action']=='keep'
