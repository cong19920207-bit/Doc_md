"""One independent, occurrence-local inspection of the submitted text."""
import asyncio
import json
import re

from .models_ext import ModelClients, ModelError

INSTRUCTION = (
    '你是 Hayyo 产品问答的输入复核员。找出原句中明显误写的中文业务用词，允许建议未登记的术语。'
    '依照所在分句的语义判断，按字面使用的昵称、引文和正常表达应保留。只提纠错建议，不回答业务问题。'
    '按推荐顺序输出 JSON 数组。每条词语建议是 [原文中可定位的连续片段, 建议写法]；多种改法分多条。'
    '如果原句含 B（含小写和全角），另外逐处判断是否表示平台金币数量单位。'
    '人物、编号、其他单位、引文或不确定的一律保留。只对确指金币的那一处输出 [含该字母的原文短语, "按金币理解"]。'
    '短语须逐字复制且只含一个 B，取足以唯一定位的上下文。原文片段若有相同的多次出现，'
    '在该条数组末尾增加从 1 起的出现序号。没有建议返回 []。'
)


def parse(raw, content):
    rows = json.loads(content)
    if not isinstance(rows, list):
        raise ValueError('invalid_format')
    proposals = []
    for row in rows:
        if not isinstance(row, list) or len(row) not in (2, 3):
            continue
        anchor, value = row[:2]
        if not isinstance(anchor, str) or not anchor or not isinstance(value, str) or not value.strip():
            continue
        starts = [m.start() for m in re.finditer('(?=' + re.escape(anchor) + ')', raw)]
        occurrence = row[2] if len(row) == 3 else 1 if len(starts) == 1 else None
        if type(occurrence) is not int or not 1 <= occurrence <= len(starts):
            continue
        start = starts[occurrence - 1]
        if value == '按金币理解':
            letters = list(re.finditer(r'[BbＢｂ]', anchor))
            if len(letters) != 1:
                continue
            start += letters[0].start()
            proposals.append((start, start + 1, '金币'))
        elif anchor != value:
            proposals.append((start, start + len(anchor), value))
    if rows and not proposals:
        raise ValueError('no_locatable_suggestion')
    return proposals


def inspect(raw):
    messages = [{'role': 'system', 'content': INSTRUCTION}, {'role': 'user', 'content': raw}]
    try:
        content = asyncio.run(ModelClients().correction(messages))
        return 'completed', parse(raw, content)
    except (ModelError, ValueError, TypeError):
        return 'unavailable', []
