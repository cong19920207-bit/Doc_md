// Run against tests/session_lock_browser_server.py, never against a deployed site.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const base=new URL(process.argv[2]);
assert.equal(base.hostname,'127.0.0.1','only the isolated loopback fixture is allowed');
const out=process.argv[3];fs.mkdirSync(out,{recursive:true});

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.HAYYO_TEST_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  const report={url:base.href,model:'controlled fixture; real API/SSE and message stores',checks:[],requests:[],errors:[]};
  const page=await context.newPage();
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('request',r=>{if(r.url().includes('/api/kb/ask'))report.requests.push(JSON.parse(r.postData()));});
  const api=async(p,body)=>{const r=await context.request.post(new URL(p,base).href,{data:body});assert.equal(r.status(),200,await r.text());return r.json();};
  const control=(action,query='',extra={})=>api('/__test/control',{action,query,...extra});
  const facts=async()=>{const r=await context.request.get(new URL('/__test/facts',base).href);return r.json();};
  const active=()=>page.evaluate(()=>window.HayyoQA.getActiveId());
  const select=async id=>{await page.locator('[data-conv="'+id+'"] .qa-conv-select').click();assert.equal(await active(),id);};
  const send=async text=>{await page.locator('#qaInput').fill(text);await page.locator('#qaSend').click();};
  const text=()=>page.locator('#qaMessages').innerText();
  const waitPartial=async(id,marker)=>page.waitForFunction(({id,marker})=>window.HayyoQA.getConversations().find(c=>c.id===id)?.messages.some(m=>m.text.includes(marker)),{id,marker});
  const waitDone=async id=>page.waitForFunction(id=>!window.HayyoQA.isBusy(id),id);
  try{
    await api('/api/kb/auth/login',{username:'session-test',password:'local-test-only'});
    const initialHistory=page.waitForResponse(r=>r.url().endsWith('/answer-history')&&r.status()===200);
    await page.goto(base.href);await initialHistory;
    const a=await active();await send('A_ONLY');await waitPartial(a,'A_ONLY partial');
    assert.equal(await page.locator('[data-qa-new]').isEnabled(),true);
    await page.locator('[data-qa-new]').click();await page.waitForFunction(id=>window.HayyoQA.getActiveId()!==id,a);const b=await active();
    await send('B_ONLY');await waitPartial(b,'B_ONLY partial');
    await page.locator('[data-qa-new]').click();await page.waitForFunction(id=>window.HayyoQA.getActiveId()!==id,b);const c=await active();
    await page.locator('#qaInput').fill('C_ONLY unsent draft');await page.locator('#qaInput').focus();
    await page.locator('#qaInput').evaluate(e=>e.setSelectionRange(2,8));
    const before=await page.locator('#qaInput').evaluate(e=>({value:e.value,start:e.selectionStart,end:e.selectionEnd,focus:document.activeElement===e,scroll:e.closest('.qa-main').scrollTop}));
    await control('token','A_ONLY',{text:' A_ONLY background '});await waitPartial(a,'background');
    const after=await page.locator('#qaInput').evaluate(e=>({value:e.value,start:e.selectionStart,end:e.selectionEnd,focus:document.activeElement===e,scroll:e.closest('.qa-main').scrollTop}));
    assert.deepEqual(after,before);assert.equal(await active(),c);assert.doesNotMatch(await text(),/A_ONLY|B_ONLY/);
    await page.screenshot({path:path.join(out,'wide-generating.png')});
    await control('finish','A_ONLY',{text:' A_ONLY final'});await waitDone(a);
    assert.equal(await page.evaluate(id=>window.HayyoQA.isBusy(id),b),true);assert.equal(await active(),c);
    await select(a);assert.match(await text(),/A_ONLY final/);assert.doesNotMatch(await text(),/B_ONLY/);
    await select(b);assert.match(await text(),/B_ONLY/);assert.doesNotMatch(await text(),/A_ONLY/);
    await control('finish','B_ONLY',{text:' B_ONLY final'});await waitDone(b);
    let f=await facts();for(const [id,marker] of [[a,'A_ONLY'],[b,'B_ONLY']]){
      const rows=f.messages.filter(m=>m.conv_id===id);assert.equal(rows.length,2);assert.equal(rows[0].content,marker);assert(rows[1].content.includes(marker+' final'));assert.equal(rows[0].round_id,rows[1].round_id);assert.equal(rows[0].exec_id,rows[1].exec_id);assert.equal(f.generated[marker],1);
    }
    report.checks.push('AC01/02/03/05/20 real parallel streams, new/switch, source facts, focus/draft preserved');

    // Refresh uses the old logical question, continues in background and adopts only A's version.
    await select(a);await page.locator('[data-qa-regen]').click();await page.waitForFunction(id=>window.HayyoQA.isBusy(id),a);
    await select(c);await control('finish','A_ONLY',{text:' A_ONLY refreshed'});await waitDone(a);await select(a);
    assert.match(await text(),/A_ONLY refreshed/);f=await facts();assert.equal(f.messages.filter(m=>m.conv_id===a&&m.role==='user').length,1);
    report.checks.push('AC12 background refresh, one User, source version adopted');

    // Server rejects an unsaved User while another conversation has an unsent draft.
    await select(a);await control('user_fail');await send('A_REJECTED');await select(c);
    await page.waitForFunction(id=>!window.HayyoQA.isBusy(id),a);assert.equal(await page.locator('#qaInput').inputValue(),'C_ONLY unsent draft');
    await select(a);assert.equal(await page.locator('#qaInput').inputValue(),'A_REJECTED');report.checks.push('AC06 rejected question restores original conversation draft');

    // Truncate only the SSE subscription and observe the same server task through /status.
    await select(c);await control('drop','C_DROP');await send('C_DROP');
    await page.waitForFunction(()=>document.querySelector('#qaMessages').textContent.includes('连接中断'));
    const dAsk=report.requests.find(r=>r.query==='C_DROP');assert(dAsk);
    await select(b);await send('B_DURING_DROP');await waitPartial(b,'B_DURING_DROP partial');
    await control('finish','C_DROP',{text:' C_DROP final'});await waitDone(c);assert.equal(await page.evaluate(id=>window.HayyoQA.isBusy(id),b),true);
    await control('finish','B_DURING_DROP',{text:' B_DURING_DROP final'});await waitDone(b);await select(c);assert.match(await text(),/C_DROP final/);
    f=await facts();assert.equal(f.generated.C_DROP,1);assert.equal(report.requests.filter(r=>r.query==='C_DROP').length,1);
    report.checks.push('AC14 real subscription EOF, source status recovery, original execution generated once');

    // Clear must wait behind a PUT already sent from this page.
    await page.locator('[data-qa-new]').click();await page.waitForFunction(id=>window.HayyoQA.getActiveId()!==id,c);const d=await active();
    await control('hold_put');await send('D_BARRIER');await waitPartial(d,'D_BARRIER partial');
    assert.equal(await page.locator('[data-qa-clear]').isEnabled(),false);
    await control('finish','D_BARRIER',{text:' D_BARRIER final'});await waitDone(d);
    await page.locator('[data-qa-clear]').click();await page.waitForFunction(()=>document.querySelector('#qaSend').disabled);
    f=await facts();assert(!f.writes.some(w=>w==='CLEAR /api/kb/conversations/'+d+'/clear'));
    await control('release_put');await page.waitForFunction(id=>window.HayyoQA.getConversations().find(c=>c.id===id).messages.length===0,d);
    f=await facts();const writes=f.writes.filter(w=>w.includes(d));assert.equal(writes[0],'PUT /api/kb/conversations/'+d);assert(writes.includes('CLEAR /api/kb/conversations/'+d+'/clear'));
    const payload=JSON.parse(f.conversations.find(r=>r.id===d).payload);assert.deepEqual(payload.lastChunks,[]);assert.deepEqual(payload.citationsOpen,{});
    report.checks.push('AC16/17 actual PUT completes before clear; stale chunks absent in server payload');

    // A slower creation must not steal a later selection.
    let releaseCreate;await page.route('**/api/kb/conversations',async route=>{
      if(route.request().method()!=='POST')return route.continue();
      await new Promise(r=>releaseCreate=r);await route.continue();
    });
    await page.locator('[data-qa-new]').click();await page.waitForTimeout(100);await select(b);releaseCreate();
    await page.waitForFunction(()=>window.HayyoQA.getConversations().length>=5);assert.equal(await active(),b);await page.unroute('**/api/kb/conversations');
    report.checks.push('AC18 real create response delayed, later selection retained');

    await page.setViewportSize({width:390,height:844});await send('B_MOBILE');await waitPartial(b,'B_MOBILE partial');
    await page.locator('[data-qa-new]').click();await page.waitForFunction(id=>window.HayyoQA.getActiveId()!==id,b);const mobile=await active();
    assert.equal(await page.locator('#qaInput').isEnabled(),true);await page.screenshot({path:path.join(out,'mobile-generating.png')});
    await select(b);await control('finish','B_MOBILE',{text:' B_MOBILE final'});await waitDone(b);assert.match(await text(),/B_MOBILE final/);
    assert.notEqual(mobile,b);report.checks.push('AC22 390px new/switch remains usable while original stream runs');
    assert.deepEqual(report.errors,[]);report.result='PASS';
  }catch(e){report.result='FAIL';report.failure=e.stack;await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e;}
  finally{fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));await browser.close();}
  console.log(JSON.stringify({result:report.result,checks:report.checks,asks:report.requests.length}));
})().catch(e=>{console.error(e);process.exitCode=1;});
