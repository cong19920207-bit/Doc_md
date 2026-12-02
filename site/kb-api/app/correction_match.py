"""Local lexicon matching. All public positions are half-open offsets in the original string."""
from __future__ import annotations

from collections import defaultdict
from functools import lru_cache
from difflib import SequenceMatcher
import re
import unicodedata

from pypinyin import lazy_pinyin, Style

CLAUSE = re.compile(r'(?:[^，,。！？!?；;\n]|(?<=\d),(?=\d{3}(?!\d)))+')
PROTECTED = re.compile(r'```[\s\S]*?(?:```|$)|`[^`\n]*(?:`|$)|『[^』]*[』]|「[^」]*」|“[^”]*”|"[^"\n]*"|'
                       r'(?<![\w-])[A-Za-z]+[-_][A-Za-z0-9_-]+|[a-z]+[-_][a-z0-9_-]+|'
                       r'\d+(?:\.\d+)?(?:美金|美元|元|级|%|％)?', re.I)
LITERAL = re.compile(r'逐字|原样查找|含.{0,15}原文|不是|不要改|并非|不等于|相比|对比|比较')
CONTINUATION = re.compile(r'^\s*(?:那|这个|刚才|上一题|接着)')

# For the B → 金币 alias the amount and its financial meaning must belong to this occurrence.
QUANTITY = r'(?:多少|几|[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?|[一二两三四五六七八九十百千万亿]+)\s*[万亿]?\s*个?\s*'
COIN_AMOUNT = re.compile(
    r'(?:充值|冲值|充|冲|转账|转入|转出|转|消费|花费|花|支付|扣除|扣|到账|入账|余额|'
    r'换取|兑换|换|赠送|送出|送|获得|能拿|能领|奖励|退回|返还|售价|价值|还剩|'
    r'(?:钱包|账户)(?:里|中)?(?:现在)?(?:一共|总共)有|金币钱包转给(?:好友|朋友)|'
    r'(?:钱包|账户|礼物|道具|商品|商城)(?:里|中)?(?:有|还有|剩|剩余|值|卖|要|需要)?)'
    r'\s*(?:了|过|到|回|为|是|还有|需要)?\s*' + QUANTITY + r'$')
AMOUNT_AT_END = re.compile(r'(?<![a-z0-9_-])' + QUANTITY + r'$')
COIN_USAGE = re.compile(r'^\s*(?:可以|可|能)?(?:兑换|换成|换多少|买到|购买|用来送礼)')
NON_COIN_SUFFIX = re.compile(r'^\s*(?:[a-z0-9_-]|用户|账号|账户|套餐|方案|型|类|端|组|站|股|字节|流量|空间|内存|美元|美金|人民币)')
DATA_AMOUNT = re.compile(r'(?:内存|文件|流量|字节|磁盘|容量|存储|带宽|数据包)[^，。]{0,8}$')
BYTE_QUANTITY = re.compile(r'(?:内存|缓存|字节|文件大小|带宽|下载速度|上传速度)'
                           r'\s*(?:为|是|有|剩余|还剩|还有|大小为)?\s*' + QUANTITY + r'$')
NON_COIN_UNIT = re.compile(r'^\s*(?:/\s*(?:s\b|秒)|\(\s*十亿美元\s*\))')


def coin_unit_at(clause, start, end):
    before, after = clause[:start], clause[end:]
    if NON_COIN_SUFFIX.match(after) or DATA_AMOUNT.search(before):
        return False
    return bool(COIN_AMOUNT.search(before) or (AMOUNT_AT_END.search(before) and COIN_USAGE.match(after)))


def fold(text):
    # Width conversion is one code point to one code point, including full-width ASCII letters.
    return ''.join((chr(ord(c)-65248) if '！' <= c <= '～' else ' ' if c == '　' else c)
                   for c in text).translate(str.maketrans('ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz'))


# Including tokens in the result catches insertion at the boundary of a protected amount.
CONDITION = re.compile(r'vip\s*\d+|\d+(?:\.\d+)?(?:美金|美元|元|级|%|％)?|'
                       r'[零〇一二两三四五六七八九十百千万亿]+(?:级|元|美元|美金|金币)|美元|美金|人民币|欧元|元钱|大于|小于|高于|低于|多于|少于|超过|至少|至多|'
                       r'不等于|等于|不超过|没有|不要|并非|不是|不|无|[<>≤≥≠]', re.I)


def edits(original, value):
    return [(a, b, c, d) for tag, a, b, c, d in SequenceMatcher(None, original, value, autojunk=False).get_opcodes()
            if tag != 'equal']


