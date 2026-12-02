// First submissions only. The intended correction is specified by the tester before sending.
const assert = require('node:assert/strict');
const cases = [
  {raw:'我今天签道了，为什么没领到奖励？', pairs:[['签道','签到']]},
  {raw:'商城买的头象框在哪里佩戴？', pairs:[['头象框','头像框']]},
  {raw:'为什么我买的坐驾进房时没有显示？', pairs:[['坐驾','座驾']]},
  {raw:'我领到的亮号要在哪里启用？', pairs:[['亮号','靓号']]},
  {raw:'房主怎么锁住第二个麦为？', pairs:[['麦为','麦位']]},
  {raw:'积分提线申请一直没到账怎么办？', pairs:[['提线','提现']]},
  {raw:'怎么把好友从黑明单里移出来？', pairs:[['黑明单','黑名单']]},
  {raw:'抽奖拿到的碎片在哪里兑焕礼物？', pairs:[['兑焕','兑换']]},
  {raw:'每日任务进度几点冲置？', pairs:[['冲置','重置']]},
  {raw:'签道领取的坐驾在哪里装备？', pairs:[['签道','签到'],['坐驾','座驾']]},
  {raw:'签道奖励怎么领，VIP8要冲直多少钱？', pairs:[['签道','签到']], suggested:'冲直'},
  {raw:'VIP每日任务要冲置多少钱才能从头开始？', pairs:[['冲置','重置']], suggested:'冲置'},
  {raw:'VIP体验卷怎么领，领取的坐驾怎么装备？', pairs:[['坐驾','座驾']], auto:'VIP体验券怎么领，领取的坐驾怎么装备？'},
];

async function checkFirstSubmissions(ctx, page) {
  // The read-only fixture account is separate from the person sending questions.
  const reader = await ctx.browser().newContext({baseURL:new URL(page.url()).origin});
  let snapshot;
  try {
    const login = await reader.request.post('/api/kb/auth/login', {data:{username:'reader', password:'synthetic-only'}});
    assert.equal(login.status(), 200);
    const config = await reader.request.get('/api/kb/config/correction');
    assert.equal(config.status(), 200);
    const {release} = await config.json();
    const version = await reader.request.get('/api/kb/config/correction?rev=' + release.rev);
    assert.equal(version.status(), 200);
    snapshot = await version.json();
    assert.equal(snapshot.rev, release.rev);
    assert.equal(snapshot.release.release_id, release.release_id);
  } finally {
    await reader.close();
  }
  const {terms, rules} = snapshot.vocabulary;
  const registered = new Set([...terms.map(t => t.text), ...rules.map(r => r.form)]);
  for (const {pairs} of cases) {
    for (const [typo, target] of pairs) {
      assert.ok(!registered.has(typo) && !registered.has(target), '重新核对词库外用例：' + typo + '/' + target);
    }
  }
  console.log('生效词库', snapshot.rev, snapshot.release.release_id);
  const card = page.locator('#qaCorrectionDock').getByRole('group', {name:/你说的/});
  for (const {raw, pairs, suggested, auto} of cases) {
    const last = await page.evaluate(() => window.HayyoQA.getActiveId());
    await page.locator('[data-qa-new]').click();
    await page.waitForFunction(id => window.HayyoQA.getActiveId() !== id, last);
    const received = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/inputs'));
    await page.locator('#qaInput').fill(raw);
    await page.locator('#qaSend').click();
    const receipt = await received;
    assert.equal(receipt.status(), 200, raw);
    const item = await receipt.json();
    assert.equal(item.raw_text, raw);
    const suggestions = item.spans.filter(s => s.action === 'suggest');
    assert.deepEqual(suggestions.map(s => [s.original, s.candidates.map(c => c.text)]),
      suggested ? [[suggested, ['充值']]] : [], raw);
    if (suggested) {
      assert.equal(item.state, 'waiting');
      assert.equal(item.revision, null);
      await card.waitFor();
      assert.deepEqual(await card.getByRole('button').evaluateAll(options => options.map(o => o.getAttribute('aria-label'))),
        ['充值','保留原文']);
      assert.equal(await page.locator('#qaMessages .qa-row.user mark').innerText(), suggested);
    } else {
      assert.equal(item.state, 'finalized');
      assert.equal(item.revision.effective_text, auto || raw);
      assert.equal(item.revision.source, auto ? 'auto' : 'original');
      await page.locator('[data-qa-regen]').first().waitFor();
      assert.equal(await card.isVisible(), false);
    }
    console.log(JSON.stringify({raw, targets:pairs.map(p => p[1]), input_id:item.input_id, state:item.state,
      card:await card.isVisible(), suggestions:suggestions.map(s => [s.original,s.candidates.map(c => c.text)]),
      effective:item.revision?.effective_text ?? null}));
    if (suggested) {
      const dock = page.locator('#qaCorrectionDock');
      await dock.getByLabel('更多操作').click();
      await dock.getByRole('button',{name:'取消本题',exact:true}).click();
      await page.getByText('本题已取消',{exact:true}).first().waitFor();
    }
  }
}

module.exports = checkFirstSubmissions;
