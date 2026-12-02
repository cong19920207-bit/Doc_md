// Only the correction provider output and the applicable dictionary entries are constructed.
const assert=require('node:assert/strict');
const path=require('node:path');
module.exports=async function({page,ctx,report,save,out,modelRow:M,keep,coin,fresh,facts,finish,shown,preview,buttons}) {
  const dual='签道领取的坐驾在哪里装备？', amount='充值10美元后，签道奖励在哪里领？';
  const options=[M('签道','签到'),M('坐驾','座驾')], quote='他说“充了100B”，我自己充了20B';
  const overlap='新手领卷包入口在哪？', multiple='签道后选择词形', four=['甲','乙','丙','丁',keep];
  const many=[M('签道','签到'),M('词形','甲','乙')], rules=[['词形','丙'],['词形','丁']];
  const cases=[
    {id:'AC1',raw:dual,model:options,choices:['签到',keep],text:'签到领取的坐驾在哪里装备？'},
    {id:'AC2',raw:'充值10美元能拿多少B？',choices:[coin],meaning:'充值10美元能拿多少金币？'},
    ...['重置','充值',keep].map((v,i)=>({id:'AC3-'+i,raw:'冲置',model:[M('冲置','重置')],rules:[['冲置','充值']],
      labels:['重置','充值',keep],choices:[v],text:v===keep?'冲置':v,previewOnly:true})),
    {id:'AC3-同意',raw:'冲置',model:[M('冲置','充值')],rules:[['冲置','充值']],labels:['充值',keep],choices:['充值'],text:'充值',previewOnly:true},
    {id:'AC4-金币',raw:quote,model:[M('100B','按金币理解')],choices:[coin],meaning:'他说“充了100B”，我自己充了20金币'},
    {id:'AC4-重选',raw:quote,choices:[coin],reselect:keep},
    {id:'AC5-混合',raw:'VIP体验卷怎么领，领取的坐驾怎么装备？',model:[M('坐驾','座驾')],choices:['座驾'],text:'VIP体验券怎么领，领取的座驾怎么装备？'},
    {id:'AC5-自动',raw:'VIP体验卷怎么领',text:'VIP体验券怎么领'},
    {id:'AC5-原文',raw:'如何打开背包？'},
    {id:'AC6-预览',raw:dual,model:options,choices:['签到',keep],text:'签到领取的坐驾在哪里装备？',previewOnly:true},
    {id:'AC6-取消',raw:dual,model:options,choices:['签到',keep],text:'签到领取的坐驾在哪里装备？',cancel:true},
    {id:'AC1-保护',raw:amount,model:[M('10','100'),M('签道','签到')],choices:['签到'],text:'充值10美元后，签到奖励在哪里领？'},
    {id:'AC6-主动手改',raw:amount,model:[M('10','100'),M('签道','签到')],choices:['签到'],manual:'充值100美元后，签到奖励在哪里领？',text:'充值100美元后，签到奖励在哪里领？'},
    ...[false,true].flatMap((duplicate)=>[4,5].flatMap((index)=>['click','key'].map(method=>({
      id:'AC7-'+[duplicate,index,method].join('-'),raw:multiple,model:many,rules:duplicate?[...rules,['词形','乙']]:rules,
      labels:four,choices:['签到',index===4?'丁':keep],key:method==='key'?String(index):null,
      text:'签到后选择'+(index===4?'丁':'词形'),narrow:duplicate,previewOnly:true})))),
    ...['礼券包','领奖励',keep].map((v,i)=>({id:'AC8-'+i,raw:overlap,model:[M('领卷','礼券')],rules:[['卷包','奖励']],
      choices:[v],labels:['礼券包','领奖励',keep],marks:['礼券','奖励'],text:overlap.replace('领卷包',v===keep?'领卷包':v),previewOnly:true})),
    {id:'AC9-待选',raw:'充值10美元能拿多少B？',broken:true,choices:[coin],meaning:'充值10美元能拿多少金币？'},
    {id:'AC9-自动',raw:'VIP体验卷怎么领',broken:true,text:'VIP体验券怎么领'},
    {id:'AC9-原文',raw:'如何打开背包？',broken:true},
    {id:'AC9-正常',raw:'如何打开背包？'},
  ];
  const act=name=>page.locator('.qa-card-options').getByRole('button',{name,exact:true});
  const zero=f=>{
    assert.equal(f.rounds,0);assert.deepEqual(f.executions,[]);assert.deepEqual(f.messages,[]);assert.deepEqual(f.revisions,[]);
    assert.ok(!f.calls.some(c=>c.stage==='router'||c.stage==='retrieval'));
  };
  for(const c of cases) {
    const row={id:c.id,raw:c.raw}; report.rows.push(row);
    try{
      await page.setViewportSize(c.narrow?{width:320,height:480}:{width:1240,height:900});
      const res=await ctx.request.post('/api/kb/acceptance/v2-condition',{data:{content:c.broken?'invalid JSON':JSON.stringify((c.model||[]).flat()),rules:c.rules||[]}});
      assert.equal(res.status(),200,await res.text()); row.release=await res.json();
      await fresh(page,row);
      const spans=row.card.spans.filter(s=>s.action==='suggest');
      assert.equal(spans.length,(c.choices||[]).length);
      if(spans.length){row.waiting=await facts(ctx,row);zero(row.waiting);}
      row.stages=[];
      for(const [i,want] of (c.choices||[]).entries()){
        const s=spans[i];
        await page.locator('.qa-card-options').waitFor();
        const mark=page.locator('.qa-original-focus');
        const actual=await mark.evaluate(el=>[el.textContent,Array.from(el.previousSibling?.textContent||'').length]);
        assert.deepEqual(actual,[s.original,s.start_cp]);
        const visible=await shown(page);
        if(c.labels && i===spans.length-1) assert.deepEqual(visible,c.labels);
        if(c.marks) assert.deepEqual(await page.locator('.qa-card-options strong').allTextContents(),c.marks);
        const stage={position:s.start_cp,visible,want};row.stages.push(stage);
        if(c.id.startsWith('AC7') && i===1) {
          stage.layout=await page.locator('.qa-input-card').evaluate(card=>{
            const sizes=el=>({height:el.clientHeight,scrollHeight:el.scrollHeight,overflow:getComputedStyle(el).overflowY});
            return {card:sizes(card),content:sizes(card.querySelector('.qa-card-content')),outer:sizes(card.closest('.qa-main')),
              options:[...card.querySelectorAll('.qa-card-option')].map(el=>({y:el.offsetTop,h:el.offsetHeight}))};
          });
          for(const size of [stage.layout.card,stage.layout.content]) assert.ok(size.scrollHeight<=size.height+2,JSON.stringify(stage.layout));
          assert.ok(stage.layout.options.every((o,j,a)=>!j||o.y>=a[j-1].y+a[j-1].h));
          if(c.id==='AC7-true-4-click') await page.locator('.qa-input-card').screenshot({path:path.join(out,'AC7-窄屏词卡.png')});
        }
        if(c.broken) assert.equal(await page.locator('.qa-input-card .qa-input-notice').innerText(),'本次只做了词库检查');
        if(c.key && i===spans.length-1) await buttons(page).first().press(c.key);
        else await act(want).click();
      }
      if(spans.length){
        row.initialPreview=await preview(page).innerText();
        if(c.reselect){await preview(page).getByRole('button').last().click();await act(c.reselect).click();}
        if(c.manual){
          await page.locator('.qa-card-more summary').click();
          await page.getByRole('button',{name:'自行修改整句',exact:true}).click();
          await page.getByRole('textbox',{name:'编辑完整问句'}).fill(c.manual);
          await page.getByRole('button',{name:/预览手改问句/}).click();
        }
        row.preview=await preview(page).innerText();assert.equal(row.preview,c.text||c.raw);
        row.beforeConfirm=await facts(ctx,row);zero(row.beforeConfirm);
        if(c.cancel){
          await page.locator('.qa-card-more summary').click();
          const done=page.waitForResponse(r=>r.url().endsWith('/decision'));
          await page.getByRole('button',{name:'取消本题',exact:true}).click();await done;
        }else if(!c.previewOnly)await page.getByRole('button',{name:/确认整句并继续/}).click();
      }
      if(c.cancel || c.previewOnly){
        row.facts=await facts(ctx,row);zero(row.facts);assert.equal(row.facts.state,c.cancel?'cancelled':'waiting');
      }else{
        await finish(ctx,page,row);
        assert.equal(row.userEcho,row.raw);assert.equal(row.facts.revisions.length,1);
        assert.equal(row.facts.revisions[0].effective_text,c.text||c.raw);
        assert.equal(row.facts.executions.length,1);
        assert.deepEqual(row.facts.calls.filter(x=>x.stage==='router').map(x=>x.query),[c.meaning||c.text||c.raw]);
        const retrieved=row.facts.calls.filter(x=>x.stage==='retrieval');
        if(c.meaning || c.id==='AC4-重选') for(const r of retrieved) assert.ok(r.query_text.includes(c.meaning||c.raw),r.query_text);
        if(c.id.startsWith('AC9')){
          const notices=page.locator('#qaMessages .qa-input-notice').filter({hasText:'本次只做了词库检查'});
          if(c.broken){await notices.last().waitFor();row.visibleNotice=await notices.last().innerText();}
          else assert.equal(await notices.count(),0);
        }
      }
      const stages=row.facts.calls.filter(x=>['correction','lexicon'].includes(x.stage));
      assert.deepEqual(stages.map(x=>x.stage),['correction','lexicon']);
      assert.deepEqual(stages[0].messages,[{role:'system',content:report.environment.prompt},{role:'user',content:c.raw}]);
      assert.equal(stages[1].raw,c.raw);
      if(c.id==='AC1'||c.raw===amount)assert.deepEqual(stages[1].hits,[]);
      assert.equal(row.facts.detection.model,c.broken?'unavailable':'completed');
      row.passed=true;
    }catch(e){row.error=e.stack;if(row.card)row.facts=await facts(ctx,row).catch(()=>null);}
    save();console.log(c.id,row.passed?'PASS':row.error.split('\n').slice(0,3).join(' '));
  }
  assert.ok(report.rows.every(r=>r.passed),'有未通过的交互断言');
};
