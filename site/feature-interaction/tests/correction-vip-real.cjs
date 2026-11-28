// Opt-in browser acceptance. The server isolates the authorized corpus, credentials and synthetic account.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {createInterface}=require('node:readline');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

async function accept(){
  assert.equal(process.env.HAYYO_CORRECTION_REAL_ACCEPTANCE,'1');
  const root=path.resolve(__dirname,'../..'),dir=path.join(root,'kb-api');
  const out=process.env.CORRECTION_EVIDENCE_DIR;assert.ok(out);
  fs.mkdirSync(out,{recursive:true});
  const previous=process.env.CORRECTION_REAL_RESUME && JSON.parse(fs.readFileSync(path.join(out,'VIP真实问答实测.json'),'utf8'));
  const log=previous||{environment:'本机 H5/FastAPI、隔离 MySQL、Qdrant 本地引擎、DeepSeek 与阿里云百炼实际调用',
    corpus:['vip','recharge','merchant','coupon'],rounds:[]};
  delete log.failure;delete log.screen;
  const save=()=>fs.writeFileSync(path.join(out,'VIP真实问答实测.json'),JSON.stringify(log,null,2));
  const child=spawn(path.join(dir,'.venv/bin/python'),['tests/correction_real_server.py'],{cwd:dir,stdio:['ignore','pipe','inherit']});
  let browser,page;
  try{
    const lines=createInterface({input:child.stdout});
    const [base]=await Promise.race([once(lines,'line'),once(child,'exit').then(()=>{throw Error('服务未能启动');})]);
    assert.equal(new URL(base).hostname,'127.0.0.1');
    browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
    const ctx=await browser.newContext({baseURL:base,viewport:{width:1240,height:900}});
    page=await ctx.newPage();page.setDefaultTimeout(15000);
    page.on('pageerror',err=>console.error('H5',err.message));
    const get=async(url)=>{const res=await ctx.request.get(url);assert.equal(res.status(),200,url);return res.json();};
    const waitReady=Date.now()+240000;
    while(true){
      const h=await get('/api/kb/health');
      if(h.index_ready){log.chunks=h.chunk_count;break;}
      if(h.startup_error||Date.now()>waitReady)throw Error(h.startup_error||'四份资料的索引未就绪');
      await new Promise(r=>setTimeout(r,700));
    }
    assert.equal((await ctx.request.post('/api/kb/auth/login',{data:{username:'vip-test',password:'synthetic-only'}})).status(),200);
    const history=page.waitForResponse(r=>r.url().endsWith('/answer-history')&&r.status()===200);
    await page.goto('/feature-interaction/');await history;
    await page.locator('#qaInput').waitFor();
    await page.waitForFunction(()=>window.HayyoQA?.getActiveId());
    let conv=await page.evaluate(()=>window.HayyoQA.getActiveId());
    async function blank(){
      const created=page.waitForResponse(r=>r.url().endsWith('/api/kb/conversations')&&r.request().method()==='POST');
      await page.locator('[data-qa-new]').click();const id=(await (await created).json()).id;await page.waitForFunction(value=>window.HayyoQA.getActiveId()===value,id);
      conv=await page.evaluate(()=>window.HayyoQA.getActiveId());return conv;
    }
    if(!log.rounds.length)await blank();
    else if(log.rounds.length===1){const old=log.rounds[0].conversation_id;await page.locator('[data-conv="'+old+'"]').click();await page.waitForFunction(id=>window.HayyoQA.getActiveId()===id,old);conv=old;}
    const trace=()=>get('/api/kb/acceptance/trace/'+conv);
    async function send(raw,confirm=false){
      const prior=await trace();
      await page.locator('#qaInput').fill(raw);
      const [response]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/kb/inputs')&&r.request().method()==='POST'),page.locator('#qaSend').click()]);
      const card=await response.json();console.log('H5 submit',card.input_id,card.state);assert.ok(card.input_id,JSON.stringify(card));
      if(confirm){
        const ui=page.locator('[data-input-id]');await ui.getByRole('button',{name:'充值',exact:true}).click();
        const preview=await ui.locator('[data-input-preview]').innerText();
        const at=await trace();log.preview={raw,preview,messages:at.messages-prior.messages,executions:at.executions-prior.executions,modelCalls:at.calls.length-prior.calls.length};
        assert.equal(log.preview.messages+log.preview.executions+log.preview.modelCalls,0);save();
        await page.screenshot({path:path.join(out,'VIP8-确认预览.png')});
        await ui.getByRole('button',{name:'确认整句并继续'}).click();
      }
      const lookup='/api/kb/admin/input-corrections/lookup?'+new URLSearchParams({conversation_id:conv,target_type:'input',target_id:card.input_id});
      const max=Date.now()+180000;
      let facts,e,detail;
      while(Date.now()<max){
        facts=await get(lookup);e=facts.executions[0];
        if(e&&['completed','interrupted','failed'].includes(e.status)){detail=await get('/api/kb/rounds/'+e.exec_id);break;}
        await new Promise(r=>setTimeout(r,650));
      }
      assert.ok(detail,'真实执行未取得终态');
      const st=await get('/api/kb/rounds/'+e.exec_id+'/status');
      const at=await trace(),calls=at.calls.slice(prior.calls.length);
      const effective=facts.revisions[0].effective_text;
      const sources=(detail.c_gen||[]).map(x=>({path:x.path,section:x.chunk_id,heading:x.heading}));
      const ans=st.text||'';
      const row={input_id:card.input_id,conversation_id:conv,input_revision_id:e.input_revision_id,exec_id:e.exec_id,
        raw,effective,route:detail.route,routerInputs:calls.filter(c=>c.stage==='router').map(c=>c.query),
        effectiveRetrieval:e.facts.retrieval,knowledgeSources:sources,answer:ans,status:e.status,error:detail.error_type,
        correctionNotice:st.correction_notice,answerVersion:st.version_no,check:detail.check_status,
        callUsage:detail.call_usage,context:detail.snapshot,decision:facts.revisions[0].decisions,
        promptUsed:calls.filter(c=>c.stage==='generate').map(c=>({includedVip8:/VIP\s*8|8\s*级/i.test(c.message),
        includedVip9:/VIP\s*9|9\s*级/i.test(c.message),containsRecharge:/充值/.test(c.message),containsCurrency:/美元|美金/.test(c.message)}))};
      log.rounds.push(row);save();
      console.log('M8 real',row.exec_id,row.status,row.route,'sources',sources.length,'error',row.error);
      if(ans){await page.waitForFunction(n=>document.querySelectorAll('[data-qa-regen]').length>=n,log.rounds.filter(r=>r.conversation_id===conv).length,{timeout:20000});row.visibleAnswer=await page.locator('.qa-row:not(.user) .qa-body').last().innerText();save();}
      await page.screenshot({path:path.join(out,'第'+log.rounds.length+'轮-页面.png')});
      return row;
    }
    if(!log.rounds.length)await send('VIP等级8级需要虫子多少美金',true);
    if(log.rounds.length===1)await send('那9级呢？');
    if(log.rounds.length===2 && process.env.CORRECTION_REUSE_COUPON){
      const prior=JSON.parse(fs.readFileSync(path.join(out,'补测前四轮.json'),'utf8'));
      const coupon=prior.rounds[2];assert.equal(coupon.raw,'VIP体验卷怎么领');assert.equal(coupon.status,'completed');log.rounds.push(coupon);save();
    }
    if(log.rounds.length===2){await blank();await send('VIP体验卷怎么领');}
    if(log.rounds.length===3){await blank();await send('VIP8需要充值多少美金');}
    const admin=await ctx.newPage();await admin.goto('/kb-admin/');await admin.locator('[data-area=qa]').click();await admin.locator('[data-seg=inputs]').click();
    for(const [index,row] of log.rounds.slice(0,2).entries()){
      const form=admin.getByRole('form',{name:'输入纠错筛选'});await form.locator('[name=input_id]').fill(row.input_id);await form.getByRole('button',{name:'查询'}).click();
      const box=admin.locator('#qaDetail');await box.getByText(row.input_id,{exact:true}).waitFor();assert.ok((await box.innerText()).includes(row.effective));
      await admin.screenshot({path:path.join(out,'第'+(index+1)+'轮-后台.png')});
    }
    const [first,follow]=log.rounds;
    assert.ok(log.rounds.every(r=>r.status==='completed'&&r.routerInputs.length===1),'有真实回合失败，详见实测记录');
    assert.ok(first.effective.includes('充值') && first.effectiveRetrieval.state==='sent');
    assert.match(follow.effectiveRetrieval.query_text,/VIP\s*9|9\s*级/i);
    assert.match(follow.effectiveRetrieval.query_text,/充值/);assert.match(follow.effectiveRetrieval.query_text,/美元|美金/);
    for(const row of [first,follow]){
      for(const feature of ['vip','recharge'])assert.ok(row.knowledgeSources.some(s=>s.path.includes('/'+feature+'/')),'缺少当轮资料 '+feature);
      assert.match(row.answer,/200/);assert.match(row.answer,/门槛|门槛表|各等级|财富值档位/);assert.match(row.answer,/档位|价格表/);
    }
    assert.ok(log.rounds[2].correctionNotice?.includes('VIP体验券怎么领')&&!log.rounds[3].correctionNotice);
  }catch(error){log.failure=error.message;if(page){log.screen=(await page.locator('body').innerText().catch(()=>'' )).slice(-1400);await page.screenshot({path:path.join(out,'执行现场.png'),timeout:2000}).catch(()=>{});}save();throw error;}
  finally{if(browser)await browser.close();child.kill('SIGTERM');}
}
accept().catch(error=>{console.error(error.message);process.exitCode=1;});