def permitted(raw, start, end, value, protected, semantic):
    if semantic:
        return not any(left < end and start < right for left, right in protected)
    changed = raw[:start] + value + raw[end:]
    if CONDITION.findall(fold(raw)) != CONDITION.findall(fold(changed)):
        return False
    for a, b, _, _ in edits(raw[start:end], value):
        if any(start + a < right and left < start + b for left, right in protected):
            return False
    return True


def is_coin_alias(rule, term):
    return rule['strategy'] == 'alias' and fold(rule['form']) == 'b' and term['text'] == '金币'


@lru_cache(maxsize=8192)
def syllables(text):
    return tuple(lazy_pinyin(text, style=Style.NORMAL))


def sound_key(sounds, pairs):
    result = []
    for sound in sounds:
        sound = ''.join(c for c in unicodedata.normalize('NFD', sound.lower()) if not unicodedata.combining(c)).rstrip('12345')
        for pair in pairs:
            parts = pair.lower().split('/')
            if len(parts) == 2 and all(parts):
                left, right = sorted(parts, key=len)
                if sound.startswith(right):
                    sound = left + sound[len(right):]
        result.append(sound)
    return tuple(result)


def one_edit(a, b):
    if a == b or abs(len(a) - len(b)) > 1:
        return False
    if len(a) == len(b):
        return sum(c != d for c, d in zip(a, b)) == 1
    short, long = sorted((a, b), key=len)
    return any(short == long[:i] + long[i+1:] for i in range(len(long)))


def recent_reference(clause, conversation_id, history, objects):
    if not conversation_id or not CONTINUATION.search(clause):
        return None
    valid = [turn for turn in history if turn.get('conversation_id') == conversation_id
             and turn.get('complete') is True and turn.get('user_msg_id') and turn.get('assistant_msg_id')]
    for turn in reversed(valid[-3:]):
        if any(fold(obj) in fold(turn.get('effective_text') or '') for obj in objects if obj):
            return {key: turn.get(key) for key in ('user_msg_id','assistant_msg_id','input_revision_id')}
    return None


