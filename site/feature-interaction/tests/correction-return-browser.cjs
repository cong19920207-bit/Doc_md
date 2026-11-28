// Runs against the loopback H5 fixture after authentication.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const endpoint='/api/kb/conversations';
const short='VIP等级8级需要虫子多少美金';

async function verifyNavigation(ctx,page) {
  const active=()=>page.evaluate(()=>window.HayyoQA.getActiveId());
  const card=page.locator('[data-input-id]');
  const fixture=async(id,data)=>assert.equal((await ctx.request.post('/fixture/state/'+id,{data})).status(),200);
  async function blank() {
    const id=await active();
    await page.locator('[data-qa-new]').click();
    await page.waitForFunction(old=>window.HayyoQA.getActiveId()!==old,id);
    return active();
  }
  async function type(text,enter=false) {
    await page.locator('#qaInput').fill(text);
    if (enter) await page.locator('#qaInput').press('Enter');
    else await page.locator('#qaSend').click();
  }
  const origin=await blank();
  await type('请记录这个问候');
  await page.locator('[data-qa-regen]').first().waitFor();
  await type(short,true);
  await card.getByRole('group',{name:/你说的/}).waitFor();
  const ident=await card.getAttribute('data-input-id');
  assert.equal(await page.locator('[data-qa-regen]').first().isDisabled(),true);
  await page.reload();await page.locator('[data-input-id="'+ident+'"]').waitFor();
  const other=await blank();
  await type('另一会话普通问题');
  await page.locator('[data-qa-regen]').first().waitFor();
  assert.equal(await page.locator('[data-qa-regen]').first().isDisabled(),false);
  await page.locator('[data-conv="'+origin+'"]').click();
  await page.locator('[data-input-id="'+ident+'"]').waitFor();
  await card.getByRole('button',{name:'收起确认卡'}).click();
  page.once('dialog',async d=>{assert.match(d.message(),/结束待确认问题并发送新问题/);await d.dismiss();});
  await type('换一题');
  assert.equal((await (await ctx.request.get(endpoint+'/'+origin+'/current-input')).json()).card.input_id,ident);
  page.once('dialog',d=>d.accept());
  await fixture(origin,{busy:true});
  await type('换一题');
  await card.getByRole('button',{name:'重试本题'}).waitFor();
  await page.getByText(/会话忙，请重试/).first().waitFor();
  const frozen=await card.getAttribute('data-input-id');
  assert.notEqual(frozen,ident);
  await card.getByRole('button',{name:'重试本题'}).click();
  assert.equal(await card.getAttribute('data-input-id'),frozen);
  await fixture(origin,{permission:false});
  await card.getByRole('button',{name:'重试本题'}).click();
  await page.getByText(/需要知识问答权限|没有权限|没有知识问答权限/).first().waitFor();
  await fixture(origin,{permission:true,busy:false});
  await page.reload();await card.getByRole('button',{name:'重试本题'}).waitFor();
  page.once('dialog',d=>d.accept());
  await card.getByRole('button',{name:'放弃本题，改问新题'}).click();
  await card.getByText('本题已放弃，问答未启动').waitFor();
  console.log('M4 H5 cross-session',origin,ident,other,'abandoned',frozen);

  const historic=execFileSync('git',['show','0dfc424ce8b0d066314d9b6203c56443ee9222ca:site/feature-interaction/qa.js'],
    {cwd:path.resolve(__dirname,'../../..'),encoding:'utf8'});
  const old=await ctx.newPage();old.setDefaultTimeout(8000);
  const qaScript=/\/qa\.js(?:\?.*)?$/;
  await old.route(qaScript,r=>r.fulfill({contentType:'application/javascript',body:historic}));
  await old.goto('/feature-interaction/');
  await old.locator('[data-conv="'+origin+'"]').click();
  await old.locator('[data-qa-regen]').first().click();
  await old.getByText(/请刷新到新版问答页面后继续/).first().waitFor();
  await old.locator('[data-qa-new]').click();
  await old.waitForFunction(prior=>window.HayyoQA.getActiveId()!==prior,origin);
  const oldConv=await old.evaluate(()=>window.HayyoQA.getActiveId());
  await old.locator('#qaInput').fill(short);await old.locator('#qaSend').click();
  await old.getByText(/请刷新到新版问答页面后继续/).first().waitFor();
  const receipt=(await (await ctx.request.get(endpoint+'/'+oldConv+'/current-input')).json()).card;
  assert.equal(receipt.raw_text,short);
  await old.unroute(qaScript);await old.reload();
  await old.locator('[data-input-id="'+receipt.input_id+'"]').waitFor();
  assert.equal(await old.locator('#qaMessages .qa-row.user .qa-body').innerText(),short);
  assert.equal(await old.locator('#qaCorrectionDock [data-input-id]').count(),1);
  const history=await (await ctx.request.get(endpoint+'/'+oldConv+'/answer-history')).json();
  assert.equal(history.messages.length,0);
  await old.reload();await old.locator('[data-input-id="'+receipt.input_id+'"]').waitFor();
  const chipPage=await ctx.newPage();
  await chipPage.route('**/api/kb/heatmap',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({items:[{display_name:short}]})}));
  await chipPage.goto('/feature-interaction/');
  await chipPage.locator('[data-qa-new]').click();
  const chip=chipPage.locator('[data-qa-chip]').filter({hasText:short});
  await chip.click();
  await chipPage.locator('[data-input-id]').getByRole('group',{name:/你说的/}).waitFor();
  const chipId=await chipPage.locator('[data-input-id]').getAttribute('data-input-id');
  assert.ok(chipId && chipId!==receipt.input_id);
  await chipPage.close();
  console.log('M4 upgrade send and regeneration',oldConv,receipt.input_id);
  await old.close();
}

