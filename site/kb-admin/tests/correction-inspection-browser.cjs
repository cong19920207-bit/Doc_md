// Called from the loopback H5 acceptance, sharing the exact question already submitted there.
const assert=require('node:assert/strict');
module.exports=async function inspect(browser,base,user,userPage,saved){
  const restricted=await browser.newContext({baseURL:base});
  assert.equal((await restricted.request.post('/api/kb/auth/login',{data:{username:'audit-only',password:'synthetic-only'}})).status(),200);
  const denied=await restricted.newPage(),reads=[];
  denied.on('request',r=>{if(r.url().includes('/config/correction')) reads.push(r.url());});
  await denied.goto('/kb-admin/?view=lexicon');
  await denied.getByText('查看纠错词库需要「配置查看」权限。').waitFor();
  assert.equal(await denied.locator('#adminNav [data-area="lexicon"]').count(),0);
  assert.equal(reads.length,0);
  assert.equal((await restricted.request.get('/api/kb/config/correction')).status(),403);
  await denied.locator('[data-area="qa"]').click();
  assert.equal(new URL(denied.url()).searchParams.has('view'),false);
  await restricted.close();
  const ctx=await browser.newContext({baseURL:base});
  assert.equal((await ctx.request.post('/api/kb/auth/login',{data:{username:'inspector',password:'synthetic-only'}})).status(),200);
  const page=await ctx.newPage();page.setDefaultTimeout(8000);
  page.on('pageerror',e=>console.error(e.message));
  await page.goto('/kb-admin/');await page.locator('[data-area="qa"]').click();await page.locator('[data-seg="inputs"]').click();
  const form=page.getByRole('form',{name:'输入纠错筛选'}),box=page.locator('#qaDetail');
  const filter=async(id)=>{
    await form.locator('[name=input_id]').fill(id);await form.getByRole('button',{name:'查询'}).click();
    await box.getByText(id,{exact:true}).waitFor();
  };
  for(const [id,decision] of [['in-1a21c1895f8-22f6ad33','跳过后按原词提交'],[saved.input_id,'明确保留']]){
    await filter(id);
    const groups=box.locator('.kb-split section');
    assert.deepEqual(await groups.nth(0).locator('mark').allTextContents(),['虫子','虫子']);
    assert.deepEqual(await groups.nth(1).locator('mark').allTextContents(),['充值','虫子']);
    assert.equal(await groups.nth(0).locator('div').innerText(),saved.raw_text);
    assert.equal(await groups.nth(1).locator('div').innerText(),saved.revision.effective_text);
    assert.ok((await box.innerText()).includes(decision));
  }
  const raw='VIP等级8级需要虫子多少美金';
  const prev=await userPage.evaluate(()=>window.HayyoQA.getActiveId());
  await userPage.locator('[data-qa-new]').click();
  await userPage.waitForFunction(v=>window.HayyoQA.getActiveId()!==v,prev);
  const conversation=await userPage.evaluate(()=>window.HayyoQA.getActiveId());
  await userPage.locator('#qaInput').fill(raw);await userPage.locator('#qaSend').click();
  const card=userPage.locator('[data-input-id]');await card.getByRole('group',{name:/你说的/}).waitFor();
  const input=await card.getAttribute('data-input-id');
  await filter(input);await box.getByText('尚未定稿',{exact:true}).waitFor();await box.getByText('问答未启动',{exact:true}).waitFor();
  await card.getByRole('button',{name:'自行修改整句'}).click();
  await card.getByLabel('编辑完整问句').fill('VIP9需要消费多少美元');
  await card.getByRole('button',{name:'预览手改问句'}).click();await card.getByRole('button',{name:'确认整句并继续'}).click();
  await userPage.locator('[data-qa-regen]').first().waitFor();
  const route='**/input-corrections/lookup?*';
  await page.route(route,r=>r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'隔离读取故障'})}),{times:1});
  await box.getByRole('button',{name:'刷新详情'}).click();await box.getByRole('button',{name:'重试详情'}).click();
  await box.getByText('VIP9需要消费多少美元',{exact:true}).waitFor();await box.getByText('未进入检索',{exact:true}).waitFor();
  assert.equal(await box.locator('.kb-split section').nth(1).locator('mark').count(),0);
  const responses=await (await ctx.request.get('/api/kb/admin/input-corrections/lookup',{params:{target_type:'input',target_id:input,conversation_id:conversation}})).json();
  assert.equal(responses.executions.length,1);
  const config='/api/kb/config/correction/settings';
  async function switchEnabled(value) {
    const state=await (await ctx.request.get(config)).json();
    const body={name:'enabled',expected_rev:state.enabled.rev};
    const saved=await (await ctx.request.post(config+'/save',{data:{...body,value,op_id:'save-'+value}})).json();
    assert.equal(saved.status,'success');
    const applied=await (await ctx.request.post(config+'/apply',{data:{...body,expected_rev:saved.result.rev,op_id:'apply-'+value}})).json();
    assert.equal(applied.status,'success');
  }
  for(const [mode,raw,label] of [['disabled','VIP权益','主动停用'],['fallback','VIP8需要虫子多少美金','备用快照'],['unavailable','VIP权益','检测不可用'],['active','VIP权益','当前词库']]){
    if(mode==='disabled')await switchEnabled(false);
    if(mode==='fallback')await switchEnabled(true);
    await ctx.request.post('/fixture/detection',{data:{mode:mode==='disabled'?'active':mode}});
    const conv=await (await user.request.post('/api/kb/conversations',{data:{title:'四种检测结果'}})).json();
    const key=conv.id||conv.conversation?.id;
    const received=await (await user.request.post('/api/kb/inputs',{data:{conversation_id:key,query:raw,client_request_id:'four-states-'+mode}})).json();
    assert.ok(received.input_id,JSON.stringify(received));
    await filter(received.input_id);const actual=await box.innerText();assert.ok(actual.includes(label),actual);
    if(mode==='fallback')assert.ok(actual.includes('有候选'));
    if(mode==='active')assert.ok(actual.includes('无建议'));
    console.log('M6 detection',mode,received.input_id);
  }
  // The failure example was collected at the embedding boundary in the real two-execution STEP-023 suite.
  const replay=await (await ctx.request.get('/api/kb/admin/input-corrections',{params:{exec_id:'qr-1a21c49fcbd-f2a1c1ce'}})).json();
  if(replay.items.length){
    await filter(replay.items[0].input_id);
    const choices=box.locator('[data-input-exec]');assert.equal(await choices.count(),2);
    await choices.last().click();await box.getByText(/故障用例/).first().waitFor();
    await choices.first().click();await box.getByText(/VIP等级8级需要充值多少美金/).first().waitFor();
    assert.ok(!(await box.innerText()).includes('故障用例'));
  }
  await require('./correction-sample-fixture.cjs')(ctx,user,box,filter);
  await filter(input);
  let released;
  const gate=new Promise(r=>released=r);
  let observed;
  const started=new Promise(r=>observed=r);
  await page.route(route,async r=>{const data=await r.fetch();observed();await gate;await r.fulfill({response:data});},{times:1});
  await box.getByRole('button',{name:'刷新详情'}).click();await started;
  await filter(saved.input_id);released();await box.getByText(saved.input_id,{exact:true}).waitFor();
  await ctx.request.post('/fixture/inspection-access',{data:{enabled:false}});
  await box.getByRole('button',{name:'刷新详情'}).click();await page.getByText('当前无权查看输入纠错',{exact:true}).waitFor();
  assert.equal(await box.locator('mark').count(),0);assert.equal(await page.locator('[data-input]').count(),0);
  await ctx.request.post('/fixture/inspection-access',{data:{enabled:true}});
  console.log('M6 browser',saved.input_id,input,conversation,responses.executions[0].exec_id);
  if(process.env.CORRECTION_M7_BROWSER){
    const question=await (await user.request.get('/api/kb/conversations/'+saved.conversation_id+'/inputs/'+saved.input_id)).json();
    assert.equal((await user.request.post('/api/kb/rounds/'+question.exec_id+'/feedback',{data:{feedback:'down'}})).status(),200);
    async function openRole(name,area){
      const role=await browser.newContext({baseURL:base});
      assert.equal((await role.request.post('/api/kb/auth/login',{data:{username:name,password:'synthetic-only'}})).status(),200);
      const p=await role.newPage();p.setDefaultTimeout(8000);
      await p.goto('/kb-admin/');await p.locator('[data-area="'+area+'"]').click();
      return {role,p};
    }
    const fb=await openRole('feedback-only','qa');
    await fb.p.locator('[data-seg=down]').click();
    await fb.p.getByText(saved.revision.effective_text,{exact:true}).first().waitFor();
    assert.ok(!(await fb.p.locator('#qaDetail').innerText()).includes(saved.raw_text));
    assert.equal(await fb.p.locator('[data-seg=inputs]').count(),0);
    const exec=await openRole('execution-only','qa');
    assert.equal(await exec.p.locator('[data-seg=inputs]').count(),0);
    const readExec=await exec.role.request.get('/api/kb/rounds/'+question.exec_id);
    assert.equal(readExec.status(),200);
    assert.ok(!(await readExec.text()).includes(saved.raw_text));
    const onlyAudit=await openRole('audit-only','qa');
    await onlyAudit.p.locator('[data-seg=inputs]').click();
    await onlyAudit.p.locator('form [name=input_id]').fill(saved.input_id);
    await onlyAudit.p.getByRole('button',{name:'查询',exact:true}).click();
    await onlyAudit.p.locator('#qaDetail').getByText(saved.input_id,{exact:true}).waitFor();
    assert.ok((await onlyAudit.p.locator('#qaDetail').innerText()).includes(saved.raw_text));
    assert.equal(await onlyAudit.p.getByRole('button',{name:'打开完整执行明细'}).count(),0);
    const ops=await openRole('ops-only','audit');
    await ops.p.locator('#auditFilter [name=action]').fill('correction_setting_apply');
    await ops.p.locator('#auditFilter [name=since]').fill('2026-11-26');await ops.p.locator('#auditFilter [name=until]').fill('2026-11-28');
    await ops.p.locator('#auditFilter button[type=submit]').click();
    await ops.p.locator('#auditBody').getByText('生效纠错设置').first().waitFor();
    assert.ok(!(await ops.p.locator('#auditBody').innerText()).includes(saved.raw_text));
    console.log('M7 role pages',question.exec_id);
    for(const r of [fb,exec,onlyAudit,ops])await r.role.close();
  }
  await ctx.close();
};
