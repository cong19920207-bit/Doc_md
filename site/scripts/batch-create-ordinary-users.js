// 在 https://lkonw.com/kb-admin/ 以超级管理员登录后，在开发者工具 Console 执行。
// 执行即创建；用户名和初始密码相同。已有账号仅跳过，不修改密码或角色。
// 本地文件本身不写入线上数据，需要在目标页面执行才会生效。
(async () => {
  if (location.origin !== 'https://lkonw.com') {
    throw new Error('请在 https://lkonw.com/kb-admin/ 页面执行。');
  }
  if (window.batchOrdinaryUserRunning) throw new Error('批量创建正在执行，请勿重复运行。');
  window.batchOrdinaryUserRunning = true;
  const users = [
    ['胡楠', 'hunan'],
    ['许静', 'xujing'],
    ['余灵霜', 'yulingshuang'],
    ['后爱丽', 'houaili'],
    ['金莉莎', 'jinlisha'],
    ['汪瑞琳', 'wangruilin'],
    ['及祥', 'jixiang'],
    ['方念迪', 'fangniandi'],
    ['翟梦媛', 'zhaimengyuan'],
    ['丛国序', 'congguoxu'],
  ];
  const results = [];
  window.batchOrdinaryUserResults = results;

  async function api(path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('/api/kb/admin/' + path, {
        method: body === undefined ? 'GET' : 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
        ...(body === undefined ? {} : {
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(body),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'HTTP ' + response.status);
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function accounts() {
    const rows = [];
    const seen = new Set();
    let cursor = '';
    for (;;) {
      const page = await api('accounts?page_size=100' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''));
      if (!Array.isArray(page.items)) throw new Error('账号列表格式异常，停止执行。');
      rows.push(...page.items);
      if (!page.has_more) return rows;
      if (!page.next_cursor || seen.has(page.next_cursor)) throw new Error('账号分页异常，停止执行。');
      cursor = page.next_cursor;
      seen.add(cursor);
    }
  }

  try {
    const data = await api('roles');
    const matches = (data.items || []).filter(role => role.name === '普通用户' && !role.is_super);
    if (matches.length !== 1) throw new Error('无法唯一确定普通用户角色，停止执行。');
    const role = matches[0];
    const existing = new Map((await accounts()).map(account => [account.username.toLowerCase(), account]));
    for (const [name, username] of users) {
      const old = existing.get(username);
      if (old) {
        results.push({name, username, status: '已存在，未修改', role: old.role_name, enabled: old.enabled});
        continue;
      }
      const result = {name, username, status: '请求中'};
      results.push(result);
      try {
        await api('accounts', {username, password: username, role_id: role.id});
        result.status = '已创建，待核验';
      } catch (error) {
        result.status = '创建未确认，请查询账号列表';
        throw error;
      }
    }
    const finalAccounts = new Map((await accounts()).map(account => [account.username.toLowerCase(), account]));
    for (const result of results) {
      if (result.status !== '已创建，待核验') continue;
      const account = finalAccounts.get(result.username);
      if (!account || account.role_id !== role.id || !account.enabled || account.is_super) {
        result.status = '创建后的角色或状态核验失败';
        throw new Error(result.username + ' 核验失败，请检查账号列表。');
      }
      result.status = '已创建并核验';
      result.role = account.role_name;
      result.enabled = account.enabled;
    }
    console.table(results);
    console.info('批量处理完成。新建账号的初始密码与用户名相同；已有账号未修改。');
    return results;
  } catch (error) {
    console.table(results);
    console.error('已停止后续创建，已有结果保存在 window.batchOrdinaryUserResults。', error);
    throw error;
  } finally {
    window.batchOrdinaryUserRunning = false;
  }
})();
