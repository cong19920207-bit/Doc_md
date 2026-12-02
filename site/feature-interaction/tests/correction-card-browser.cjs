// Exercise the physical H5 page and a disposable vocabulary against a dedicated MySQL fixture.
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {createInterface}=require('node:readline');
const {chromium}=require('playwright');
async function run(){
  const dir=path.resolve(__dirname,'../../kb-api');
  const supplied=process.env.CORRECTION_TEST_ORIGIN;
  const child=supplied?null:spawn(path.join(dir,'.venv/bin/python'),['tests/correction_browser_server.py','--questions'],{cwd:dir,stdio:['ignore','pipe','inherit']});
  let browser;
  try{
    const base=supplied||(await Promise.race([once(createInterface({input:child.stdout}),'line'),once(child,'exit').then(()=>{throw Error('fixture exited');})]))[0];
    assert.equal(new URL(base).hostname,'127.0.0.1');
    browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
    const ctx=await browser.newContext({baseURL:base});
    assert.equal((await ctx.request.post('/api/kb/auth/login',{data:{username:'asker',password:'synthetic-only'}})).status(),200);
    const page=await ctx.newPage();page.setDefaultTimeout(8000);
    page.on('pageerror',e=>console.error(e.message));
    const history=page.waitForResponse(r=>r.url().endsWith('/answer-history')&&r.status()===200);
    await page.goto('/feature-interaction/');await history;
    if (process.env.CORRECTION_UNLISTED_TARGETS === '1') {
      await require('./correction-unlisted-targets.cjs')(ctx, page);
      return;
    }
    if(process.env.CORRECTION_M8_OPS){
      await require('../../kb-admin/tests/correction-operations-loop.cjs')(browser,base,ctx,page);
      return;
    }
    const raw='😀ＡVIP8需要虫子多少美金，VIP9需要虫子多少美金';
    await page.locator('#qaInput').fill(raw);await page.locator('#qaSend').click();
    const card=page.locator('[data-input-id]');
    const choices=card.getByRole('group',{name:/你说的/});
    const option=label=>choices.getByRole('button',{name:label,exact:true});
    const preview=card.locator('[data-input-preview]');
    const word=(position,value)=>preview.getByRole('button',{name:'重选第 '+position+' 处「'+value+'」',exact:true});
    const evidence=process.env.CORRECTION_UI_EVIDENCE_DIR;
    async function capture(locator,name) {
      if(evidence) await locator.screenshot({path:path.join(evidence,name+'.png'),animations:'disabled'});
    }
    async function verifyOptionLayout() {
      const options=await choices.getByRole('button').evaluateAll(buttons=>buttons.map(button=>{
        const bounds=button.getBoundingClientRect(),badge=button.querySelector('.qa-card-number');
        return {x:bounds.x,top:bounds.top,bottom:bounds.bottom,width:bounds.width,number:badge.innerText,shortcut:button.getAttribute('aria-keyshortcuts')};
      }));
      assert.ok(options.length>=2);
      options.forEach((o,i)=>{
        assert.equal(o.number,String(i+1));assert.equal(o.shortcut,o.number);
        assert.equal(o.x,options[0].x);assert.equal(o.width,options[0].width);
        if(i) assert.ok(o.top>options[i-1].bottom);
      });
    }
    const originals=page.locator('#qaMessages .qa-row.user'),original=originals.last();
    await card.getByText('1/2',{exact:true}).waitFor();
    const id=await card.getAttribute('data-input-id');
    const sourceConv=await page.evaluate(()=>window.HayyoQA.getActiveId());
    const writes=[];
    const watch=r=>{if(r.method()==='POST' && /\/(decision|accept)$/.test(r.url())) writes.push(r.url());};
    page.on('request',watch);
    assert.equal(await page.locator('#qaCorrectionDock [data-input-id]').count(),1);
    assert.equal(await originals.count(),1);
    assert.equal(await page.locator('#qaComposerBox').isVisible(),false);
    assert.equal(await original.locator('.qa-body').innerText(),raw);
    const activeOffset=()=>original.locator('mark').evaluate(mark=>Array.from(mark.previousSibling.textContent).length);
    assert.equal(await activeOffset(),8);
    assert.equal(await choices.locator('[aria-current]').count(),0);
    assert.equal(await card.getByRole('button',{name:'查看下一处'}).isDisabled(),true);
    assert.equal(await card.getByRole('button',{name:/^(下一处|预览整句)$/}).count(),0);
    assert.equal(await card.getByRole('button',{name:'跳过此处'}).count(),0);
    await card.getByLabel('更多操作').click();
    assert.deepEqual(await card.locator('.qa-card-more button').allTextContents(),['取消本题']);
    await card.getByLabel('更多操作').click();
    await option('充值').press('ArrowRight');
    assert.equal(await activeOffset(),8);
    await option('充值').press('ArrowDown');
    assert.ok(await option('保留原文').evaluate(b=>b===document.activeElement));
    assert.equal(await choices.locator('[aria-current]').count(),0);
    await option('保留原文').press('ArrowUp');
    assert.ok(await option('充值').evaluate(b=>b===document.activeElement));
    await card.getByText('1/2',{exact:true}).waitFor();
    await option('充值').press('Enter');
    await card.getByText('2/2',{exact:true}).waitFor();
    await option('充值').dispatchEvent('keydown',{key:'Enter',repeat:true});
    await card.getByText('2/2',{exact:true}).waitFor();
    assert.equal(await activeOffset(),21);
    await card.getByRole('button',{name:'上一处'}).click();
    assert.equal(await option('充值').getAttribute('aria-current'),'true');
    await option('充值').press('ArrowDown');
    await option('保留原文').press('ArrowRight');
    await option('保留原文').click();
    assert.equal(await card.locator('[data-input-preview]').innerText(),raw.replace('虫子','充值'));
    assert.equal(await card.locator('[data-input-preview] .qa-card-change').innerText(),'充值');
    assert.equal(await preview.getByRole('button').count(),2);
    await word(2,'虫子').press('Enter');
    assert.equal(await activeOffset(),21);
    assert.equal(await option('保留原文').getAttribute('aria-current'),'true');
    await option('充值').click();
    assert.equal(await preview.innerText(),raw.replaceAll('虫子','充值'));
    await word(2,'充值').click();
    assert.equal(await activeOffset(),21);
    await option('保留原文').press('Space');
    assert.equal(await preview.innerText(),raw.replace('虫子','充值'));
    const waiting=await (await ctx.request.get('/api/kb/conversations/'+sourceConv+'/inputs/'+id)).json();
    assert.equal(waiting.state,'waiting');assert.ok(!waiting.exec_id && !waiting.revision);
    assert.equal(writes.length,0);
    page.off('request',watch);
    const result=page.waitForResponse(r=>r.url().endsWith('/decision'));
    await card.getByRole('button',{name:'确认整句并继续'}).click();
    const saved=await (await result).json();
    assert.equal(saved.revision.effective_text,raw.replace('虫子','充值'));
    function confirmedWords(input) {
      return input.spans.filter(s=>s.action==='suggest').map(s=>
        input.revision.decisions.find(d=>d.ordinal===s.ordinal).action);
    }
    assert.deepEqual(confirmedWords(saved),['selected','kept']);
    const note=page.locator('.qa-input-notice');
    async function checkNotice(expected) {
      await page.locator('[data-qa-regen]').first().waitFor();
      if(expected) {
        await note.filter({hasText:expected}).waitFor();
        assert.equal(await note.count(),1);
        assert.ok(!(await page.locator('.qa-row:not(.user) .qa-body').allTextContents()).join('').includes('本次按'));
      } else assert.equal(await note.count(),0);
    }
    await checkNotice(/按你的选择.*虫子.*充值.*理解/u);
    for(let i=0;i<4;i++) {
      const answered=await page.locator('[data-qa-regen]').count();
      await page.locator('#qaInput').fill('请记录第'+(i+1)+'次问候');
      await page.locator('#qaSend').click();
      await page.waitForFunction(n=>document.querySelectorAll('[data-qa-regen]').length>n,answered);
    }
    await page.locator('#qaInput').fill('VIP8需要虫子多少美金');
    await page.locator('#qaSend').click();await choices.waitFor();
    const atBottom=await card.boundingBox();
    const transcript=page.locator('#qaMessages');
    assert.ok(await transcript.evaluate(el=>el.scrollHeight-el.clientHeight>100));
    await transcript.evaluate(el=>{el.scrollTop=0;});
    assert.equal(await transcript.evaluate(el=>el.scrollTop),0);
    assert.deepEqual(await card.boundingBox(),atBottom);
    await option('保留原文').click();
    assert.equal(await transcript.evaluate(el=>el.scrollTop),0);
    await more('取消本题');await card.getByText('本题已取消').waitFor();
    async function fresh(raw) {
      const prev=await page.evaluate(()=>window.HayyoQA.getActiveId());
      await page.locator('[data-qa-new]').click();await page.waitForFunction(id=>window.HayyoQA.getActiveId()!==id,prev);
      await page.locator('#qaInput').fill(raw);await page.locator('#qaSend').click();
      await choices.waitFor();
    }
    await fresh('选词甲，VIP8需要虫子多少美金');
    assert.deepEqual(await choices.getByRole('button',{name:/合成候选/}).evaluateAll(rows=>rows.map(r=>r.getAttribute('aria-label'))),['合成候选丁','合成候选丙','合成候选乙','合成候选甲']);
    await page.setViewportSize({width:320,height:568});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await verifyOptionLayout();
    await card.locator('footer').scrollIntoViewIfNeeded();
    const smallFooter=await card.locator('footer').boundingBox();
    assert.ok(smallFooter.y>=0 && smallFooter.y+smallFooter.height<=568);
    await choices.getByRole('button').first().press('5');
    await card.getByText('2/2',{exact:true}).waitFor();
    assert.equal(await option('充值').count(),1);
    await option('保留原文').click();
    assert.equal(await card.locator('[data-input-preview]').innerText(),'选词甲，VIP8需要虫子多少美金');
    const keptSecond=word(2,'虫子');
    for (const b of [word(1,'选词甲'),keptSecond,card.getByRole('button',{name:'确认整句并继续'})]) {
      const bounds=await b.boundingBox();
      assert.ok(bounds.width>0 && bounds.height>=24 && bounds.x>=0 && bounds.x+bounds.width<=320);
      assert.ok(bounds.y>=0 && bounds.y+bounds.height<=568);
    }
    await word(1,'选词甲').click();
    await option('合成候选丙').click();
    assert.equal(await preview.innerText(),'合成候选丙，VIP8需要虫子多少美金');
    await keptSecond.click();
    await card.getByText('2/2',{exact:true}).waitFor();
    assert.equal(await original.locator('mark').innerText(),'虫子');
    await option('保留原文').click();
    await word(1,'合成候选丙').click();
    await option('保留原文').click();
    assert.equal(await preview.innerText(),'选词甲，VIP8需要虫子多少美金');
    await page.setViewportSize({width:1280,height:850});
    async function confirm() {
      const response=page.waitForResponse(r=>r.url().endsWith('/decision'));
      await card.getByRole('button',{name:'确认整句并继续'}).click();return (await response).json();
    }
    async function more(label) {
      await card.getByLabel('更多操作').click();
      await card.getByRole('button',{name:label,exact:true}).click();
    }
    const mixed=await confirm();
    assert.deepEqual(confirmedWords(mixed),['kept','kept']);
    assert.equal(mixed.revision.effective_text,mixed.raw_text);
    const twoTypos='VIP8要冲直多少钱，VIP9要充职多少钱？';
    await fresh(twoTypos);
    await option('充值').click();
    await option('保留原文').click();
    assert.equal(await preview.innerText(),'VIP8要充值多少钱，VIP9要充职多少钱？');
    const editWrites=writes.length;
    page.on('request',watch);
    await word(1,'充值').hover();
    await capture(card,'只改第一处-修改前');
    await word(1,'充值').click();
    await card.getByText('1/2',{exact:true}).waitFor();
    assert.equal(await option('充值').getAttribute('aria-current'),'true');
    await card.getByRole('button',{name:'返回预览'}).click();
    assert.equal(await preview.innerText(),'VIP8要充值多少钱，VIP9要充职多少钱？');
    await word(1,'充值').click();
    await card.getByRole('button',{name:'收起确认卡'}).click();
    await card.getByRole('button',{name:'继续处理待确认问句'}).click();
    await card.getByText('1/2',{exact:true}).waitFor();
    await option('保留原文').hover();
    await capture(card,'只改第一处-重选');
    await option('保留原文').click();
    assert.equal(await preview.innerText(),twoTypos);
    assert.equal(await word(1,'冲直').count(),1);
    assert.equal(await word(2,'充职').count(),1);
    await page.mouse.move(0,0);
    await capture(card,'只改第一处-修改后');
    assert.equal(writes.length,editWrites);
    page.off('request',watch);
    const revised=await confirm();
    assert.deepEqual(confirmedWords(revised),['kept','kept']);
    assert.equal(revised.revision.effective_text,twoTypos);
    await fresh(twoTypos);
    await card.getByText('1/2',{exact:true}).waitFor();
    await capture(card,'第一处-冲直');
    await option('充值').click();
    await card.getByText('2/2',{exact:true}).waitFor();
    await option('充值').click();
    assert.equal(await card.locator('[data-input-preview]').innerText(),'VIP8要充值多少钱，VIP9要充值多少钱？');
    await capture(card,'两处均选充值');
    const both=await confirm();
    assert.deepEqual(confirmedWords(both),['selected','selected']);
    await checkNotice(/按你的选择.*冲直.*充值.*按你的选择.*充职.*充值/u);
    await fresh(twoTypos);
    await option('保留原文').click();
    await card.getByText('2/2',{exact:true}).waitFor();
    await card.getByRole('heading',{name:'你说的「充职」是指哪个词？'}).waitFor();
    await capture(card,'第二处-充职');
    await card.getByRole('button',{name:'收起确认卡'}).click();
    await card.getByRole('button',{name:'继续处理待确认问句'}).click();
    await card.getByText('2/2',{exact:true}).waitFor();
    await card.getByRole('button',{name:'上一处'}).click();
    assert.equal(await option('保留原文').getAttribute('aria-current'),'true');
    await card.getByRole('button',{name:'查看下一处'}).click();
    assert.equal(await card.getByRole('button',{name:/^(下一处|预览整句)$/}).count(),0);
    await option('充值').press('Space');
    const unlistedPreview = 'VIP8要冲直多少钱，VIP9要充值多少钱？';
    assert.equal(await card.locator('[data-input-preview]').innerText(),unlistedPreview);
    await capture(card,'两处处理后的整句预览');
    assert.deepEqual(await card.locator('.qa-card-more button').allTextContents(),['自行修改整句','取消本题']);
    const partial = await confirm();
    assert.equal(partial.revision.effective_text,unlistedPreview);
    assert.deepEqual(confirmedWords(partial),['kept','selected']);
    await checkNotice(/按你的选择.*充职.*充值/u);
    await fresh('VIP8要充纸多少美元？');
    await card.getByRole('button',{name:'自行修改整句'}).click();
    await card.getByLabel('编辑完整问句').fill('VIP8的积分门槛是什么？');
    await card.getByRole('button',{name:'预览手改问句'}).click();
    assert.equal(await card.locator('[data-input-preview]').innerText(),'VIP8的积分门槛是什么？');
    assert.equal(await preview.getByRole('button').count(),0);
    const edited = await confirm();
    assert.equal(edited.raw_text,'VIP8要充纸多少美元？');
    assert.equal(edited.revision.effective_text,'VIP8的积分门槛是什么？');
    await checkNotice(/用户自行编辑.*积分门槛/u);
    const long='VIP体验卷怎么领，VIP等级8级需要虫子多少美金，VIP8头像里的虫子是什么？';
    await fresh(long);await option('保留原文').click();
    assert.deepEqual(await preview.getByRole('button').allTextContents(),['虫子']);
    assert.equal((await confirm()).revision.effective_text,long.replace('体验卷','体验券'));
    await checkNotice(/已自动修正.*VIP体验券/u);
    await fresh(long);await card.getByRole('button',{name:'自行修改整句'}).click();
    assert.ok(await card.getByLabel('编辑完整问句').evaluate(el=>el===document.activeElement));
    const field=card.getByLabel('编辑完整问句');
    assert.equal(await choices.isVisible(),true);
    await field.fill('请查消费规则');
    await field.dispatchEvent('keydown',{key:'Enter',isComposing:true});
    assert.equal(await field.isVisible(),true);
    await field.press('Escape');
    await page.locator('#qaInput').fill('另外一个问题草稿');
    await card.getByRole('button',{name:'继续处理待确认问句'}).click();
    assert.equal(await field.inputValue(),'请查消费规则');
    assert.equal(await page.locator('#qaInput').inputValue(),'另外一个问题草稿');
    await card.getByRole('button',{name:'预览手改问句'}).click();
    assert.equal((await confirm()).revision.effective_text,'请查消费规则');await checkNotice(/用户自行编辑.*请查消费规则/u);
    const example='VIP等级8级需要虫子多少美金？';
    await fresh(example);
    async function checkLayout(width,height,name) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.fonts.ready);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const bounds=await card.boundingBox(),composer=await page.locator('.qa-composer').boundingBox();
      const history=await page.locator('#qaMessages').boundingBox(),footer=await card.locator('footer').boundingBox();
      assert.equal(await page.locator('#qaInput').isVisible(),false);
      assert.ok(Math.abs(bounds.x-composer.x)<=1 && Math.abs(bounds.width-composer.width)<=1);
      assert.ok(bounds.x>=0 && bounds.x+bounds.width<=width+1 && history.y+history.height<=bounds.y+1);
      assert.ok(footer.y>=bounds.y && footer.y+footer.height<=bounds.y+bounds.height+1);
      assert.ok(height-(bounds.y+bounds.height)<80 && history.height>=45,JSON.stringify({width,height,bounds,history}));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      if(await choices.count()) {
        const options=await choices.getByRole('button').evaluateAll(buttons=>buttons.map(button=>{
          const style=getComputedStyle(button),bounds=button.getBoundingClientRect();
          return {height:bounds.height,border:parseFloat(style.borderTopWidth),current:button.hasAttribute('aria-current'),color:style.borderColor,bg:style.backgroundColor};
        }));
        assert.ok(options.every(o=>o.border>=1 && o.height>=40));
        if(options.some(o=>o.current)) assert.ok(options[0].color!==options[1].color && options[0].bg!==options[1].bg);
        await verifyOptionLayout();
        assert.ok(await card.locator('footer').getByRole('button',{name:/^(自行修改整句|返回预览)$/}).isVisible());
      }
      if(evidence) await page.screenshot({path:path.join(evidence,name+'.png')});
    }
    await checkLayout(1280,850,'问答-确认用词');
    await capture(card,'纠错卡-选词');
    await option('充值').press('2');
    assert.equal(await card.locator('[data-input-preview]').innerText(),example);
    await card.getByRole('button',{name:'收起确认卡'}).click();
    await page.locator('#qaInput').waitFor();
    await capture(page.locator('.qa-composer'),'纠错卡-收起');
    await card.getByRole('button',{name:'继续处理待确认问句'}).click();
    assert.equal(await card.locator('[data-input-preview]').innerText(),example);
    await word(1,'虫子').click();
    assert.equal(await option('保留原文').getAttribute('aria-current'),'true');
    await option('保留原文').press('1');
    assert.equal(await card.locator('[data-input-preview]').innerText(),example.replace('虫子','充值'));
    await word(1,'充值').click();
    assert.equal(await option('充值').getAttribute('aria-current'),'true');
    await checkLayout(390,844,'问答-手机确认用词');
    await card.getByRole('button',{name:'返回预览'}).click();
    await more('自行修改整句');
    assert.equal(await card.locator('footer').getByLabel('编辑完整问句').inputValue(),example.replace('虫子','充值'));
    await card.getByLabel('编辑完整问句').fill('VIP8需要充值多少美元？');
    if(evidence) await card.screenshot({path:path.join(evidence,'纠错卡-手机手改.png')});
    await card.getByRole('button',{name:'返回选词'}).click();
    await option('充值').click();
    assert.equal(await card.locator('[data-input-preview]').innerText(),example.replace('虫子','充值'));
    await checkLayout(1280,850,'问答-整句确认');
    await card.getByLabel('更多操作').click();
    await card.getByRole('button',{name:'自行修改整句'}).waitFor();
    await capture(card,'纠错卡-预览更多');
    await card.getByLabel('更多操作').click();
    await more('取消本题');await card.getByText('本题已取消').waitFor();
    assert.equal(await page.locator('#qaCorrectionDock').isVisible(),false);
    assert.equal(await page.locator('#qaComposerBox').isVisible(),true);
    assert.equal(await note.count(),0);
    const old=await page.evaluate(()=>window.HayyoQA.getActiveId());
    await page.locator('[data-qa-new]').click();await page.waitForFunction(id=>window.HayyoQA.getActiveId()!==id,old);
    await page.locator('#qaInput').fill('VIP体验卷怎么领');await page.locator('#qaSend').click();
    await checkNotice(/已自动修正.*VIP体验卷.*VIP体验券.*本次按「VIP体验券怎么领」理解/u);
    const reopened=page.waitForResponse(r=>r.url().endsWith('/answer-history')&&r.status()===200);
    await page.reload();await reopened;await checkNotice(/已自动修正.*VIP体验券怎么领/u);
    assert.equal(await page.locator('.qa-row.user .qa-body').innerText(),'VIP体验卷怎么领');
    if (process.env.CORRECTION_AUDIT_BROWSER) await require('../../kb-admin/tests/correction-inspection-browser.cjs')(browser,base,ctx,page,saved);
    if (process.env.CORRECTION_M4_BROWSER) {
      const suite=require('./correction-return-browser.cjs');
      if (process.env.CORRECTION_M4_BROWSER!=='return') {await suite.verifyNavigation(ctx,page);await suite.verifyDispatch(ctx,page);}
      await suite.verifyReturn(ctx,page);
    }
    console.log('STEP-012 H5',JSON.stringify({input:saved.input_id,conversation:saved.conversation_id,revision:saved.revision.input_revision_id,positions:[[8,10],[21,23]],raw,effective:saved.revision.effective_text}));
  }finally{if(browser)await browser.close();if(child)child.kill('SIGTERM');}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