def scan(raw, vocabulary, *, conversation_id=None, history=()):
    normalized = fold(raw)
    protected = [m.span() for m in PROTECTED.finditer(normalized)]
    terms = {t['term_id']: t for t in vocabulary['terms'] if t['enabled']}
    params = vocabulary['params']
    hits = defaultdict(list)
    references = []
    def add(start, end, action, strategy, reason, term, priority=0, rule=None, score=None, query_alias=None):
        item = dict(term_id=term['term_id'], text=term['text'], action=action, strategy=strategy,
                    reason=reason, priority=priority, rule_id=rule, feature_ids=list(term.get('features') or []))
        if score is not None:
            item['score'] = score
        if query_alias:
            item['query_alias'] = query_alias
        hits[start, end].append(item)

    for clause_match in CLAUSE.finditer(normalized):
        clause = clause_match.group()
        base = clause_match.start()
        ref = recent_reference(clause, conversation_id, history, params['objects'])
        literal = LITERAL.search(clause)
        if literal:
            protected.append(clause_match.span())
        def protected_at(start, end):
            return literal or any(start < right and end > left for left, right in protected)

        for rule in vocabulary['rules']:
            term = terms.get(rule['target'])
            if not rule['enabled'] or not term:
                continue
            if rule['scope'] and fold(rule['scope']) not in clause:
                continue
            if not all(fold(word) in clause for word in rule['requires']):
                continue
            coin_alias = is_coin_alias(rule, term)
            for hit in re.finditer(re.escape(fold(rule['form'])), clause):
                start, end = base + hit.start(), base + hit.end()
                excluded = any(fold(w) in clause for w in rule['excludes'])
                action = rule['action']
                reason = '符合词形及适用条件'
                if coin_alias:
                    before, after = clause[:hit.start()], clause[hit.end():]
                    if BYTE_QUANTITY.search(before) or (AMOUNT_AT_END.search(before) and NON_COIN_UNIT.match(after)):
                        # Protect this occurrence from both sources, including a mistaken model suggestion.
                        protected.append((start, end))
                        continue
                    if excluded or protected_at(start, end) or not coin_unit_at(clause, hit.start(), hit.end()):
                        continue
                    action, reason = 'keep', '此处 B 表示平台货币数量，问答按金币理解'
                elif rule['strategy'] in ('protect', 'alias') or excluded or literal or (
                        protected_at(start, end) and not permitted(raw,start,end,term['text'],protected,False)
                ):
                    action, reason = 'keep', '原文保护、合法表达或已命中排除条件'
                elif action == 'auto' and not (rule['reviewed'] and rule['strategy'] == 'exact'
                                               and rule['source'] and rule['positives'] and rule['negatives']):
                    action, reason = 'suggest', '未满足精确自动规则条件'
                add(start,end,action,rule['strategy'],reason,term,rule['priority'],rule['rule_id'],
                    query_alias=term['text'] if coin_alias else None)

        for term in terms.values():
            readings = term.get('readings') or []
            if not readings:
                continue
            key = sound_key(readings, params['near_pairs'])
            size = len(key)
            for chars in re.finditer(r'[\u3400-\u9fff]+', clause):
                for i in range(chars.start(), chars.end()-size+1):
                    token = clause[i:i+size]
                    if token == term['text'] or sound_key(syllables(token), params['near_pairs']) != key:
                        continue
                    start, end = base+i, base+i+size
                    before, after = clause[:i].rstrip(), clause[i+size:].lstrip()
                    if protected_at(start,end) or any(fold(w) in clause for w in params['excludes']):
                        add(start,end,'keep','phonetic','引文保护或字面义排除',term)
                        continue
                    local = any(fold(x) in clause for x in params['objects'] if x)
                    slot = any(before.endswith(fold(x)) for x in params['actions'] if x)
                    amount = any(after.startswith(fold(x)) for x in params['amounts'] if x)
                    if (local or ref) and slot and amount:
                        add(start,end,'suggest','phonetic','标准词近音召回＋业务对象、动作槽位、金额条件',term,score=1.0)
                        if not local and ref and ref not in references:
                            references.append(ref)
        for token in re.finditer(r'(?<![a-z0-9_-])[a-z][a-z0-9]{2,31}(?![a-z0-9_-])', clause):
            start, end = base+token.start(), base+token.end()
            if protected_at(start,end):
                continue
            for term in terms.values():
                name = fold(term['text'])
                if not name.isascii() or not one_edit(token.group(), name):
                    continue
                score = 1 - 1 / max(len(name), len(token.group()))
                if score >= params['threshold']:
                    add(start,end,'suggest','fuzzy','产品名受限编辑距离为一',term,score=score)

    for loc, items in hits.items():
        if any(h['action'] == 'keep' and not h.get('query_alias') for h in items):
            protected.append(loc)
    return hits, protected, references


def match(raw, vocabulary, *, conversation_id=None, history=()):
    # Administrative trials report original rule actions, including historical coin aliases.
    hits, _, references = scan(raw, vocabulary, conversation_id=conversation_id, history=history)
    spans = []
    # Group intersecting ranges; adjacent matches remain independent. Never rescan replacements.
    groups = []
    right = -1
    for loc in sorted(hits):
        if loc[0] >= right:
            groups.append([])
        groups[-1].append(loc)
        right = max(right, loc[1])
    for group in groups:
        keep = [loc for loc in group if any(h['action']=='keep' for h in hits[loc])]
        start,end = min(keep or group, key=lambda loc: (loc[0]-loc[1], loc[0]))
        ranked = sorted(hits[start,end], key=lambda h: (-h['priority'],h['term_id'],str(h['rule_id'])))
        choices = []
        seen = set()
        for choice in ranked:
            if choice['term_id'] not in seen:
                choices.append(choice)
                seen.add(choice['term_id'])
        if keep:
            action, reason = 'keep', next(h['reason'] for h in ranked if h['action']=='keep')
        elif len(group)>1 or len(choices)>1 or any(h['action']!='auto' for h in ranked):
            action, reason = 'suggest', '重叠或候选冲突' if len(group)>1 or len(choices)>1 else ranked[0]['reason']
        else:
            action, reason = 'auto', ranked[0]['reason']
        spans.append(dict(start_cp=start,end_cp=end,original=raw[start:end],action=action,reason=reason,
                          candidates=[] if action=='keep' else choices, matches=ranked))
        if len(group) == 1 and all(h.get('query_alias') == ranked[0]['text'] for h in ranked):
            spans[-1]['query_alias'] = ranked[0]['text']
    preview = raw
    for span in reversed(spans):
        if span['action'] == 'auto':
            preview = preview[:span['start_cp']] + span['candidates'][0]['text'] + preview[span['end_cp']:]
    return {'spans': spans, 'preview': preview, 'history_refs': references}