module.exports={verifyNavigation};

async function verifyReturn(ctx,page) {
  const request=ctx.request;
  const day='2026-11-27T';
  async function setTime(at) {
    assert.equal((await request.post('/fixture/clock',{data:{now:at?day+at:null}})).status(),200);
  }
  async function fixture(id,data) {
    const response=await request.post('/fixture/state/'+id,{data});
    assert.equal(response.status(),200,await response.text());
  }
  async function create() {
    return (await (await request.post(endpoint,{data:{title:'返回边界样本'}})).json()).id;
  }
  const account=(await (await request.get('/api/kb/auth/me')).json()).id;
  const withBoth=await create(),onlyUser=await create(),onlyAnswer=await create();
  await setTime('10:00:00');
  const waiting=(await (await request.post('/api/kb/inputs',{data:{
    conversation_id:onlyUser,query:short,client_request_id:'boundary'}})).json()).input_id;
  await fixture(onlyUser,{input_at:day+'10:00:00'});
  await fixture(withBoth,{completed_at:day+'10:05:00',asked_at:day+'10:00:00'});
  await fixture(onlyAnswer,{completed_at:day+'10:05:00'});
  let tab;
  async function visit(id,entrance,time,newExpected) {
    if(tab) await tab.close();
    await setTime(time);
    await page.evaluate(([account,conv])=>localStorage.setItem('hayyo-qa-last.'+account,conv),[account,id]);
    tab=await ctx.newPage();tab.setDefaultTimeout(7000);
    const picked=tab.waitForResponse(r=>r.url().endsWith('/'+id+'/return-state'));
    if(entrance==='login') {
      await request.post('/api/kb/auth/logout');
      await tab.goto('/feature-interaction/');
      await tab.locator('#loginUser').fill('asker');await tab.locator('#loginPass').fill('synthetic-only');
      await tab.locator('#loginSubmit').click();
    } else await tab.goto('/feature-interaction/');
    const decision=await (await picked).json();
    assert.equal(decision.new_conversation,newExpected);
    if(newExpected) {
      await tab.waitForFunction(old=>!!window.HayyoQA && window.HayyoQA.getActiveId()!==old &&
        window.HayyoQA.getConversations().some(c=>c.id===old),id);
      assert.equal(await tab.locator('.qa-row.user').count(),0);
    } else await tab.waitForFunction(id=>window.HayyoQA.getActiveId()===id,id);
    return tab.evaluate(()=>window.HayyoQA.getActiveId());
  }
  const unknown=[];
  for(const dates of [['09:00:00','09:00:00'],['09:00:00','12:03:00'],['12:03:00','12:03:00']]){
    const conv=await create();await fixture(conv,{dates:dates.map(t=>day+t)});unknown.push(conv);
  }
  for(const entrance of ['reopen','login']) {
    for(const [time,isNew] of [['12:03:00',false],['12:05:00',false],['12:05:01',true]]) await visit(withBoth,entrance,time,isNew);
    await visit(onlyAnswer,entrance,'12:05:00',false);await visit(onlyAnswer,entrance,'12:05:01',true);
    await visit(onlyUser,entrance,'12:00:00',false);await visit(onlyUser,entrance,'12:00:01',true);
    for(const conv of unknown) await visit(conv,entrance,'12:03:00',false);
  }
  await visit(onlyUser,'reopen','12:00:00',false);
  await tab.locator('[data-input-id="'+waiting+'"]').getByRole('button',{name:'收起确认卡'}).click();
  await tab.locator('#qaInput').fill('正在编辑的草稿');
  await setTime('13:00:00');
  await tab.evaluate(()=>window.HayyoQA.onEnter());
  assert.equal(await tab.evaluate(()=>window.HayyoQA.getActiveId()),onlyUser);
  assert.equal(await tab.locator('#qaInput').inputValue(),'正在编辑的草稿');
  await tab.locator('[data-conv="'+withBoth+'"]').click();
  assert.equal(await tab.evaluate(()=>window.HayyoQA.getActiveId()),withBoth);
  await visit(onlyUser,'reopen','13:00:00',true);
  await tab.getByRole('button',{name:'继续上次问题'}).click();
  await tab.locator('[data-input-id="'+waiting+'"]').waitFor();
  await visit(onlyUser,'reopen','13:00:00',true);
  const resume=tab.getByRole('button',{name:'继续上次问题'});await resume.waitFor();
  await setTime('18:00:00');await resume.click();
  await tab.locator('[data-input-id="'+waiting+'"]').getByText('确认已过期').waitFor();
  await setTime('10:00:00');
  const otherConv=await create();
  const other=(await (await request.post('/api/kb/inputs',{data:{conversation_id:otherConv,query:short,client_request_id:'other-tab'}})).json());
  await fixture(otherConv,{input_at:day+'10:00:00'});
  await visit(otherConv,'reopen','13:00:00',true);
  await tab.getByRole('button',{name:'继续上次问题'}).waitFor();
  assert.equal((await request.post(endpoint+'/'+otherConv+'/inputs/'+other.input_id+'/decision',
    {data:{action_id:'other-device',mode:'original'}})).status(),200);
  await tab.getByRole('button',{name:'继续上次问题'}).click();
  await tab.locator('[data-input-id="'+other.input_id+'"]').getByText('已定稿，待受理').waitFor();
  console.log('M4 return boundaries both entrances',withBoth,onlyAnswer,onlyUser,waiting,'unknown timestamps',unknown.join(','));
  await tab.close();await setTime(null);
}

