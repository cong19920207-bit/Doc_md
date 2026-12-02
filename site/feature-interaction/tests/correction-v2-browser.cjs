// Isolated real H5, acceptance-only observers, and independent first submissions.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const [mode,base] = process.argv.slice(2);
assert.ok(['live','controlled'].includes(mode));
assert.equal(new URL(base).hostname,'127.0.0.1');
const evidence = path.resolve(__dirname,'../../docs/design/duihua_jiucuo/execution/evidence');
const run = process.env.CORRECTION_V2_RUN || '';
assert.ok(!run || /^[a-z0-9-]+$/.test(run));
const out = path.join(evidence,'v2',run);
fs.mkdirSync(out,{recursive:true});
const subset=(process.env.CORRECTION_V2_CASES||'').split(',').filter(Boolean);
const keepAll = process.env.CORRECTION_V2_KEEP === '1';
assert.ok(!keepAll || (run && subset.length));
assert.ok(subset.every(id=>/^[BW]\d{2}$/.test(id)) && (!subset.length || mode==='live'));
const file = path.join(out,mode+(subset.length?'-'+subset.join('-'):'')+'.json');
const report = {started:new Date().toISOString(),base,mode, rows:[]};
const save = () => fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
const keep = '保留原文';
const coin = '按金币理解';
const buttons = page => page.locator('.qa-card-options button');
const preview = page => page.locator('[data-input-preview]');
const shown = page => buttons(page).evaluateAll(rows=>rows.map(el=>el.getAttribute('aria-label')));
const modelRow = (original,...suggestions) => suggestions.map(value=>[original,value,1]);

async function read(ctx,url) {
  const res=await ctx.request.get(url);
  assert.equal(res.status(),200,url);
  return res.json();
}

async function fresh(page, row) {
  const created=page.waitForResponse(r=>r.url().endsWith('/api/kb/conversations')&&r.request().method()==='POST');
  await page.locator('[data-qa-new]').click();
  row.conv=(await (await created).json()).id;
  await page.waitForFunction(id=>window.HayyoQA.getActiveId()===id,row.conv);
  await page.locator('#qaInput').fill(row.raw);
  let sent=page.waitForResponse(r=>r.url().endsWith('/api/kb/inputs')&&r.request().method()==='POST');
  await page.locator('#qaSend').click();
  let res=await sent;
  if(res.status()===503){
    row.registrationRetry={status:res.status(),request:res.request().postDataJSON().client_request_id};
    await page.locator('#qaSend:not([disabled])').waitFor();
    sent=page.waitForResponse(r=>r.url().endsWith('/api/kb/inputs')&&r.request().method()==='POST');
    await page.locator('#qaSend').click();
    res=await sent;
    assert.equal(res.request().postDataJSON().client_request_id,row.registrationRetry.request);
  }
  assert.equal(res.status(),200,await res.text());
  row.card=await res.json();
  assert.equal(row.card.conversation_id,row.conv);
  assert.equal(row.card.raw_text,row.raw);
}

const facts = (ctx,row) => read(ctx,'/api/kb/acceptance/v2/'+row.conv+'/'+row.card.input_id);

async function finish(ctx,page,row) {
  const until=Date.now()+150000;
  for (;;) {
    row.facts=await facts(ctx,row);
    const job=row.facts.executions[0];
    if(job && ['completed','failed','interrupted'].includes(job.status)) {
      const detail=await read(ctx,'/api/kb/rounds/'+job.exec_id);
      row.terminal={status:job.status,route:detail.route,branch:detail.biz_result,error:detail.error_type};
      if(detail.error_type) row.terminal.reason=detail.rewrite?.detail || detail.task_prep?.error;
      if(row.id==='W02') row.sources=(detail.c_gen||[]).map(({path,chunk_id,heading})=>({path,chunk_id,heading}));
      break;
    }
    if(Date.now()>until) throw Error('未读到执行终态');
    await pause(600);
  }
  row.userEcho=await page.locator('.qa-row.user .qa-body').last().innerText();
  if(row.id==='W02') {
    await page.locator('[data-qa-regen]').last().waitFor({timeout:18000});
    row.visibleAnswer=await page.locator('.qa-row:not(.user) .qa-body').last().innerText();
    await page.screenshot({path:path.join(out,'AC11-W02.png')});
  }
}

function apply(raw,changes) {
  let result=Array.from(raw);
  for(const c of [...changes].sort((a,b)=>b.start-a.start)) result.splice(c.start,c.end-c.start,c.text);
  return result.join('');
}

function targets(item) {
  const raw=item.raw;
  if(item.kind==='coin') {
    let ordinal=0;
    return Array.from(raw).flatMap((c,i)=>/[BbＢｂ]/.test(c)&&item.expected.includes(++ordinal)?
      [{start:i,end:i+1,text:'金币',semantic:true}]:[]);
  }
  let pairs=item.expected;
  if(item.case==='W11') pairs=[...pairs,['冲直','充值']];
  if(item.case==='W13') pairs=[...pairs,['VIP体验卷','VIP体验券']];
  return pairs.map(([from,text])=>({start:raw.indexOf(from),end:raw.indexOf(from)+from.length,text,auto:from==='VIP体验卷'}));
}

