// The parent workspace supplies its live API, navigation and current permissions.
window.HayyoCorrectionAudit = (function () {
  const labels = {
    received:'已接收',waiting:'待确认',finalized:'已定稿待受理',accepted:'已受理',cancelled:'已取消',expired:'已过期',abandoned:'定稿后放弃',
    active:'当前词库',fallback:'备用快照',disabled:'主动停用',unavailable:'检测不可用',no_suggestion:'无建议',suggestions:'有候选',
    auto:'自动采用',selected:'用户采用',protected:'原文保护',kept:'明确保留',skipped:'跳过后按原词提交',edited:'整句手改'
  };
  const fields = [
    ['raw','原句包含'],['candidate','疑似原词／建议词'],['conversation_id','会话 ID'],['input_id','输入 ID'],
    ['message_id','正式用户消息 ID'],['revision_id','修订 ID'],['exec_id','执行 ID'],['rule','规则 ID'],['term','标准词 ID'],
    ['release_id','词库版本'],['since','接收起日'],['until','接收止日'],
    ['state','输入状态',['received','waiting','finalized','accepted','cancelled','expired','abandoned']],
    ['mode','检测方式',['active','fallback','disabled','unavailable']],['outcome','匹配结果',['suggestions','auto','no_suggestion','disabled','unavailable']],
    ['decision','片段处置',['auto','selected','kept','skipped','edited']],['started','已启动问答',['yes','no']],['displayed','收到展示回执',['yes','no']]
  ];
  function el(tag,text,cls) {
    const n=document.createElement(tag);
    if(text!=null)n.textContent=String(text);
    if(cls)n.className=cls;
    return n;
  }
  function button(label,action) {
    const b=el('button',label,'kb-btn');b.type='button';b.onclick=action;return b;
  }
  function showText(box,label,value) {
    const section=el('section',null,'kb-pad');
    section.append(el('h4',label),el('div',value));box.append(section);
    return section.lastChild;
  }
  function marked(node,text,spans) {
    const chars=Array.from(text);let at=0;
    node.replaceChildren();
    for(const s of spans){
      if(s.start<at || s.end>chars.length || chars.slice(s.start,s.end).join('')!==s.text)continue;
      node.append(document.createTextNode(chars.slice(at,s.start).join('')));
      const mark=el('mark',s.text);mark.dataset.ordinal=s.ordinal;node.append(mark);at=s.end;
    }
    node.append(document.createTextNode(chars.slice(at).join('')));
  }
  function ranges(record,revision){
    const left=[],right=[];let shift=0;
    const decisions=new Map((revision?.decisions||[]).map(d=>[d.ordinal,d]));
    record.spans.forEach((s,i)=>{
      if(s.action==='keep')return;
      const original={start:s.start_cp,end:s.end_cp,text:s.original,ordinal:i};left.push(original);
      if(!revision||revision.source==='edit')return;
      const d=decisions.get(i),choice=s.candidates.find(c=>c.term_id===d?.term_id);
      const adopted=choice && ['selected','auto'].includes(d.action) ? choice.text : s.original;
      const start=original.start+shift,end=start+Array.from(adopted).length;
      right.push({start,end,text:adopted,ordinal:i});shift+=Array.from(adopted).length-(original.end-original.start);
    });
    return {left,right};
  }
  function mount(ctx) {
    const {list,detail,filters,api,opts,fmtTime}=ctx;
    const base='/admin/input-corrections';
    const active=()=>list.isConnected;
    const query=values=>new URLSearchParams(Object.entries(values).filter(pair=>pair[1]!=null&&pair[1]!=='')).toString();
    const bar=el('form',null,'kb-tools');bar.setAttribute('aria-label','输入纠错筛选');
    for(const [key,title,options] of fields){
      const label=el('label',title,'kb-field'),field=el(options?'select':'input');field.name=key;
      if(options) for(const value of ['',...options]){
        const option=el('option',value?(labels[value]||({yes:'是',no:'否'})[value]||value):'全部');option.value=value;field.append(option);
      } else if(['since','until'].includes(key))field.type='date';
      field.value=filters[key]||'';label.append(field);bar.append(label);
    }
    const apply=el('button','查询','kb-btn primary');apply.type='submit';bar.append(apply);
    const filtersBox=el('details');filtersBox.append(el('summary','筛选输入'),bar);filtersBox.open=true;
    ctx.toolbar.append(filtersBox);
    bar.onsubmit=event=>{
      event.preventDefault();
      Object.assign(filters,Object.fromEntries(new FormData(bar)));Object.assign(opts,{cursor:'',cutoff:'',id:'',exec:filters.exec_id||'',pages:[]});load();
    };
    let listGeneration=0,detailGeneration=0;
    function denied(error){
      if(![401,403].includes(error.status))return false;
      listGeneration++;detailGeneration++;Object.assign(opts,{id:'',exec:'',pages:[],cursor:'',cutoff:''});
      for(const k of Object.keys(filters))delete filters[k];opts.origin=null;filtersBox.remove();
      list.replaceChildren(el('p','当前无权查看输入纠错'));detail.replaceChildren();return true;
    }
    async function inspect(item,eid) {
      const order=++detailGeneration;
      opts.id=item.input_id;opts.exec=eid||'';
      detail.replaceChildren(el('p','正在加载纠错记录'));
      try{
        const d=await api(base+'/lookup?'+query({conversation_id:item.conversation_id,target_type:'input',target_id:item.input_id}));
        if(!active() || order!==detailGeneration)return;
        const execution=d.executions.find(e=>e.exec_id===opts.exec)||d.executions[0];
        const rev=d.revisions.find(r=>r.input_revision_id===execution?.input_revision_id)||d.revisions[0];
        const range=ranges(d,rev);
        detail.replaceChildren(el('h3','输入纠错详情'),el('p',d.input_id,'kb-mono'),button('刷新详情',()=>inspect(item,opts.exec)));
        detail.append(button('查看会话',()=>ctx.openConversation(d.conversation_id)));
        const group=el('div',null,'kb-split');detail.append(group);
        marked(showText(group,'原句',d.raw_text),d.raw_text,range.left);
        const right=showText(group,'生效问句',rev?.effective_text||'尚未定稿');
        if(rev && rev.source!=='edit')marked(right,rev.effective_text,range.right);
        if(rev)detail.append(el('p','修订 '+rev.input_revision_id+' · '+(rev.source==='edit'?'用户自行编辑':labels[d.state]||d.state)));
        showText(detail,'检测',[(labels[d.detection.mode]||d.detection.mode),(labels[d.detection.outcome]||d.detection.outcome),d.detection.release_id].filter(Boolean).join(' · '));
        if(d.wait_started_at)showText(detail,'等待卡','保存 '+fmtTime(d.wait_started_at)+' · 截止 '+fmtTime(d.expires_at)+' · '+(d.events.some(e=>e.kind==='displayed')?'已收到展示回执':'展示未确认'));
        const decisions=new Map((rev?.decisions||[]).map(a=>[a.ordinal,a]));
        d.spans.forEach((s,i)=>{
          const dec=decisions.get(i);
          const words=s.candidates.map(c=>c.text).join('、');
          showText(detail,'片段 '+(i+1)+'「'+s.original+'」',[
            '['+s.start_cp+', '+s.end_cp+')',words?'候选顺序 '+words:'无候选',
            s.reason,(s.matches||[]).map(h=>[h.strategy,h.rule_id,h.reason].filter(Boolean).join(' / ')).join('、'),
            dec?(labels[dec.action]||dec.action):'尚无决定',rev?.actor_id,rev?.created_at&&fmtTime(rev.created_at)
          ].filter(Boolean).join(' · '));
        });
        const executions=el('section',null,'kb-pad');executions.append(el('h4','执行与回答'));detail.append(executions);
        for(const e of d.executions){
          const f=e.facts||{},b=button(e.exec_id,()=>inspect(item,e.exec_id));b.dataset.inputExec=e.exec_id;
          executions.append(b,el('p',[e.config_version,f.execution?.route,f.execution?.status||e.status,
            f.delivery?.version_no?'回答 v'+f.delivery.version_no:'无已存回答',f.delivery?.adopted?'当时已采用':''].filter(Boolean).join(' · ')));
        }
        const facts=execution?.facts||{},retrieval=facts.retrieval;
        showText(detail,'实际送入检索',!execution?'问答未启动':retrieval?.state==='sent'?retrieval.query_text:retrieval?.state==='not_reached'?'未进入检索':'历史未采集');
        if(execution){
          opts.exec=execution.exec_id;
          if(facts.evidence_check)showText(detail,'证据检查','修复 '+facts.evidence_check.repair_count+' 次 · '+facts.evidence_check.rounds.map(r=>r.check_status).join(' → '));
          if(ctx.canExec)detail.append(button('打开完整执行明细',()=>ctx.openExecution(execution.exec_id)));
        }
        showText(detail,'事件',d.events.map(v=>fmtTime(v.happened_at)+' '+v.kind+' '+v.actor_id).join('\n')).style.whiteSpace='pre-wrap';
        if(ctx.canDraft && d.spans.length)detail.append(button('从样本建立词库草稿',()=>draftForm(d)));
      }catch(err){
        if(!active()||order!==detailGeneration||denied(err))return;
        detail.replaceChildren(el('p',err.message),button('重试详情',()=>inspect(item,eid)));
      }
    }
    async function draftForm(d){
      const order=detailGeneration;
      try{
        const config=await api('/config/correction');
        if(!active()||detailGeneration!==order)return;
        detail.querySelector('[data-draft]')?.remove();
        const form=el('form',null,'kb-card kb-pad');form.dataset.draft='';detail.append(form);
        form.append(el('h4','从样本建立词库草稿'));
        function field(name,label,values){
          const line=el('label',label,'kb-field');
          const control=el(values?'select':'input');control.name=name;control.required=true;
          if(values)for(const [value,title] of values){const op=el('option',title);op.value=value;control.append(op);}
          line.append(control);form.append(line);
        }
        field('ordinal','样本片段',d.spans.map((s,i)=>[i,s.original+' ['+s.start_cp+', '+s.end_cp+')']));
        field('target','标准词',config.vocabulary.terms.filter(t=>t.enabled).map(t=>[t.term_id,t.text]));
        field('rule_id','新规则 ID');field('scope','适用场景关键词');
        field('positives','应命中本规则的合成例句');field('negatives','应排除本规则的合成例句');
        const verified=el('input');verified.type='checkbox';const label=el('label','运营已核实该处为误报，建立原词保护规则');
        label.prepend(verified);form.append(label);
        const save=el('button','保存样本草稿','kb-btn primary');save.type='submit';form.append(save);
        const status=el('p');status.setAttribute('role','status');form.append(status);
        form.onsubmit=async event=>{
          event.preventDefault();save.disabled=true;
          const data=Object.fromEntries(new FormData(form));
          Object.assign(data,{ordinal:Number(data.ordinal),input_id:d.input_id,conversation_id:d.conversation_id,
            positives:[data.positives],negatives:[data.negatives],verified_false_positive:verified.checked,expected_rev:config.latest_rev});
          try{
            const res=await api(base+'/drafts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
            if(form.isConnected)status.textContent='已保存草稿修订 '+res.rev;
          }catch(error){if(form.isConnected && !denied(error)){status.textContent=error.message;save.disabled=false;}}
        };
      }catch(error){if(active()&&order===detailGeneration&&!denied(error))detail.append(el('p',error.message));}
    }
    async function load(){
      const order=++listGeneration;++detailGeneration;
      list.replaceChildren(el('p','正在读取输入'));detail.replaceChildren();
      try{
        const res=await api(base+'?'+query({...filters,cursor:opts.cursor,cutoff:opts.cutoff,page_size:opts.size||30}));
        if(!active()||order!==listGeneration)return;
        opts.cutoff=res.data_cutoff;list.replaceChildren();
        for(const item of res.items){
          const row=button([fmtTime(item.received_at),item.excerpt,labels[item.state]||item.state,item.candidates,
            item.detection.release_id,item.conversation_id,item.execution_count+' 次执行'].filter(Boolean).join(' · '),()=>inspect(item,filters.exec_id));
          row.classList.add('kb-pick');row.dataset.input=item.input_id;list.append(row);
        }
        if(!res.items.length)list.append(el('p','当前条件下没有记录'));
        list.append(el('p',res.coverage?.note||'总数未统计','kb-muted'));
        if(opts.pages?.length)list.append(button('上一页',()=>{opts.cursor=opts.pages.pop();opts.id='';load();}));
        if(res.has_more)list.append(button('下一页',()=>{(opts.pages||=[]).push(opts.cursor||'');opts.cursor=res.next_cursor;opts.id='';load();}));
        const item=res.items.find(i=>i.input_id===opts.id)||res.items[0];
        if(item)await inspect(item,filters.exec_id||opts.exec);
        else if(opts.origin?.kind==='execution' && filters.exec_id){
          const data=await api(base+'/lookup?'+query({conversation_id:opts.origin.conv,target_type:'execution',target_id:filters.exec_id}));
          if(active()&&order===listGeneration&&data.collection_status==='legacy_uncollected')detail.replaceChildren(el('p','历史未采集'));
        }
      }catch(err){
        if(!active()||order!==listGeneration||denied(err))return;
        list.replaceChildren(el('p',err.message),button('重试列表',load));
      }
    }
    ctx.refresh.onclick=load;
    return load();
  }
  return {mount};
})();
