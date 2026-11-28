"""Project committed correction receipts into the existing operation-audit list."""
from contextlib import closing
import json


def page(lexicon, filters, before, size, names):
    if not lexicon.path.is_file():
        return [], False
    # Only operational metadata is projected. The trials.details and revisions.body columns contain
    # test content and vocabulary, and must not be selected into an operation record.
    union = """
        SELECT 'lex-op-'||op_id id,op_id,'correction_'||kind action,actor,at,
               CASE status WHEN 'pending' THEN 'accepted' ELSE status END result,
               COALESCE(json_extract(request,'$.name'),'vocabulary') object,
               json_object('说明',json_extract(request,'$.reason'),'前值或版本',json_extract(result,'$.before'),
                 '后值或版本',json_extract(result,'$.after'),'修订',json_extract(result,'$.rev'),
                 '来源版本',json_extract(result,'$.source_release'),'结果说明',json_extract(result,'$.message')) detail
        FROM operations
        UNION ALL
        SELECT 'lex-rev-'||rev,'lex-rev-'||rev,'correction_edit',actor,created_at,'success','vocabulary',
               json_object('前修订',rev-1,'后修订',rev) FROM revisions
        UNION ALL
        SELECT 'lex-trial-'||id,id,'correction_trial',actor,at,
               CASE passed WHEN 1 THEN 'success' ELSE 'failed' END,'vocabulary',
               json_object('模式',mode,'修订',rev) FROM trials
    """
    if filters.get('object_type') not in ('',None,'correction'):
        return [], False
    terms=[]
    args=[]
    for field,col in [('action','action'),('op_id','op_id'),('result','result'),('object','object')]:
        if filters.get(field):
            terms.append(col+'=?')
            args.append(filters[field])
    if filters.get('actor_username'):
        who=filters['actor_username']
        ids=[key for key,name in names.items() if name==who]+[who]
        terms.append('actor IN ('+','.join('?' for _ in ids)+')')
        args.extend(ids)
    for field,op in [('start_utc','>='),('end_utc','<')]:
        if filters.get(field):
            terms.append('created_at'+op+'?')
            args.append(filters[field])
    if before:
        terms.append('(created_at,id)<(?,?)')
        args.extend(before)
    query=("SELECT * FROM (SELECT *,replace(substr(at,1,26),'T',' ') created_at FROM ("+union+")) "
           +('WHERE '+' AND '.join(terms) if terms else '')+" ORDER BY created_at DESC,id DESC LIMIT ?")
    with closing(lexicon.connect()) as db:
        rows=list(db.execute(query,[*args,size+1]))
    return [dict(id=row['id'],op_id=row['op_id'],action=row['action'],object=row['object'],object_type='correction',
                 actor_id=row['actor'],actor_username=names.get(row['actor'],row['actor']),created_at=row['created_at'],
                 result=row['result'],detail={k:v for k,v in json.loads(row['detail']).items() if v is not None})
            for row in rows[:size]], len(rows)>size