function compatible(raw,span,choice,t) {
  if(t.semantic) return span.start_cp===t.start && span.end_cp===t.end && choice.label===coin;
  if(choice.label===coin || t.end<=span.start_cp || t.start>=span.end_cp) return false;
  return apply(raw,[{start:span.start_cp,end:span.end_cp,text:choice.text}])===apply(raw,[t]);
}

async function liveCase(ctx,page,row,item) {
  row.targets=targets(item);
  const covered=new Set();
  row.cards=[];row.extra=0;
  const textEdits=[],meaningEdits=[];
  for(const span of row.card.spans) {
    if(span.action==='keep') continue;
    const isCard=span.action==='suggest';
    const labels=span.candidates.map(c=>c.label || c.text);
    const visible=isCard?await shownAfter(page,span):[];
    if(isCard) assert.deepEqual(visible,[...labels,keep]);
    let selected=null, matched=null;
    for(const choice of span.candidates) {
      const target=row.targets.find(t=>compatible(row.raw,span,choice,t));
      if(target && (!target.auto || !isCard)) {
        covered.add(target.start);
        if(!selected){selected=choice;matched=target;}
      } else if(isCard && (item.kind!=='coin' || /[BbＢｂ]/.test(span.original))) row.extra++;
    }
    if(isCard && keepAll) selected=null;
    if(!isCard) selected=span.candidates[0];
    const chosen=selected?.label || selected?.text || keep;
    if(isCard) await page.locator('.qa-card-options').getByRole('button',{name:chosen,exact:true}).click();
    if(selected) {
      textEdits.push({start:span.start_cp,end:span.end_cp,text:selected.text});
      meaningEdits.push({start:span.start_cp,end:span.end_cp,text:matched?.semantic?'金币':selected.text});
    }
    row.cards.push({ordinal:span.ordinal,original:span.original,start:span.start_cp,end:span.end_cp,visible,chosen});
  }
  row.correct=row.targets.filter(t=>!t.auto && covered.has(t.start)).length;
  row.reachable=covered.size===row.targets.length;
  row.expectedText=apply(row.raw,textEdits);row.expectedMeaning=apply(row.raw,meaningEdits);
  if(row.card.state==='waiting') {
    row.preview=await preview(page).innerText();
    assert.equal(row.preview,row.expectedText);
    await page.getByRole('button',{name:/确认整句并继续/}).click();
  }
  await finish(ctx,page,row);
}

async function shownAfter(page,span) {
  await page.waitForFunction(original=>document.querySelector('.qa-original-focus')?.textContent===original,span.original);
  return shown(page);
}

async function openPage(ctx) {
  const page=await ctx.newPage();
  page.setDefaultTimeout(15000);
  const history=page.waitForResponse(r=>r.url().endsWith('/answer-history')&&r.status()===200);
  await page.goto('/feature-interaction/'); await history;
  await page.waitForFunction(()=>window.HayyoQA?.getActiveId());
  return page;
}

async function main(){
  const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  try {
    const ctx=await browser.newContext({baseURL:base});
    assert.equal((await ctx.request.post('/api/kb/auth/login',{data:{username:'vip-test',password:'synthetic-only'}})).status(),200);
    report.environment=await read(ctx,'/api/kb/acceptance/v2-environment');
    assert.equal(report.environment.mode,mode);
    assert.ok(report.environment.index_ready);
    save();
    if(mode!=='live') {
      const page=await openPage(ctx);
      await require('./correction-v2-interactions.cjs')({page,ctx,report,save,out,modelRow,keep,coin,fresh,facts,finish,shown,preview,buttons});
      return;
    }
    const rows=JSON.parse(fs.readFileSync(path.join(evidence,'20261130-词库候选逐句同条件对照.json'))).cases;
    const list=fs.readFileSync(path.join(evidence,'../纠错顺序实测-69条原句清单.md'),'utf8');
    assert.deepEqual(rows.map(r=>[r.case,r.raw]),Array.from(list.matchAll(/^- \*\*([BW]\d+)\*\*　(.+)$/gm),m=>[m[1],m[2]]));
    assert.equal(rows.flatMap(targets).filter(t=>!t.auto).length,56);
    const storageState=await ctx.storageState();
    const queue=rows.filter(r=>!subset.length || subset.includes(r.case));
    assert.equal(queue.length,subset.length || 69);
    await Promise.all(Array.from({length:Math.min(4,queue.length)}, async()=>{
      const worker=await browser.newContext({baseURL:base,storageState});
      try{
        const page=await openPage(worker);
        while(queue.length) {
          const item=queue.shift(),row={id:item.case,raw:item.raw};
          report.rows.push(row);
          try{await fresh(page,row);await liveCase(worker,page,row,item);}
          catch(e){row.error=e.message;if(row.card)row.facts=await facts(worker,row).catch(()=>null);}
          save();console.log(row.id,row.error||row.terminal?.status);
        }
      } finally{await worker.close();}
    }));
  } finally {report.finished=new Date().toISOString();save();await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
