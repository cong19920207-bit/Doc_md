// Starts its own isolated API, edits real browser forms and reads independently through HTTP.
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {createInterface} = require('node:readline');
const {chromium} = require('playwright');

async function run() {
  const apiDir = path.resolve(__dirname, '../../kb-api');
  const child = spawn(path.join(apiDir,'.venv/bin/python'), ['tests/correction_browser_server.py'],
    {cwd:apiDir,stdio:['ignore','pipe','inherit']});
  let browser;
  try {
    const lines = createInterface({input:child.stdout});
    const [base] = await Promise.race([once(lines,'line'), once(child,'exit').then(()=>{throw Error('fixture exited');})]);
    assert.equal(new URL(base).hostname,'127.0.0.1');
    browser = await chromium.launch({headless:true, executablePath:process.env.HAYYO_TEST_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
    async function open(name,deepLink=false,viewport={width:1280,height:850}) {
      const context=await browser.newContext({baseURL:base,viewport});
      const login=await context.request.post('/api/kb/auth/login',{data:{username:name,password:'synthetic-only'}});
      assert.equal(login.status(),200);
      const page=await context.newPage(); page.setDefaultTimeout(7000);
      page.on('pageerror',error=>console.error(error.message));
      await page.goto(deepLink?'/kb-admin/?view=lexicon':'/kb-admin/');
      if (!deepLink) await page.locator('#adminNav').getByRole('button',{name:'纠错词库',exact:true}).click();
      await page.locator('[data-lex-summary]').waitFor();
      assert.equal(new URL(page.url()).searchParams.get('view'),'lexicon');
      assert.equal(await page.locator('[data-area="lexicon"]').getAttribute('aria-current'),'page');
      return {page,context};
    }
    const [a,b]=await Promise.all([open('editor'),open('peer',true)]);
    const {page,context}=a;
    const fill=(p,field,value)=>p.locator('details[open]').last().locator('[data-lex-field="'+field+'"]').fill(value);
    await page.getByRole('button',{name:'新增标准词'}).click();
    for (const [key,value] of Object.entries({term_id:'coupon-vip',text:'VIP体验券',domain:'券'})) await fill(page,key,value);
    const chapter='prd/design/coupon/brief/current.md#coupon.scope';
    await page.getByRole('button',{name:'保存词库草稿'}).click();
    const termSource=page.locator('[data-lex-entries] details[open] [data-lex-field="source"]');
    assert.equal(await termSource.evaluate(el=>el.required && el===document.activeElement && el.getAttribute('aria-invalid')==='true'),true);
    await page.getByText('请为「VIP体验券」填写依据章节，再保存草稿。').waitFor();
    await fill(page,'source',chapter);
    await page.getByRole('button',{name:'新增规则'}).click();
    for (const [key,value] of Object.entries({rule_id:'coupon-typo',form:'VIP体验卷',target:'coupon-vip',positives:'我如何使用VIP体验卷',negatives:'请逐字查找「VIP体验卷」'})) await fill(page,key,value);
    const ruleSource=page.locator('[data-lex-entries] details[open] [data-lex-control="source"]');
    assert.equal(await ruleSource.locator('.kb-lex-requirement').innerText(),'选填');
    await ruleSource.locator('input').focus();
    assert.ok(await ruleSource.locator('input').evaluate((el,value)=>Array.from(el.list.options).some(option=>option.value===value),chapter));
    assert.equal(await page.locator('#kbLexTargets option').first().getAttribute('value'),'coupon-vip');
    await page.locator('details[open] [data-lex-field="action"]').selectOption('auto');
    assert.equal(await ruleSource.locator('.kb-lex-requirement').innerText(),'发布前必填');
    await fill(page,'source',chapter);
    await page.locator('details[open] [data-lex-field="reviewed"]').check();
    await page.getByRole('button',{name:'保存词库草稿'}).click();
    await page.waitForFunction(()=>document.querySelector('[data-lex-summary]').textContent.includes('草稿修订 1'));
    const api='/api/kb/config/correction';
    const read=async(ctx,query='')=>(await ctx.request.get(api+query)).json();
    const revA=await read(context);
    assert.deepEqual(revA.problems,[]); assert.deepEqual(revA.vocabulary.params.near_pairs,['z/zh']);
    assert.equal(revA.vocabulary.rules[0].rule_id,'coupon-typo');
    await b.page.getByRole('button',{name:'运行设置',exact:true}).click();
    await b.page.locator('[data-lex-field="near_pairs"]').fill('s/sh');
    await b.page.getByRole('button',{name:'词条与规则'}).click();
    b.page.once('dialog',dialog=>dialog.dismiss());
    await b.page.locator('[data-area=config]').click();
    assert.equal(await b.page.locator('[data-area=lexicon]').getAttribute('aria-current'),'page');
    await b.page.getByRole('button',{name:'保存词库草稿'}).click();
    await b.page.getByText(/本地编辑已保留/).first().waitFor();
    assert.equal(await b.page.locator('[data-lex-field="near_pairs"]').inputValue(),'s/sh');
    await page.getByRole('button',{name:'运行设置',exact:true}).click();
    await page.locator('[data-lex-field="near_pairs"]').fill('');
    await page.getByRole('button',{name:'保存词库草稿'}).click();
    await page.waitForFunction(()=>document.querySelector('[data-lex-summary]').textContent.includes('草稿修订 2'));
    const revB=await read(context);
    assert.deepEqual(revB.vocabulary.terms,revA.vocabulary.terms);
    assert.deepEqual(revB.vocabulary.params.near_pairs,[]);
    assert.equal(revB.release,null);
    await page.locator('[data-lex-version]').selectOption('1');
    await page.waitForFunction(()=>document.querySelector('[data-lex-summary]').textContent.includes('只读修订 1'));
    assert.equal(await page.locator('[data-lex-field="near_pairs"]').inputValue(),'z/zh');
    const reader=await open('reader');
    await reader.page.locator('[data-lex-search]').fill('体验卷');
    assert.equal(await reader.page.locator('details[open] [data-lex-field="rule_id"]').inputValue(),'coupon-typo');
    assert.equal(await reader.page.getByRole('button',{name:'保存词库草稿'}).count(),0);
    await reader.page.locator('[data-area=config]').click();
    assert.equal(new URL(reader.page.url()).searchParams.has('view'),false);
    assert.equal(await reader.page.locator('#adminMain [data-config-tab="correction"]').count(),0);
    const save=(ctx,rev,vocabulary)=>ctx.request.put(api,{data:{expected_rev:rev,vocabulary}});
    assert.equal((await save(reader.context,2,revB.vocabulary)).status(),403);
    assert.equal((await read(reader.context)).rev,2);
    const invalid=structuredClone(revB.vocabulary);
    invalid.terms[0].enabled=false;
    invalid.rules.push({...invalid.rules[0],rule_id:'conflict'}, {...invalid.rules[0],rule_id:'near-auto',strategy:'phonetic'});
    const bad=await (await save(context,2,invalid)).json();
    assert(bad.problems.some(x=>x.includes('coupon-typo')&&x.includes('停用')));
    assert(bad.problems.some(x=>x.includes('near-auto')&&x.includes('精确')));
    assert(bad.problems.some(x=>x.includes('conflict')&&x.includes('冲突')));
    assert.equal(bad.release,null);
    const tester=await open('tester');
    await tester.page.getByRole('button',{name:'试跑与校验'}).click();
    await tester.page.locator('[data-lex-query]').fill('VIP体验卷怎么领');
    await tester.page.getByRole('button',{name:'自由试一句'}).click();
    await tester.page.locator('[data-trial-results] summary').first().waitFor();
    await tester.page.getByRole('button',{name:'运行发布必测'}).click();
    await tester.page.getByText('正常输入 · 通过',{exact:true}).waitFor();
    await tester.page.getByText('券名精确 · 未通过',{exact:true}).click();
    assert.match(await tester.page.locator('[data-trial-results] details[open]').innerText(),/expected_preview/);
    const template=await (await context.request.get(api+'/first-draft')).json();
    template.rules.find(r=>r.action==='auto').reviewed=true;
    const qualified=await (await save(context,3,template)).json();
    await tester.context.request.post(api+'/trials',{data:{rev:qualified.rev,mode:'suite'}});
    const publisher=await open('publisher');
    await publisher.page.getByRole('button',{name:'版本记录',exact:true}).click();
    await publisher.page.getByRole('button',{name:'审阅词库发布'}).click();
    await publisher.page.getByLabel('发布说明').fill('本机隔离验收');
    await publisher.page.route('**/api/kb/config/correction/publish',async route=>{
      const committed=await route.fetch();
      assert.equal((await committed.json()).status,'success');
      await route.abort('failed');
    });
    await publisher.page.getByRole('button',{name:'确认发布词库'}).click();
    await publisher.page.getByText(/结果待核对/).waitFor();
    await publisher.page.getByRole('button',{name:'核对操作结果'}).click();
    await publisher.page.waitForFunction(()=>!document.querySelector('[data-lex-summary]').textContent.includes('尚未发布'));
    assert.equal((await read(publisher.context)).release.rev,qualified.rev);
    const initialRelease=(await read(context)).release.release_id;
    template.params.objects.push('会员');
    const another=await (await save(context,qualified.rev,template)).json();
    await tester.context.request.post(api+'/trials',{data:{rev:another.rev,mode:'suite'}});
    const switched=await (await publisher.context.request.post(api+'/publish',{data:{
      op_id:'browser-secondary',reason:'二次隔离发布',rev:another.rev,expected_release:initialRelease}})).json();
    assert.equal(switched.status,'success');
    await publisher.page.reload();
    await publisher.page.locator('[data-lex-summary]').waitFor();
    assert.equal(await publisher.page.locator('[data-area=lexicon]').getAttribute('aria-current'),'page');
    await publisher.page.getByRole('button',{name:'版本记录',exact:true}).click();
    await publisher.page.getByRole('button',{name:'查看已发布词库'}).click();
    await publisher.page.getByRole('button',{name:'比较并回退'}).click();
    await publisher.page.getByRole('button',{name:'取消回退'}).click();
    assert.equal((await read(context)).release.release_id,switched.result.after);
    await publisher.page.getByRole('button',{name:'比较并回退'}).click();
    await publisher.page.getByLabel('回退原因').fill('比较完成');
    await publisher.page.getByRole('button',{name:'确认回退并替换词库草稿'}).click();
    await publisher.page.waitForFunction(rev=>document.querySelector('[data-lex-summary]').textContent.includes('草稿修订 '+rev),another.rev+1);
    assert.equal((await read(context)).release.rev,qualified.rev);
    const hoursLabel='确认卡默认时长（小时）';
    const hours=page.getByLabel(hoursLabel+'拟变更值');
    await page.locator('[data-lex-version]').selectOption('');
    await page.waitForFunction(()=>!document.querySelector('[data-lex-summary]').textContent.includes('只读修订'));
    await hours.fill('4');
    await hours.locator('..').getByRole('button',{name:'保存设置草稿'}).click();
    await hours.locator('..').getByText(/拟变更值 4/).waitFor();
    await publisher.page.reload();await publisher.page.getByRole('button',{name:'运行设置',exact:true}).click();
    const pubHours=publisher.page.getByLabel(hoursLabel+'拟变更值');
    publisher.page.once('dialog',dialog=>dialog.accept());
    await pubHours.locator('..').getByRole('button',{name:'使该项生效'}).click();
    await pubHours.locator('..').getByText(/生效值 4/).waitFor();
    const evidence=process.env.CORRECTION_UI_EVIDENCE_DIR;
    for (const [width,height,name] of [[1280,850,'后台-纠错词库'],[768,900],[390,844,'后台-手机词库'],[320,568]]) {
      const fullPage=(await open('fixture-super',true,{width,height})).page;
      await fullPage.getByRole('heading',{name:'纠错词库',exact:true}).waitFor();
      await fullPage.locator('[data-lex-entries] details summary').first().waitFor();
      await fullPage.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
      const entry=await fullPage.locator('[data-lex-entries] details').first().boundingBox();
      assert.ok(entry.x>=0 && entry.x+entry.width<=width+1 && entry.y<height);
      assert.equal(await fullPage.locator('header.kb-top').count(),1);
      assert.equal(await fullPage.evaluate(()=>!!document.elementFromPoint(innerWidth-24,innerHeight-45)?.closest('.kb-top')),false);
      if(evidence && name) await fullPage.screenshot({path:path.join(evidence,name+'.png'),animations:'disabled'});
      const withinWidth=()=>fullPage.evaluate(()=>{const main=document.querySelector('#adminMain');return main.scrollWidth<=main.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth+1;});
      assert.ok(await withinWidth(), '词库列表超出 '+width+'px');
      const [revisionButton,saveButton,searchBox,filterBox]=await Promise.all([
        fullPage.getByLabel('查看修订'),fullPage.getByRole('button',{name:'保存词库草稿'}),fullPage.locator('.kb-lex-search'),fullPage.getByLabel('筛选内容类型')
      ].map(el=>el.boundingBox()));
      for (const [left,right] of [[revisionButton,saveButton],[searchBox,filterBox]]) {
        assert.ok(Math.abs(left.y-right.y)<1 && Math.abs(left.height-right.height)<1,'同一行的控件高度或上下边缘不一致');
      }
      const groups=fullPage.locator('.kb-lex-group');
      if (width>640) {
        for (const group of await groups.all()) {
          const columnEdges=await group.locator('.kb-lex-columns > span').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().left));
          assert.equal(columnEdges.length,4);
          const rows=await group.locator('details > summary').evaluateAll(summaries=>summaries.map(el=>Array.from(el.children,cell=>cell.getBoundingClientRect().left)));
          assert.ok(rows.every(row=>row.length===4 && row.every((left,i)=>Math.abs(left-columnEdges[i])<1)),'表头和行的列起点不一致');
        }
      }
      const first=groups.first().locator('details').first();
      await first.locator('summary').click();
      const field=key=>first.locator('[data-lex-field="'+key+'"]');
      const [word,id,source,toggle]=await Promise.all(['text','term_id','source','enabled'].map(key=>field(key).boundingBox()));
      assert.ok(toggle.width>=14 && toggle.width<=20 && toggle.height===toggle.width);
      assert.ok(Math.abs(source.x-word.x)<1);
      if(width>640) {
        assert.ok(Math.abs(word.y-id.y)<1 && Math.abs(word.width-id.width)<1);
        assert.ok(Math.abs(source.x+source.width-id.x-id.width)<1);
      } else {
        assert.ok(id.y>word.y && Math.abs(id.x-word.x)<1 && Math.abs(source.width-word.width)<1);
      }
      assert.ok(await withinWidth(),'展开词条后超出 '+width+'px');
      if(evidence && name) {
        await first.locator('[data-lex-control="source"]').scrollIntoViewIfNeeded();
        await fullPage.screenshot({path:path.join(evidence,name+'-编辑.png'),animations:'disabled'});
      }
      await fullPage.getByLabel('筛选内容类型').selectOption('rules');
      assert.equal(await fullPage.locator('.kb-lex-group > header h3').count(),1);
      assert.match(await fullPage.locator('.kb-lex-group > header h3').innerText(),/表达规则/);
      await fullPage.getByLabel('搜索词条或规则').fill('无此合成词形');
      await fullPage.getByText('没有匹配的词条或规则').waitFor();
      await fullPage.getByRole('button',{name:'运行设置',exact:true}).click();
      await fullPage.getByLabel(hoursLabel+'拟变更值').waitFor();
      assert.ok(await withinWidth(),'运行设置超出 '+width+'px');
      const hoursRow=fullPage.locator('.kb-lex-setting').filter({has:fullPage.getByLabel(hoursLabel+'拟变更值')});
      const [number,storeButton]=await Promise.all([hoursRow.locator('input'),hoursRow.getByRole('button',{name:'保存设置草稿'})].map(el=>el.boundingBox()));
      assert.ok(Math.abs(number.y-storeButton.y)<1 && Math.abs(number.height-storeButton.height)<1,'设置的数值框与操作按钮未对齐');
      await fullPage.getByRole('button',{name:'版本记录',exact:true}).click();
      await fullPage.getByRole('button',{name:'查看已发布词库'}).click();
      await fullPage.locator('.kb-lex-release time').first().waitFor();
      assert.ok(await withinWidth(),'版本记录超出 '+width+'px');
      await fullPage.context().close();
    }
    const sourceEditor=(await open('editor',true)).page;
    const beforeRule=await read(context);
    await sourceEditor.getByRole('button',{name:'新增规则'}).click();
    for (const [key,value] of Object.entries({form:'冲欵',target:'recharge',rule_id:'fixture-source-optional'})) await fill(sourceEditor,key,value);
    await sourceEditor.getByRole('button',{name:'保存词库草稿'}).click();
    await sourceEditor.waitForFunction(n=>document.querySelector('[data-lex-summary]').textContent.includes('草稿修订 '+n),beforeRule.rev+1);
    const optional=await read(context);
    const sample=optional.vocabulary.rules.find(r=>r.rule_id==='fixture-source-optional');
    assert.equal(sample.source,'');assert.deepEqual(optional.problems,[]);
    const suite=async rev=>(await tester.context.request.post(api+'/trials',{data:{rev,mode:'suite'}})).json();
    const publish=async (rev,expected,id)=>(await publisher.context.request.post(api+'/publish',{data:{
      rev,expected_release:expected,op_id:id,reason:'隔离词库的依据章节校验'}})).json();
    assert.equal((await suite(optional.rev)).passed,true);
    const allowed=await publish(optional.rev,optional.release.release_id,'optional-chapter');
    assert.equal(allowed.status,'success');
    Object.assign(sample,{action:'auto',reviewed:true,positives:['冲欵'],negatives:['请逐字查找「冲欵」']});
    const required=await (await save(context,optional.rev,optional.vocabulary)).json();
    assert.ok(required.problems.some(message=>message.includes(sample.rule_id)&&message.includes('来源小节')));
    assert.equal((await suite(required.rev)).passed,false);
    const denied=await publish(required.rev,allowed.result.after,'missing-auto-chapter');
    assert.equal(denied.status,'failed');
    assert.equal((await read(context)).release.release_id,allowed.result.after);
    console.log('词库排版 PASS · 320/390/768/1280px · 列和输入框对齐 · 仅建议规则免章节发布，缺章节的自动规则被阻止');
    console.log('STEP-007/008 PASS · rollback cancel/confirm and independent setting 8→4 h');
    console.log('STEP-006 PASS · browser reviewed exact revision, lost response, queried original operation');
    console.log('STEP-005 PASS · isolated trial UI, fixed suite shows unmet coupon case');
    console.log('STEP-002 PASS · editor/peer/reader · rev 1→2 · conflict retained s/sh · direct write 403 · active release none ·',bad.problems);
  } finally {
    if(browser) await browser.close();
    child.kill('SIGTERM');
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
