const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

module.exports=async function operationsLoop(browser,base,user,h5){
  const out=process.env.CORRECTION_EVIDENCE_DIR;
  const results={environment:'本地 Chrome、真实 MySQL 和词库，历史误报使用隔离词库。问答包关键用例单独调用真实 Router。'};
  const save=()=>fs.writeFileSync(path.join(out,'运营闭环实测.json'),JSON.stringify(results,null,2));
  async function role(name){
    const ctx=await browser.newContext({baseURL:base});
    await json(ctx.request.post('/api/kb/auth/login',{data:{username:name,password:'synthetic-only'}}));
    return ctx;
  }
  async function json(promise){
    const r=await promise;const body=await r.json();assert.ok(r.ok(),r.url()+' '+JSON.stringify(body));return body;
  }
  const inspect=await role('inspector'),admin=await role('fixture-super');
  const page=await inspect.newPage();page.setDefaultTimeout(11000);
  const get=(uri)=>json(inspect.request.get(uri)),post=(uri,data)=>json(inspect.request.post(uri,{data}));
  const lex='/api/kb/config/correction',src='/api/kb/admin/input-corrections/source/3',qa='/api/kb/config';
  async function facts(card){
    return get('/api/kb/admin/input-corrections/lookup?'+new URLSearchParams({conversation_id:card.conversation_id,target_type:'input',target_id:card.input_id}));
  }
  async function fresh(text,waiting){
    const response=h5.waitForResponse(r=>r.url().endsWith('/api/kb/conversations')&&r.request().method()==='POST');
    await h5.locator('[data-qa-new]').click();const conv=await (await response).json();
    await h5.waitForFunction(id=>window.HayyoQA.getActiveId()===id,conv.id);
    await h5.locator('#qaInput').fill(text);
    const [received]=await Promise.all([h5.waitForResponse(r=>r.url().endsWith('/api/kb/inputs')),h5.locator('#qaSend').click()]);
    const card=await received.json();assert.equal(card.conversation_id,conv.id);
    const choices=h5.locator('#qaCorrectionDock').getByRole('group',{name:/你说的/});
    if(waiting){assert.equal(card.state,'waiting');await choices.waitFor();}
    else{await h5.locator('[data-qa-regen]').first().waitFor();assert.equal(await choices.count(),0);}
    return card;
  }
  async function setting(name,value,action){
    const old=(await get(lex+'/settings'))[name];
    const draft=await post(lex+'/settings/save',{name,value,expected_rev:old.rev,op_id:'m8-save-'+action});
    const applied=await post(lex+'/settings/apply',{name,expected_rev:draft.result.rev,op_id:'m8-apply-'+action});
    assert.equal(applied.status,'success');return applied;
  }
  async function filter(id){
    const form=page.getByRole('form',{name:'输入纠错筛选'});
    await form.locator('[name=exec_id]').fill('');await form.locator('[name=input_id]').fill(id);await form.getByRole('button',{name:'查询'}).click();
    await page.locator('#qaDetail').getByText(id,{exact:true}).waitFor();
  }
  try{
    await page.goto('/kb-admin/');await page.locator('[data-area=qa]').click();await page.locator('[data-seg=inputs]').click();
    const repaired='qi-1a21c49fbe8-65316739';
    const repairedList=await get('/api/kb/admin/input-corrections?exec_id='+repaired);
    assert.ok(repairedList.items[0]);const example=repairedList.items[0];await filter(example.input_id);
    await page.locator('[data-input-exec="'+repaired+'"]').click();
    await page.locator('#qaDetail').getByText('修复 1 次 · fail → pass').waitFor();
    const repairRow=await get('/api/kb/rounds/'+repaired);
    const binding=repairRow.input_execution,proof=binding.facts;
    assert.equal(proof.delivery.adopted,true);assert.equal(proof.delivery.version_no,1);
    await page.locator('#qaDetail').getByRole('button',{name:'打开完整执行明细'}).click();
    await page.locator('#qaDetail').getByRole('button',{name:'查看本次执行的输入纠错'}).waitFor();
    assert.ok((await page.locator('#qaDetail').innerText()).includes(binding.input_revision_id));
    await page.screenshot({path:path.join(out,'受控样例-完整执行明细.png')});
    await page.locator('#qaDetail').getByRole('button',{name:'查看本次执行的输入纠错'}).click();
    await page.locator('#qaDetail').getByText('修复 1 次 · fail → pass').waitFor();
    results.controlledRepair={input:example.input_id,revision:binding.input_revision_id,execution:repaired,
      query:proof.retrieval.query_text,checks:proof.evidence_check.rounds.map(r=>r.check_status),repairCount:proof.evidence_check.repair_count,delivery:proof.delivery};
    const {h,testConv,testCard}=await require('./correction-sample-fixture.cjs')(inspect,user,page.locator('#qaDetail'),filter);
    const before=await facts(testCard);results.original={input:testCard.input_id,conversation:testConv.id,release:before.detection,disposition:before.revisions[0].decisions};
    await page.screenshot({path:path.join(out,'运营-误报来源.png')});
    await page.getByRole('button',{name:'纠错词库'}).click();
    await page.getByRole('button',{name:'试跑与校验'}).click();
    const trialResponse=page.waitForResponse(r=>r.url().endsWith('/correction/trials'));
    await page.getByRole('button',{name:'运行发布必测'}).click();const trial=await (await trialResponse).json();
    assert.equal(trial.rev,3);assert.ok(trial.passed,JSON.stringify(trial.tests.filter(x=>!x.passed).map(x=>x.name)));
    results.trial={id:trial.run_id,rev:trial.rev,passed:trial.tests.filter(t=>t.passed).map(t=>t.name)};
    await page.getByRole('button',{name:'版本记录',exact:true}).click();
    await page.getByRole('button',{name:'审阅词库发布'}).click();await page.getByLabel('发布说明').fill('字面义排除：独立正反例通过');
    const published=page.waitForResponse(r=>r.url().endsWith('/correction/publish'));
    await page.getByRole('button',{name:'确认发布词库'}).click();
    const pub=await (await published).json();assert.equal(pub.status,'success');results.publish=pub;save();
    const same=await fresh('虫子皮肤多少钱',false);const after=await facts(same);
    assert.equal(after.detection.release_id,pub.result.after);assert.equal(after.detection.outcome,'no_suggestion');
    assert.ok(after.spans.some(s=>s.matches.some(m=>m.rule_id==='skin-literal')));assert.equal(after.revisions[0].effective_text,same.raw_text);
    const originalNow=await facts(testCard);assert.deepEqual(originalNow.revisions,before.revisions);assert.deepEqual(originalNow.spans,before.spans);
    results.newQuestion={id:same.input_id,release:after.detection,rule:'skin-literal',effective:after.revisions[0].effective_text};
    const ambiguous='VIP等级8级需要虫子多少美金';
    const oldCard=await fresh(ambiguous,true);
    results.settings=[await setting('wait_hours',4,'hours'),await setting('enabled',false,'off')];
    const off=await fresh(ambiguous,false);assert.equal((await facts(off)).detection.mode,'disabled');
    results.settings.push(await setting('enabled',true,'on'));
    const newCard=await fresh(ambiguous,true);
    const cells=[oldCard,newCard];
    function capture(c){return {input:c.input_id,conversation:c.conversation_id,wait_started_at:c.wait_started_at,expires_at:c.expires_at,spans:c.spans};}
    results.cards=cells.map(capture);
    for(const [i,c] of cells.entries())assert.equal(Date.parse(c.expires_at)-Date.parse(c.wait_started_at),[8,4][i]*3600000);
    await h5.screenshot({path:path.join(out,'运营-四小时确认卡.png')});save();
    const cfg=await get(qa);
    await post('/api/kb/admin/test-cases',{id:'m8-ack',title:'合成确认问法',input:'谢谢，我明白了。',critical:true,slot:'router',mode:'slot',assertions:{schema_ok:true,route:'ack'}});
    const target=cfg.writable.history_turns===3?4:3;
    const changed=await json(inspect.request.put(qa,{data:{rev:cfg.draft_rev,writable:{history_turns:target}}}));
    const plan=await get(qa+'/test-plan?rev='+changed.draft_rev);assert.deepEqual(plan.cases.map(c=>c.id),['m8-ack']);
    const test=await post('/api/kb/admin/test-runs',{purpose:'config_suite',rev:changed.draft_rev,case_id:'m8-ack',plan_id:plan.plan_id});
    let replay;
    for(let i=0;i<90;i++){
      replay=await get('/api/kb/admin/test-runs/'+test.id);if(!['queued','running'].includes(replay.status))break;
      await new Promise(r=>setTimeout(r,500));
    }
    assert.ok(replay.passed,JSON.stringify({status:replay.status,error:replay.error,checks:replay.checks,result:replay.result,attempts:replay.execution_facts?.llm_requests?.terminal}));
    const pkg=await post(qa+'/publish',{rev:changed.draft_rev,op_id:'m8-qa-package',reason:'隔离问答参数验收'});
    assert.notEqual(pkg.package_id,cfg.package_id);
    const pending=await json(inspect.request.put(qa,{data:{rev:pkg.draft_rev,writable:{temperature:0.29}}}));
    results.qaPackage={before:cfg.package_id,current:pkg.package_id,parameter:'history_turns',value:target,test:test.id,draftRev:pending.draft_rev,unpublishedTemperature:pending.draft.temperature};save();
    const opt=await post(lex+'/rollback',{target:h.healthy.release_id,expected_release:pub.result.after,expected_rev:3,replace_draft:true,op_id:'m8-only-vocabulary',reason:'仅回退词库到健康首发'});
    assert.equal(opt.status,'success');assert.equal(opt.result.rev,1);results.rollback=opt;
    const cfgAfter=await get(qa);assert.equal(cfgAfter.package_id,pkg.package_id);assert.deepEqual(cfgAfter.draft,pending.draft);assert.equal(cfgAfter.writable.history_turns,target);
    for(const c of cells){
      const now=await json(user.request.get('/api/kb/conversations/'+c.conversation_id+'/inputs/'+c.input_id));assert.deepEqual(capture(now),capture(c));
      assert.equal((await facts(c)).detection.release_id,pub.result.after);
    }
    const switched=await fresh(ambiguous,true);results.postRollback={input:switched.input_id,...(await facts(switched)).detection};
    assert.equal(results.postRollback.release_id,opt.result.after);
    const settings=await get(lex+'/settings');assert.equal(settings.enabled.value,true);assert.equal(settings.wait_hours.value,4);
    results.audit={};for(const op of [pub,opt,...results.settings]){
      const audit=await get('/api/kb/admin/audits?op_id='+encodeURIComponent(op.op_id));
      const row=audit.items.find(i=>i.op_id===op.op_id);assert.ok(row,JSON.stringify(audit).slice(0,450));
      assert.ok(row.actor_id);results.audit[op.op_id]={actor:row.actor_id,action:row.action,result:row.result,at:row.created_at};
    }
    const issue=await json(admin.request.post('/api/kb/admin/issues',{data:{source_type:'conv',source_id:testConv.id,title:'隔离误报复核',symptom:testCard.raw_text}}));
    assert.equal(issue.symptom,testCard.raw_text);await json(user.request.post('/api/kb/conversations/'+testConv.id+'/clear'));
    assert.equal((await get(src)).input_id,testCard.input_id);
    const purge=await json(admin.request.post('/api/kb/admin/conversations/'+testConv.id+'/purge',{data:{confirm:testConv.id}}));
    assert.equal(purge.status,'done',JSON.stringify(purge));
    assert.equal((await inspect.request.get(src)).status(),404);
    assert.equal((await admin.request.get('/api/kb/admin/conversations/'+testConv.id+'/inputs/'+testCard.input_id)).status(),404);
    const issueAfter=await json(admin.request.get('/api/kb/admin/issues/'+issue.id));assert.ok(issueAfter.source_deleted);assert.ok(!JSON.stringify(issueAfter).includes(testCard.raw_text));
    const rev3=await get(lex+'?rev=3');assert.ok(rev3.vocabulary.rules.some(rule=>rule.rule_id==='skin-literal'));assert.ok(!JSON.stringify(rev3).includes(testCard.raw_text));
    results.deletion={clearSource:200,deletedSource:404,deletedInput:404,issue:issue.id,sourceDeleted:issueAfter.source_deleted,purge:purge.id,status:purge.status};
    save();console.log('M8 operating loop verified',pub.op_id,opt.op_id,purge.id);
  }catch(error){results.failure=error.message;save();throw error;}
  finally{await inspect.close();await admin.close();}
};