async function verifyDispatch(ctx,page) {
  const card=page.locator('[data-input-id]');
  for(const mode of ['normal','late','crash']) {
    const before=await page.evaluate(()=>window.HayyoQA.getActiveId());
    await page.locator('[data-qa-new]').click();
    await page.waitForFunction(old=>window.HayyoQA.getActiveId()!==old,before);
    const conv=await page.evaluate(()=>window.HayyoQA.getActiveId());
    async function state(data) {
      assert.equal((await ctx.request.post('/fixture/state/'+conv,{data})).status(),200);
    }
    await state({paused:true,temperature:0.42});
    const sends=[];
    const listener=req=>{if(req.url().endsWith('/inputs')&&req.method()==='POST') sends.push(req.url());};
    page.on('request',listener);
    const accepted=page.waitForResponse(r=>r.url().endsWith('/accept'));
    await page.locator('#qaInput').fill('VIP体验卷怎么领');await page.locator('#qaInput').press('Enter');
    const {exec_id}=await (await accepted).json();assert.ok(exec_id);
    await state({temperature:0.98});
    const status=page.waitForResponse(r=>r.url().endsWith('/'+exec_id+'/status'));
    await page.reload();await status;
    async function worker(action) {
      const resp=await ctx.request.post('/fixture/dispatch/'+conv+'/'+exec_id+'/'+action);
      assert.equal(resp.status(),200,await resp.text());return (await resp.json()).calls;
    }
    const calls=await worker(mode);
    if(mode==='crash') assert.deepEqual(await worker('normal'),calls);
    assert.equal(calls.length,mode==='late'?0:1);
    if(calls.length) assert.deepEqual(calls[0],{query:'VIP体验券怎么领',temperature:0.42});
    if(mode==='late') await page.getByText('处理超时，本轮未完成。',{exact:true}).waitFor();
    else if(mode==='crash') await page.getByText('服务中断，本轮未完成。可重试。',{exact:true}).waitFor();
    else {
      const result=await (await ctx.request.get('/api/kb/rounds/'+exec_id+'/status')).json();
      assert.ok(result.text);await page.getByText(result.text,{exact:true}).first().waitFor();
    }
    assert.equal(sends.length,1);assert.equal(await card.count(),0);
    page.off('request',listener);
    console.log('M4 reconnect',mode,conv,exec_id,'external calls',calls.length);
  }
}
module.exports.verifyDispatch=verifyDispatch;
module.exports.verifyReturn=verifyReturn;
