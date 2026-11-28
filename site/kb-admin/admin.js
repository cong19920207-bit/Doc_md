/* 管理站壳。按工作区排页面，勾选权限只决定哪一块出现。
   查看、编辑、发布分别鉴权，测试结果由服务端执行。不套用演示皮肤，不跟随 H5 主题。 */
(function () {
  const API = "/api/kb";
  const AREAS = [
    { id: "overview", label: "总览" },
    { id: "qa", label: "问答" },
    { id: "lexicon", label: "纠错词库" },
    { id: "issues", label: "问题跟踪" },
    { id: "config", label: "配置" },
    { id: "knowledge", label: "知识与记忆" },
    { id: "status", label: "运行状态" },
    { id: "audit", label: "操作记录" },
    { id: "access", label: "访问管理" }
  ];

  const els = {
    nav: document.getElementById("adminNav"),
    main: document.getElementById("adminMain"),
    user: document.getElementById("adminUser"),
    healthBtn: document.getElementById("healthToggle"),
    healthRule: document.getElementById("healthRule"),
    healthPop: document.getElementById("healthPop")
  };
  const state = {
    me: null,
    area: "overview",
    health: null,
    qaSeg: "rounds",
    qaId: "",
    qaQ: "",
    roundFilters: { op_type: "", route: "", attention: "" },
    qaItems: [],
    qaDetailHeld: false,
    configDirty: false,
    lexDirty: false,
    configTab: "runtime",
    knowledgeTab: "sources",
    overviewReturn: null,
    /* 全部轮次：服务端分页缓存。返回列表保留筛选与已加载页，刷新才重新取。 */
    qaList: null,
    /* 按会话（A05）：服务端筛选与分页缓存、详情与各回合正在查看的版本 */
    convList: null,
    convFilters: { q: "", account: "", visibility: "", cleared: "", state: "" },
    convDetail: null,
    purgeAsk: "",
    convVerPick: {},
    /* 反馈（A16）：服务端筛选与分页缓存，默认被踩 */
    fbList: null,
    fbFilters: { value: "down", account: "" },
    /* 运行概览（A15）：时间范围天数 */
    ovDays: 7,
    overviewTab: "summary",
    /* 诊断（A18）：异常列表与当前选中 */
    diagItems: [],
    diagSel: "",
    issueId: "",
    audit: null,
    accessTab: "accounts",
    reindexHtml: "",
    notice: null
  };

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* 列表里去掉微秒，避免时间折成两行。详情仍用接口原值。 */
  function shortTime(value) {
    return String(value || "").replace(/\.\d+$/, "");
  }

  function hasPerm(name) {
    if (!state.me) return false;
    if (state.me.is_super) return true;
    return (state.me.permissions || []).indexOf(name) >= 0;
  }

  /* 旧「配置」已停用：配置现值与 Prompt 正文分别按查看权限显示。 */
  function canSeeConfig() {
    return hasPerm("配置查看") || hasPerm("Prompt查看");
  }

  function canDebug() {
    return hasPerm('Prompt调试') && hasPerm('Prompt查看') && hasPerm('配置查看');
  }

  function isDebugWorkspace() {
    return canDebug() && (state.area === 'debug' || state.area === 'config' && state.configTab === 'debug');
  }

  function accountName(row) {
    var n = String((row && row.username) || "").trim();
    return n || "—";
  }

  function feedbackLabel(row) {
    if (row.feedback === "up") return "赞";
    if (row.feedback === "down") return "踩";
    return "未评价";
  }

  function feedbackTone(row) {
    if (row.feedback === "up") return "ok";
    if (row.feedback === "down") return "danger";
    return "muted";
  }

  /* 只翻译已经写入库的状态字，不新增结果类型。 */
  function statusLabel(status) {
    if (status === "success") return "成功";
    if (status === "gen_fail" || status === "interrupted") return "失败";
    if (status === "refuse") return "拒绝";
    if (status === "empty") return "无结果";
    return status || "—";
  }

  function statusTone(status) {
    if (status === "success") return "ok";
    if (status === "refuse" || status === "empty") return "warn";
    return "danger";
  }

  function badge(label, tone) {
    return '<span class="kb-badge is-' + tone + '">' + escapeHtml(label) + "</span>";
  }

  function dot(tone) {
    return '<i class="kb-dot is-' + tone + '"></i>';
  }

  async function api(path, opts) {
    const res = await fetch(API + path, Object.assign({ credentials: "same-origin" }, opts || {}));
    const data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      if (res.status === 401) {
        state.me = null;
        const next = wantsLexicon() ? "/kb-admin/?view=lexicon" : "/kb-admin/";
        window.location.replace("/login/?next=" + encodeURIComponent(next));
      }
      const err = new Error(data.message || ("HTTP " + res.status));
      err.status = res.status;
      err.code = data.code || "";
      throw err;
    }
    return data;
  }

  /* ---------- 列表骨架（G-ADM-E01）：服务端分页、六态、时区 ---------- */
  const DEFAULT_TZ = "Asia/Shanghai";

  /* 服务端时间按 UTC 存，页面按接口给的显示时区换算，并标明时区。 */
  function fmtTime(value, tz) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const iso = raw.replace(" ", "T").replace(/(\.\d{3})\d*$/, "$1") + (/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? "" : "Z");
    const d = new Date(iso);
    if (isNaN(d.getTime())) return shortTime(raw);
    try {
      const parts = new Intl.DateTimeFormat("zh-CN", {
        timeZone: tz || DEFAULT_TZ, hour12: false,
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
      }).formatToParts(d);
      const get = function (t) { return (parts.filter(function (p) { return p.type === t; })[0] || {}).value || ""; };
      return get("year") + "-" + get("month") + "-" + get("day") + " " + get("hour") + ":" + get("minute") + ":" + get("second");
    } catch (e) {
      return shortTime(raw);
    }
  }

  function listTz() {
    return (state.qaList && state.qaList.meta && state.qaList.meta.tz) || DEFAULT_TZ;
  }

  function tzNote(data) {
    const tz = (data && data.tz) || DEFAULT_TZ;
    const field = (data && data.time_field) || "";
    return '<p class="kb-muted kb-list-note">时间：' + escapeHtml(field ? field + " · " : "") + escapeHtml(tz) + "</p>";
  }

  /* 六态：loading / ok / empty / forbidden / error / partial。报错绝不显示成「暂无记录」。 */
  function listState(kind, text) {
    if (kind === "loading") return '<p class="kb-muted kb-list-state" data-list-state="loading">' + escapeHtml(text || "加载中…") + "</p>";
    if (kind === "forbidden") return '<p class="kb-err kb-list-state" data-list-state="forbidden">' + escapeHtml(text || "没有权限查看。") + "</p>";
    if (kind === "error") return '<p class="kb-err kb-list-state" data-list-state="error">' + escapeHtml("加载失败：" + (text || "服务异常")) + "</p>";
    if (kind === "partial") return '<p class="kb-warn kb-list-state" data-list-state="partial">' + escapeHtml(text || "结果不完整。") + "</p>";
    return '<p class="kb-empty kb-list-state" data-list-state="empty">' + escapeHtml(text || "暂无记录。") + "</p>";
  }

  function listError(e) {
    return listState(e && e.status === 403 ? "forbidden" : "error", e && e.status === 403 ? "" : (e && e.message));
  }

  function coverageNote(data) {
    const cov = data && data.coverage;
    return cov && cov.complete === false ? listState("partial", cov.note || "结果不完整。") : "";
  }

  function qs(params) {
    const out = [];
    Object.keys(params).forEach(function (k) {
      const v = params[k];
      if (v === "" || v == null) return;
      out.push(encodeURIComponent(k) + "=" + encodeURIComponent(v));
    });
    return out.length ? "?" + out.join("&") : "";
  }

  function visibleAreas() {
    return AREAS.filter(function (a) { return areaVisible(a.id); });
  }

  function areaVisible(id) {
    if (id === "overview") return overviewParts().length > 0;
    if (id === "qa") return hasPerm("问答明细") || hasPerm("反馈汇总") || hasPerm("对话审计");
    if (id === "lexicon") return hasPerm("配置查看");
    if (id === "issues") return hasPerm("问题处理");
    if (id === "config") return canSeeConfig();
    if (id === "knowledge") return hasPerm("重建") || hasPerm("知识源查看");
    if (id === "status") return hasPerm("健康");
    if (id === "debug") return canDebug();
    if (id === "audit") return hasPerm("操作审计");
    if (id === "access") return !!(state.me && state.me.is_super);
    return false;
  }

  function overviewParts() {
    const parts = [];
    if (hasPerm("功能热度")) parts.push("heat");
    if (hasPerm("操作审计")) parts.push("ops");
    if (hasPerm("数据概览")) parts.push("stats");
    return parts;
  }

  function qaSegs() {
    const segs = [];
    if (hasPerm("问答明细")) segs.push({ id: "rounds", label: "全部轮次" });
    if (hasPerm("反馈汇总")) segs.push({ id: "down", label: "反馈" });
    if (hasPerm("对话审计")) segs.push({ id: "convs", label: "按会话" });
    if (hasPerm("对话审计")) segs.push({id:"inputs",label:"输入纠错"});
    return segs;
  }

  function renderNav(deniedLexicon = false) {
    if (state.area === 'debug' && canDebug()) { state.area = 'config'; state.configTab = 'debug'; }
    const areas = visibleAreas();
    if (!deniedLexicon && !areas.some(function (a) { return a.id === state.area; })) {
      const first = areas.find(a => a.id !== 'lexicon') || areas[0];
      state.area = first ? first.id : "";
    }
    const icons = {overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',qa:'M4 4h16v12H9l-5 4z M8 8h8 M8 12h5',issues:'M12 3l10 18H2z M12 9v5 M12 17v1',index:'M12 3l9 5-9 5-9-5z M3 12l9 5 9-5 M3 17l9 5 9-5',debug:'M8 3h8 M10 3v6l-7 11h18L14 9V3 M7 15h10',audit:'M5 3h14v18H5z M9 7h6 M9 11h6 M9 15h4',access:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2'};
    icons.knowledge = icons.index;
    icons.lexicon = 'M3 4.5C6.5 3.7 9.3 4.1 12 6c2.7-1.9 5.5-2.3 9-1.5V19c-3.5-.8-6.3-.4-9 1.5C9.3 18.6 6.5 18.2 3 19z M12 6v14';
    icons.config = 'M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6';
    icons.status = 'M3 12h4l3-8 4 16 3-8h4';
    els.nav.innerHTML = areas.map(function (a) {
      return '<button type="button" data-area="' + a.id + '"' +
        (a.id === state.area ? ' class="active" aria-current="page"' : "") + '><svg class="kb-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + icons[a.id] + '"/></svg>' + escapeHtml(a.label) + "</button>";
    }).join("");
  }

  function pageHead(title, desc, extra) {
    return '<header class="kb-page-head"><div><h2>' + escapeHtml(title) + "</h2>" +
      (desc ? "<p>" + escapeHtml(desc) + "</p>" : "") +
      "</div>" + (extra || "") + "</header>" +
      '<p id="kbMsg" class="kb-msg"></p>';
  }

  function setMsg(text, isErr) {
    const node = document.getElementById("kbMsg");
    if (!node) return;
    node.textContent = text || "";
    node.className = isErr ? "kb-msg is-err" : "kb-msg";
  }

  function takeNotice() {
    if (!state.notice) return;
    setMsg(state.notice.text, state.notice.err);
    state.notice = null;
  }

  function empty(text) {
    return '<p class="kb-empty">' + escapeHtml(text) + "</p>";
  }

  async function showArea() {
    const area = state.area;
    els.main.classList.toggle("is-fit", state.area === "qa");
    try {
      if (state.area === "overview") await pageOverview();
      else if (state.area === "qa") await pageQa();
      else if (state.area === "lexicon") {
        els.main.innerHTML = '<div class="kb-lex" id="kbLexicon">' + pageHead("纠错词库", "") + '<p class="kb-muted">加载中…</p></div>';
        await loadCorrection(document.getElementById('kbLexicon'));
      }
      else if (state.area === "issues") await pageIssues();
      else if (state.area === "config") await pageConfig();
      else if (state.area === "knowledge") await pageKnowledge();
      else if (state.area === "status") await pageStatus();
      else if (state.area === "audit") await pageAudits();
      else if (state.area === "access") await pageAccess();
      else els.main.innerHTML = empty("没有可显示的页面。");
    } catch (e) {
      if (state.area !== area) return;
      els.main.innerHTML = pageHead("无法打开", "") + '<p class="kb-err">' + escapeHtml(e.message) + "</p>";
    }
  }

  function gotoArea(id) {
    if (!areaVisible(id)) return false;
    if (id === 'debug') {
      if (state.area === 'config') { setConfigTab('debug'); return true; }
      state.configTab = 'debug'; id = 'config';
    }
    if ((state.configDirty || state.lexDirty) && !window.confirm("配置还没保存，离开后这次修改会丢掉。")) return false;
    if (!allowRoleLeave()) return false;
    state.configDirty = false;
    if (id === "qa" && state.area !== "overview" && state.area !== "qa") state.overviewReturn = null;
    state.lexDirty = false;
    const wasLexicon = state.area === 'lexicon';
    state.area = id;
    if (wasLexicon || id === 'lexicon') {
      const url = new URL(window.location.href);
      if (id === 'lexicon') url.searchParams.set('view', 'lexicon');
      else url.searchParams.delete('view');
      window.history.replaceState(null, '', url);
    }
    renderNav();
    showArea();
    return true;
  }

  function wantsLexicon() {
    return Boolean(window.location.search && new URLSearchParams(window.location.search).get('view') === 'lexicon');
  }

  function pageTabs(items, selected, attr) {
    return '<div class="kb-subnav" aria-label="页面分组">' + items.map(function (item) {
      return '<button type="button" data-' + attr + '="' + item.id + '" aria-pressed="' + (item.id === selected) + '" class="' +
        (item.id === selected ? 'active' : '') + '">' + escapeHtml(item.label) + '</button>';
    }).join('') + '</div>';
  }

  function openOverviewQa(seg, id, attention, feedbackValue) {
    state.overviewReturn = { main: els.main.scrollTop, window: window.scrollY };
    state.qaSeg = seg;
    state.qaId = id || "";
    state.qaQ = "";
    state.qaDetailHeld = false;
    state.roundFilters = { op_type: "", route: "", attention: attention ? "1" : "" };
    state.qaList = null;
    state.fbList = null;
    state.fbFilters = { value: feedbackValue || "down", account: "", handled: "" };
    gotoArea("qa");
  }

  /* ---------- 顶栏健康：仅「健康」勾选。接口仍是原来的匿名 /health ---------- */
  function keyTone(value) {
    return value === "已配置" ? "ok" : "warn";
  }

  function renderHealthDots() {
    if (!hasPerm("健康")) {
      els.healthBtn.hidden = true;
      els.healthRule.hidden = true;
      els.healthPop.hidden = true;
      return;
    }
    const data = state.health || {};
    const keysWarn = keyTone(data.key_dashscope) !== "ok" || keyTone(data.key_deepseek) !== "ok";
    els.healthBtn.hidden = false;
    els.healthRule.hidden = false;
    els.healthBtn.innerHTML =
      '<span class="kb-health-item">' + dot(data.index_ready ? "ok" : "danger") + "索引</span>" +
      '<span class="kb-health-item">' + dot(data.qdrant_ready ? "ok" : "danger") + "Qdrant</span>" +
      '<span class="kb-health-item">' + dot(keysWarn ? "warn" : "ok") + "密钥</span>";
    const yesNo = function (v) { return v ? "是" : "否"; };
    const rows = [
      ["索引就绪", yesNo(data.index_ready)],
      ["Qdrant", yesNo(data.qdrant_ready)],
      ["配置", yesNo(data.config_ready)],
      ["DashScope Key", data.key_dashscope || "未配置"],
      ["DeepSeek Key", data.key_deepseek || "未配置"],
      ["块数", String(data.chunk_count == null ? 0 : data.chunk_count)]
    ];
    if (data.startup_error) rows.push(["启动错误", String(data.startup_error)]);
    els.healthPop.innerHTML = '<div class="kb-card-h">健康</div>' + rows.map(function (r) {
      return '<div class="kb-kv"><b>' + escapeHtml(r[0]) + "</b><span>" + escapeHtml(r[1]) + "</span></div>";
    }).join("");
  }

  async function loadHealth() {
    if (!hasPerm("健康")) return;
    const data = await fetch(API + "/health", { credentials: "same-origin" }).then(function (r) { return r.json(); });
    state.health = data;
    renderHealthDots();
  }

  function healthCards(data) {
    const yesNo = function (v) { return v ? "是" : "否"; };
    const card = function (label, value, tone) {
      return '<article class="kb-card kb-stat"><em>' + escapeHtml(label) + "</em><strong>" +
        (tone ? dot(tone) : "") + escapeHtml(value) + "</strong></article>";
    };
    const extra = [
      ["DashScope Key", data.key_dashscope || "未配置"],
      ["DeepSeek Key", data.key_deepseek || "未配置"]
    ];
    if (data.startup_error) extra.push(["启动错误", String(data.startup_error)]);
    return '<div class="kb-stats">' +
      card("索引就绪", yesNo(data.index_ready), data.index_ready ? "ok" : "danger") +
      card("Qdrant", yesNo(data.qdrant_ready), data.qdrant_ready ? "ok" : "danger") +
      card("配置", yesNo(data.config_ready), data.config_ready ? "ok" : "danger") +
      card("块数", String(data.chunk_count == null ? 0 : data.chunk_count), "") +
      "</div>" +
      '<section class="kb-card kb-pad" style="margin-top:12px">' + extra.map(function (r) {
        return '<div class="kb-kv"><b>' + escapeHtml(r[0]) + "</b><span>" + escapeHtml(r[1]) + "</span></div>";
      }).join("") + "</section>";
  }

  /* ---------- 总览 ---------- */
  async function pageOverview() {
    const token = {}; state.overviewLoadToken = token;
    const frozen = state.ovFrozenQuery;
    const parts = overviewParts();
    els.main.innerHTML = pageHead("总览", "先看整体使用情况，再按需查看质量与用量。") +
      '<div id="ovBody"><p class="kb-muted">加载中…</p></div>';
    const body = document.getElementById("ovBody");
    const jobs = {};
    if (hasPerm("功能热度")) jobs.heat = api("/admin/heatmap");
    if (hasPerm("操作审计")) jobs.ops = api("/admin/audits" + qs({ page_size: 3 }));
    if (hasPerm("数据概览")) jobs.stats = api("/admin/overview" + qs(frozen || { since: ovSince(state.ovDays), domain: state.ovDomain || "prod" }));
    const keys = Object.keys(jobs);
    const settled = await Promise.all(keys.map(function (k) {
      return jobs[k].then(function (v) { return { ok: true, v: v }; }, function (e) { return { ok: false, e: e }; });
    }));
    const got = {};
    settled.forEach(function (item, i) { got[keys[i]] = item; });
    if (!body.isConnected || state.area !== 'overview' || state.overviewLoadToken !== token) return;
    paintOverview(got, parts);
    if (state.restoreOverview) {
      const pos = state.restoreOverview;
      state.restoreOverview = null;
      requestAnimationFrame(function () {
        if (state.area !== "overview") return;
        els.main.scrollTop = pos.main;
        window.scrollTo(0, pos.window);
      });
    }
  }

  function paintOverview(got, parts) {
    const body = document.getElementById('ovBody');
    if (!body || !body.isConnected || state.area !== 'overview') return;
    body.innerHTML = renderOverview(got, parts);
    body.querySelectorAll('[data-overview-tab]').forEach(function (btn) { btn.onclick = function () {
      state.overviewTab = btn.dataset.overviewTab; paintOverview(got, parts);
    }; });
    body.querySelectorAll('[data-goto]').forEach(function (btn) { btn.onclick = function () { gotoArea(btn.dataset.goto); }; });
    const attention = document.getElementById('ovAttentionAll');
    if (attention) attention.onclick = function () { openOverviewQa(hasPerm('问答明细') ? 'rounds' : 'down', '', true); };
    bindStats();
  }

  function renderOverview(got, parts) {
    const tab = state.overviewTab || 'summary';
    const stats = parts.indexOf('stats') >= 0;
    let html = '<div class="kb-overview">' + (stats ? pageTabs([
      {id:'summary',label:'概览'},{id:'stats',label:'使用与质量统计'},{id:'usage',label:'模型用量'}
    ],tab,'overview-tab') + renderStats(got.stats) : '');
    if (!stats || tab === 'summary') {
      const activity = stats ? renderActivity(got.stats) : '';
      const heat = parts.indexOf('heat') >= 0 ? renderHeat(got.heat) : '';
      if (activity || heat) html += '<div class="kb-overview-top' + (!activity || !heat ? ' is-one' : '') + '">' + activity + heat + '</div>';
      if (hasPerm('问答明细') || hasPerm('反馈汇总')) html += '<div class="kb-overview-qa-link"><span class="kb-muted">问答内容与复查记录统一在「问答」查看。</span><button type="button" class="kb-link" id="ovAttentionAll">查看需关注问答 →</button></div>';
      if (parts.indexOf('ops') >= 0) html += renderOps(got.ops);
    }
    return html + '</div>';
  }

  function renderActivity(pack) {
    const head = '<section class="kb-card kb-activity"><div class="kb-card-h"><span>执行活动</span><span class="kb-muted">所选范围内最近 7 日</span></div><div class="kb-pad">';
    if (!pack || !pack.ok) return head + listError(pack && pack.e) + '</div></section>';
    const activity = pack.v.activity;
    if (!activity) return head + listState('partial','执行活动暂时无法读取，不能视为零执行。') + '</div></section>';
    const items = activity.items || [], max = Math.max(1,...items.map(function (r) { return Number(r.count) || 0; }));
    return head + '<div class="kb-activity-bars">' + items.map(function (r) {
      return '<div><span>' + escapeHtml(r.count) + '</span><i style="height:' + Math.round((Number(r.count) || 0)/max*90) + 'px"></i><small>' + escapeHtml(r.date.slice(5)) + '</small></div>';
    }).join('') + '</div><p class="kb-muted kb-list-note">' + escapeHtml(activity.rule || '') +
      (activity.unknown_time_count ? ' · 时间未知 ' + escapeHtml(activity.unknown_time_count) : '') + '</p></div></section>';
  }

  /* ---------- 运行概览（A15）：只读聚合；每个数字带口径，未知单列，分母为 0 显示不适用 ---------- */
  const OV_DAYS = [7, 30, 92];

  function ovSince(days) {
    const n = Number(days) || 7;
    const d = new Date(Date.now() - (n - 1) * 86400000);
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function ovValue(m) {
    const v = m.value;
    if (m.status === "not_connected" || v == null) return "未接入";
    if (typeof v === "number") return String(v);
    if (v && v.display != null) return v.display + "（" + v.numerator + " / " + v.denominator + "）";
    if (m.key === "duration") {
      return v.samples ? "均值 " + v.mean_ms + " · P50 " + v.p50_ms + " · P95 " + v.p95_ms + "（样本 " + v.samples + "）" : "无样本";
    }
    const keys = Object.keys(v || {});
    return keys.length ? keys.map(function (k) { return k + " " + v[k]; }).join("、") : "0";
  }

  function ovPairs(items) {
    return '<dl class="kb-ov-pairs">' + items.map(function (item) {
      return '<div><dt>' + escapeHtml(item[0]) + '</dt><dd>' +
        escapeHtml(item[1] == null ? "未知" : item[1]) + '</dd></div>';
    }).join("") + '</dl>';
  }

  function ovBreakdown(m) {
    const v = m.value;
    if (m.status === "not_connected" || !v || typeof v !== "object" || v.display != null) return "";
    if (m.key === "duration") {
      return v.samples ? ovPairs([
        ["均值（毫秒）", v.mean_ms], ["P50（毫秒）", v.p50_ms],
        ["P95（毫秒）", v.p95_ms], ["样本（次）", v.samples]
      ]) : "";
    }
    const labels = {
      queued: "排队中", running: "运行中", done: "已完成", failed: "失败", interrupted: "已中断",
      success: "成功", gen_fail: "生成失败", refuse: "拒绝", empty: "无结果", completed: "已完成",
      router: "请求分流", task_prep: "任务准备", rewrite: "检索问题整理", smalltalk: "闲聊回复",
      clarify: "澄清追问", generate: "答案生成", check: "证据检查", repair: "答案修正",
      recall: "历史查找", memory: "对话记忆", restate: "内容重述"
    };
    const keys = Object.keys(v);
    return keys.length ? ovPairs(keys.map(function (k) {
      return [k === "null" ? "未知" : labels[k] || k, v[k]];
    })) : "";
  }

  function ovExtras(m) {
    const labels = {
      unknown: "未知", rejected: "被拒请求", not_called: "未调用", unrecorded: "未记录",
      running: "运行中", pending_retry: "待补写", pending: "保存中", not_applicable: "未发生保存",
      up: "赞", down: "踩", unrated: "未评价"
    };
    const bits = [];
    Object.keys(labels).forEach(function (k) {
      if (m[k] != null && typeof m[k] !== "object") bits.push(labels[k] + " " + m[k]);
    });
    return bits.length ? '<div class="kb-ov-extras">' + bits.map(function (bit) {
      return '<span>' + escapeHtml(bit) + '</span>';
    }).join("") + '</div>' : "";
  }

  function ovMetricRow(m) {
    const drill = m.key.indexOf("feedback") === 0 && hasPerm("反馈汇总")
      ? ' <button type="button" class="kb-link" data-ov-drill="feedback">看反馈</button>' : "";
    const extra = ovExtras(m);
    const breakdown = ovBreakdown(m);
    const ratio = m.value && m.value.display != null ? m.value : null;
    const value = breakdown || '<div class="kb-ov-val"><span>' + escapeHtml(ratio ? ratio.display : ovValue(m)) + '</span>' +
      (ratio ? '<small>' + escapeHtml(ratio.numerator + " / " + ratio.denominator) + '</small>' : "") + '</div>';
    return '<div class="kb-ov-row' + (breakdown ? ' is-breakdown' : '') + '"><div class="kb-ov-title"><strong>' +
      escapeHtml(m.label) + '</strong><span class="kb-ov-unit">单位：' + escapeHtml(m.unit) + '</span>' + drill + '</div>' +
      value + extra + '<details class="kb-ov-rule"><summary>口径</summary><p class="kb-muted">' + escapeHtml(m.rule) + '</p></details></div>';
  }

  function ovHeatHtml(h, tz) {
    const rows = (h.items || []).slice(0, 8).map(function (r) {
      return '<div class="kb-kv"><b>' + escapeHtml(r.feature_id) + "</b><span>" + escapeHtml(String(r.count)) + "</span></div>";
    }).join("") || empty("范围内没有符合资格的执行。");
    const cov = h.coverage || {};
    const legacy = h.legacy || {};
    return '<div class="kb-ov-sec"><h3>功能使用（所选统计范围）</h3>' +
      (cov.complete === false ? listState("partial", cov.note) : "") + rows +
      ovPairs([["未归类", h.unclassified], ["资格未知", h.unknown_qualification], ["生成集未采集", h.unknown_c_gen],
        ["扫描 / 上限", cov.scanned + " / " + cov.limit]]) +
      (cov.window_start ? '<p class="kb-muted">实际窗口：' + escapeHtml(fmtTime(cov.window_start, tz)) + " ～ " + escapeHtml(fmtTime(cov.window_end, tz)) + '</p>' : "") +
      '<p class="kb-muted">' + escapeHtml(h.rule || "") + "</p>" +
      '<p class="kb-muted">' + escapeHtml(legacy.note || "") + "：" + escapeHtml(String(legacy.rows || 0)) + " 条" +
      ((legacy.items || []).length ? "，" + escapeHtml(legacy.items.slice(0, 5).map(function (r) { return r.feature_id + " " + r.count; }).join("、")) : "") + "</p></div>";
  }

  function renderStats(pack) {
    const days = state.ovDays || 7, tab = state.overviewTab || 'summary';
    const pick = '<select class="kb-select" id="ovDays" title="时间范围" aria-label="时间范围">' + OV_DAYS.map(function (d) {
      return '<option value="' + d + '"' + (d === days ? ' selected' : '') + '>近 ' + d + ' 天</option>';
    }).join('') + '</select>';
    const head = '<section class="kb-card kb-ov"><div class="kb-card-h"><span>' + (tab === 'summary' ? '核心指标' : tab === 'stats' ? '使用与质量统计' : '模型用量') + '</span><div class="kb-ov-controls"><span class="kb-segs">' +
      ['prod','test'].map(function (domain) { return '<button type="button" data-ov-domain="' + domain + '" class="' + ((state.ovDomain || 'prod') === domain ? 'active' : '') + '">' + (domain === 'prod' ? '生产' : '测试') + '</button>'; }).join('') + '</span>' + pick + '</div></div>';
    if (!pack || !pack.ok) return head + '<div class="kb-pad">' + listError(pack && pack.e) + '</div></section>';
    const d = pack.v, tz = d.tz || DEFAULT_TZ, rng = d.range || {}, usage = d.actual_usage;
    state.ovUsageQuery = d.usage_query;
    const range = '<p class="kb-overview-range">' + escapeHtml((rng.since || '') + ' ～ ' + (rng.until || '') + ' · ' + tz + ' · 截止 ' + fmtTime(d.data_cutoff,tz)) + '</p>';
    const metrics = (d.sections || []).flatMap(function (section) { return section.metrics || []; });
    const usageKeys = ['model_usage','memory_calls','test_calls','test_estimated_tokens'];
    const usageNote = d.usage_error ? '实际用量读取失败：' + d.usage_error : !usage ? '实际用量未接入' : '实际 LLM 用量：' + (usage.complete ? '已记录范围完整' : '覆盖不完整，详见模型用量已知小计');
    const warning = '<p class="kb-overview-usage ' + (d.usage_error || usage && !usage.complete ? 'kb-warn' : 'kb-muted') + '">' + escapeHtml(usageNote) + '</p>';
    let content = '';
    if (tab === 'summary') {
      const featured = d.domain === 'test' ? ['test_runs','test_calls','test_estimated_tokens'] : ['active_accounts','new_rounds','executions','exec_error_rate'];
      content = '<div class="kb-overview-metrics">' + featured.map(function (key) {
        const m = metrics.find(function (it) { return it.key === key; }); if (!m) return '';
        const ratio = m.value && m.value.display != null ? m.value : null;
        return '<div class="kb-overview-metric"><span>' + escapeHtml(m.label) + '</span><strong>' + escapeHtml(ratio ? ratio.display : ovValue(m)) + '</strong><small>' +
          escapeHtml(ratio ? '异常 / 已知终态：' + ratio.numerator + ' / ' + ratio.denominator : m.unit) + '</small>' + ovExtras(m) + '</div>';
      }).join('') + '</div>' + warning;
    } else if (tab === 'stats') {
      content = '<div class="kb-overview-sections">' + (d.sections || []).map(function (section) {
        const rows = (section.metrics || []).filter(function (m) { return usageKeys.indexOf(m.key) < 0; });
        if (!rows.length) return '';
        return '<section class="kb-ov-sec"><h3>' + escapeHtml(section.label) + '</h3>' + (section.note ? '<p class="kb-muted">' + escapeHtml(section.note) + '</p>' : '') + '<div class="kb-ov-metrics">' + rows.map(ovMetricRow).join('') + '</div></section>';
      }).join('') + '</div>' + (d.domain !== 'test' && d.heat ? ovHeatHtml(d.heat,tz) : '');
    } else {
      const drill = canUsageDrill(d.domain) ? '<button class="kb-btn" type="button" id="ovUsageDrill">查看实际用量执行</button>' : '<p class="kb-muted">' + (d.domain === 'test' ? '测试下钻需Prompt调试、Prompt查看和配置查看权限。' : '实际用量下钻需问答明细权限。') + '</p>';
      const labels = {router:'请求分流',task_prep:'任务准备',rewrite:'检索问题整理',generate:'答案生成',check:'证据检查',repair:'答案修正',smalltalk:'闲聊回复',clarify:'澄清追问',restate:'内容重述',recall:'历史查找',memory:'对话记忆',other:'其他职责'};
      const stages = usage && usage.by_stage || [];
      const table = stages.length ? '<div class="kb-table-wrap"><table class="kb-table kb-stage-usage"><thead><tr><th>处理步骤</th><th>请求次数</th><th>输入 token</th><th>输出 token</th><th>总 token</th></tr></thead><tbody>' + stages.map(function (row) {
        const value = row.known_subtotal || {};
        return '<tr><td>' + escapeHtml(labels[row.stage] || '其他职责') + (row.complete === false ? ' ' + badge('部分已知','warn') : '') + '</td><td>' + escapeHtml(usageNumber(row.request_count)) + '</td>' + ['input_tokens','output_tokens','total_tokens'].map(function (key) { return '<td>' + escapeHtml(usageNumber(value[key])) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div><p class="kb-muted kb-list-note">按已记录且可归属的请求分组；共享请求只计一次，无法归属部分不分摊到各职责。</p>' : empty('暂无可归属的分步实际用量，缺失数据保持未知。');
      content = '<div class="kb-ov-sec">' + usageSummaryHtml(usage,'实际 LLM 用量',d.usage_error) + drill + '</div>' + table + '<section class="kb-ov-sec"><h3>调用次数与估算</h3><div class="kb-ov-metrics">' + metrics.filter(function (m) { return usageKeys.indexOf(m.key) >= 0; }).map(ovMetricRow).join('') + '</div></section>';
    }
    const note = d.domain === 'test' ? d.note || '' : (d.legacy_note || '旧记录单列，不计入各指标') + '：' + String(d.legacy_rows || 0) + ' 条';
    return head + range + '<div class="kb-card-b">' + content + '<p class="kb-muted kb-ov-note">' + escapeHtml(note) + '</p></div></section>';
  }

  function bindStats() {
    els.main.querySelectorAll("[data-ov-domain]").forEach(function (btn) { btn.onclick=function () { state.ovFrozenQuery=null;state.ovDomain=btn.dataset.ovDomain; pageOverview(); }; });
    const sel = document.getElementById("ovDays");
    if (sel) {
      sel.onchange = function () {
        state.ovDays = Number(sel.value) || 7;
        state.ovFrozenQuery = null;
        pageOverview();
      };
    }
    const actual = document.getElementById('ovUsageDrill');
    if (actual) actual.onclick = () => openUsageExecutions(document.getElementById('ovBody'),state.ovUsageQuery,{kind:'overview'});
    els.main.querySelectorAll("[data-ov-drill]").forEach(function (btn) {
      btn.onclick = function () {
        openOverviewQa("down", "", false, "all");
      };
    });
  }

  function renderPending(got) {
    const items = [];
    const seen = {};
    let more = false;
    let tz = DEFAULT_TZ;
    if (got.rounds && got.rounds.ok) {
      tz = got.rounds.v.tz || tz;
      more = !!got.rounds.v.has_more;
      (got.rounds.v.items || []).forEach(function (r) {
        seen[r.round_id] = true;
        const down = r.feedback === "down" && r.status === "success";
        items.push({
          id: r.round_id,
          time: r.created_at || "",
          query: r.original_query || "",
          badge: down ? "踩" : statusLabel(r.status),
          tone: down ? "danger" : statusTone(r.status),
          seg: down ? "down" : ""
        });
      });
    } else if (got.down && got.down.ok) {
      /* 只有反馈汇总权限时，沿用被踩列表 */
      (got.down.v.down || []).forEach(function (r) {
        if (seen[r.round_id]) return;
        items.push({ id: r.round_id, time: r.created_at || "", query: r.original_query || "", badge: "踩", tone: "danger", seg: "down" });
      });
    }
    const failed = (got.rounds && !got.rounds.ok && got.rounds.e) || (!got.rounds && got.down && !got.down.ok && got.down.e);
    const rows = items.slice(0, 8).map(function (r) {
      return '<button type="button" class="kb-qa-row" data-open-round="' + escapeHtml(r.id) + '"' +
        (r.seg ? ' data-open-seg="' + escapeHtml(r.seg) + '"' : "") + ">" +
        '<span class="kb-qa-meta"><span class="kb-mono">' + escapeHtml(fmtTime(r.time, tz)) + "</span>" +
        badge(r.badge, r.tone) + "</span>" +
        '<span class="kb-qa-line"><span class="kb-ellipsis">' + escapeHtml(r.query) + "</span></span></button>";
    }).join("");
    const count = Math.min(items.length, 8) + (more ? "+" : "");
    let bodyHtml;
    if (failed) bodyHtml = listError(failed);
    else bodyHtml = rows || listState("empty", "没有需关注的问答。");
    return '<section class="kb-card kb-pane"><div class="kb-card-h"><span>需关注 <span class="kb-count">' +
      escapeHtml(count) + '</span></span><button type="button" class="kb-link" id="ovAttentionAll">查看全部</button></div>' +
      '<p class="kb-list-note kb-muted">' + (hasPerm("问答明细") ? '非成功执行或被踩的回答' : '被踩的回答') +
      '；问题处理进度见关联问题。</p><div class="kb-card-b">' + bodyHtml + "</div></section>";
  }

  function renderHeat(pack) {
    if (!pack || !pack.ok) {
      return '<section class="kb-card kb-heat"><div class="kb-card-h">功能热度</div>' +
        '<p class="kb-err" style="padding:12px 16px">' + escapeHtml(pack && pack.e ? pack.e.message : "无法加载") + "</p></section>";
    }
    const data = pack.v;
    const items = (data.items || []).slice();
    if (Number(data.unclassified || 0) > 0) items.push({ display_name: "未归类", count: data.unclassified });
    items.sort(function (a, b) { return (Number(b.count) || 0) - (Number(a.count) || 0); });
    const top = items.slice(0, 8);
    let max = 1;
    top.forEach(function (r) { max = Math.max(max, Number(r.count) || 0); });
    const rows = top.map(function (r) {
      const count = Number(r.count) || 0;
      const width = Math.max(0, Math.round((count / max) * 100));
      return '<div class="kb-tr" style="grid-template-columns:120px minmax(0,1fr) 48px"><span class="kb-ellipsis">' +
        escapeHtml(r.display_name || r.feature_id) + '</span><div class="kb-bar"><span style="width:' +
        width + '%"></span></div><span class="kb-mono">' + escapeHtml(String(count)) + "</span></div>";
    }).join("");
    const hint = items.length > 8 ? '<span class="kb-count">前 8</span>' : "";
    return '<section class="kb-card kb-heat"><div class="kb-card-h"><span>功能热度</span>' + hint +
      '</div><p class="kb-list-note kb-muted">最近最多 5000 条执行，独立于上方统计时间范围。</p><div class="kb-card-b">' +
      (rows || empty("暂无热度。")) + "</div></section>";
  }

  function renderOps(pack) {
    const head = '<section class="kb-card kb-pane"><div class="kb-card-h"><span>最近操作</span>' +
      '<button type="button" class="kb-link" data-goto="audit">进入记录</button></div><div class="kb-card-b">';
    if (!pack || !pack.ok) {
      return head + listError(pack && pack.e) + "</div></section>";
    }
    const tz = pack.v.tz || DEFAULT_TZ;
    const rows = (pack.v.items || []).slice(0, 3).map(function (r) {
      const what = [AUDIT_ACTIONS[r.action] || r.action, r.object].filter(Boolean).join(" · ");
      return '<div class="kb-qa-row"><span class="kb-qa-meta"><span class="kb-mono">' + escapeHtml(fmtTime(r.created_at, tz)) +
        '</span><span class="kb-who">' + escapeHtml(accountName({ username: r.actor_username })) + "</span></span>" +
        '<span class="kb-qa-line"><span class="kb-ellipsis">' + escapeHtml(what) + "</span></span></div>";
    }).join("");
    return head + (rows || empty("还没有操作记录。")) + "</div></section>";
  }

  /* ---------- 问答：明细 / 被踩 / 会话，左列表右详情 ---------- */
  async function pageQa() {
    const segs = qaSegs();
    if (!segs.some(function (s) { return s.id === state.qaSeg; })) {
      state.qaSeg = segs.length ? segs[0].id : "";
    }
    state.qaDetailHeld = false;
    const tools = '<div class="kb-tools"><div class="kb-segs">' + segs.map(function (s) {
      return '<button type="button" data-seg="' + s.id + '"' + (s.id === state.qaSeg ? ' class="active"' : "") + ">" +
        escapeHtml(s.label) + "</button>";
    }).join("") + '</div><input id="qaSearch" class="kb-search" placeholder="' +
      (state.qaSeg === "rounds" ? "搜索原句（回车查询）"
        : state.qaSeg === "convs" ? "搜索标题或消息（回车查询）"
          : state.qaSeg === "down" ? "账号（回车查询）" : "搜索原句或账号") + '" value="' +
      escapeHtml(state.qaSeg === "convs" ? state.convFilters.q : state.qaSeg === "down" ? state.fbFilters.account : state.qaQ) + '">' +
      (state.qaSeg === "convs" ? convFiltersHtml() : "") +
      (state.qaSeg === "down" ? fbFiltersHtml() : "") +
      (state.qaSeg === "rounds" ? roundFiltersHtml() : "") +
      '<button type="button" class="kb-btn" id="qaRefresh">刷新</button></div>';
    els.main.innerHTML = pageHead("问答", "查看问答内容、执行过程和用户反馈；需关注供人工复查，不代表已确认故障。", state.overviewReturn ? '<button type="button" class="kb-btn" id="qaBackOverview">← 返回总览</button>' : "") + tools +
      '<div class="kb-fit"><div class="kb-split"><div id="qaList" class="kb-card"></div><div id="qaDetail" class="kb-card"></div></div></div>';
    const listView = document.getElementById("qaList");
    const back = document.getElementById("qaBackOverview");
    if (back) back.onclick = function () {
      state.restoreOverview = state.overviewReturn;
      state.overviewReturn = null;
      gotoArea("overview");
    };
    els.main.querySelectorAll("[data-seg]").forEach(function (btn) {
      btn.onclick = function () {
        state.qaSeg = btn.getAttribute("data-seg");
        state.qaId = "";
        state.qaQ = "";
        pageQa();
      };
    });
    if (state.qaSeg === 'inputs') {
      const search = document.getElementById('qaSearch');
      search.remove();
      const opts = state.inputAudit ||= {filters:{},pages:[]};
      if (opts.origin) {
        const back = document.createElement('button');
        back.textContent='返回来源';back.className='kb-btn';
        back.onclick=()=>{state.qaSeg=opts.origin.kind==='execution'?'rounds':'convs';state.qaId=opts.origin.id;opts.origin=null;pageQa();};
        listView.parentElement.before(back);
      }
      return window.HayyoCorrectionAudit.mount({
        list:listView,detail:document.getElementById('qaDetail'),toolbar:document.querySelector('#adminMain .kb-tools'),
        refresh:document.getElementById('qaRefresh'),opts,filters:opts.filters,api,fmtTime,
        canExec:hasPerm('问答明细'),canDraft:hasPerm('配置查看')&&hasPerm('配置编辑'),
        openConversation:id=>{state.qaSeg='convs';state.qaId=id;pageQa().then(()=>paintConvDetail(document.getElementById('qaDetail'),id));},
        openExecution:id=>{state.qaSeg='rounds';state.qaId=id;pageQa();}
      });
    }
    const search = document.getElementById("qaSearch");
    if (state.qaSeg === "rounds") {
      /* 全部轮次在服务端检索：回车才查，避免每个字都打接口 */
      search.onkeydown = function (ev) {
        if (ev.key !== "Enter") return;
        state.qaQ = ev.target.value;
        state.qaList = null;
        state.qaId = "";
        pageQa();
      };
      document.getElementById("qaRefresh").onclick = function () {
        state.qaList = null;
        pageQa();
      };
      bindRoundFilters();
    } else if (state.qaSeg === "convs") {
      /* 会话按标题与消息正文在服务端检索：回车才查 */
      search.onkeydown = function (ev) {
        if (ev.key !== "Enter") return;
        state.convFilters.q = ev.target.value.trim();
        state.qaId = "";
        pageQa();
      };
      document.getElementById("qaRefresh").onclick = function () {
        state.convList = null;
        pageQa();
      };
      bindConvFilters();
    } else if (state.qaSeg === "down") {
      /* 反馈在服务端按账号与反馈值筛选：回车才查 */
      search.onkeydown = function (ev) {
        if (ev.key !== "Enter") return;
        state.fbFilters.account = ev.target.value.trim();
        state.qaId = "";
        pageQa();
      };
      document.getElementById("qaRefresh").onclick = function () {
        state.fbList = null;
        pageQa();
      };
      bindFbFilters();
    } else {
      search.oninput = function (ev) {
        state.qaQ = ev.target.value;
        paintQaList();
      };
    }
    try {
      if (state.qaSeg === "rounds") {
        const key = String(state.qaQ || "").trim();
        if (!state.qaList || state.qaList.key !== roundListKey(key)) {
          document.getElementById("qaList").innerHTML = listState("loading");
          const data = await api("/rounds" + qs(roundParams({ q: key, page_size: 50 })));
          if (!listView.isConnected) return;
          state.qaList = { key: roundListKey(key), items: data.items || [], next: data.next_cursor, more: !!data.has_more, meta: data, err: null };
        }
        state.qaItems = state.qaList.items;
      } else if (state.qaSeg === "down") {
        if (!state.fbList) document.getElementById("qaList").innerHTML = listState("loading");
        const feedbackList = await loadFbList();
        if (!listView.isConnected) return;
        state.qaItems = feedbackList.items;
      } else if (state.qaSeg === "convs") {
        if (!state.convList) document.getElementById("qaList").innerHTML = listState("loading");
        const conversationList = await loadConvList();
        if (!listView.isConnected) return;
        state.qaItems = conversationList.items;
      } else {
        state.qaItems = [];
      }
    } catch (e) {
      if (!listView.isConnected) return;
      state.qaItems = [];
      state.qaList = null;
      state.convList = null;
      state.fbList = null;
      document.getElementById("qaList").innerHTML = listError(e);
      document.getElementById("qaDetail").innerHTML = empty("无法打开详情。");
      return;
    }
    if (!state.qaId && state.qaItems.length) state.qaId = itemId(state.qaItems[0]);
    paintQaList({ keepDetail: true });
    paintQaDetail();
  }

  function addInputDrill(box, conv, exec) {
    if(!hasPerm('对话审计'))return;
    const btn=document.createElement('button');
    btn.className='kb-btn';btn.textContent=exec?'查看本次执行的输入纠错':'查看本会话全部输入';
    btn.onclick=()=>{
      state.inputAudit={filters:exec?{exec_id:exec}:{conversation_id:conv},exec:exec||'',pages:[],
        origin:{kind:exec?'execution':'conversation',id:exec||conv,conv}};
      state.qaSeg='inputs';state.qaId='';pageQa();
    };
    box.prepend(btn);
  }

  function itemId(row) {
    if (!row) return "";
    return String(row.round_id || row.exec_id || row.id || "");
  }

  function filteredQa() {
    const q = String(state.qaQ || "").trim().toLowerCase();
    /* 全部轮次、反馈与按会话已由服务端筛选，不再在页面里二次过滤 */
    if (!q || state.qaSeg === "rounds" || state.qaSeg === "convs" || state.qaSeg === "down") return state.qaItems;
    return state.qaItems.filter(function (r) {
      const hay = [r.original_query, r.title, accountName(r), itemId(r)].join(" ").toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function paintQaList(opts) {
    const box = document.getElementById("qaList");
    if (!box) return;
    const items = filteredQa();
    const convPaged = state.qaSeg === "convs" && state.convList;
    const fbPaged = state.qaSeg === "down" && state.fbList;
    const pagedList = (state.qaSeg === "rounds" && state.qaList) || convPaged || fbPaged || null;
    const paged = Boolean(pagedList);
    const tz = paged ? (pagedList.meta.tz || DEFAULT_TZ) : DEFAULT_TZ;
    const head = paged ? tzNote(pagedList.meta) + coverageNote(pagedList.meta) : "";
    const tail = paged && pagedList.more
      ? '<div class="kb-pad"><button type="button" class="kb-btn" id="qaMore">加载更多</button></div>' : "";
    const searched = state.qaSeg === "convs"
      ? Object.keys(state.convFilters).some(function (k) { return state.convFilters[k]; })
      : state.qaSeg === "down" ? state.fbFilters.account : state.qaQ;
    if (!items.length) {
      box.innerHTML = head + listState("empty", searched ? "没有匹配的记录。" : "暂无记录。");
    } else {
      box.innerHTML = head + items.map(function (r) {
      const id = itemId(r);
      const picked = id === state.qaId ? " kb-pick" : "";
      if (convPaged) return convRowHtml(r, picked, tz);
      if (fbPaged) return fbRowHtml(r, picked, tz);
      let line = "";
      let mark = "";
      if (state.qaSeg === "convs") {
        line = escapeHtml(r.title || "—");
      } else if (state.qaSeg === "down") {
        line = escapeHtml(r.original_query || "");
        mark = badge("踩", "danger");
      } else {
        line = escapeHtml(r.original_query || "");
        mark = roundListMark(r);
      }
      const when = (paged ? fmtTime(r.created_at, tz) : shortTime(r.created_at)) || (state.qaSeg === "convs" ? id : "");
      return '<button type="button" class="kb-qa-row' + picked + '" data-pick="' + escapeHtml(id) + '">' +
        '<span class="kb-qa-meta"><span class="kb-mono kb-ellipsis">' + escapeHtml(when) + "</span>" +
        '<span class="kb-who">' + escapeHtml(accountName(r)) + "</span></span>" +
        '<span class="kb-qa-line"><span class="kb-ellipsis">' + line + "</span>" + mark + "</span></button>";
    }).join("") + tail;
      const moreBtn = document.getElementById("qaMore");
      if (moreBtn) moreBtn.onclick = convPaged ? loadMoreConvs : fbPaged ? loadMoreFb : loadMoreRounds;
      box.querySelectorAll("[data-pick]").forEach(function (btn) {
        btn.onclick = function () {
          state.qaId = btn.getAttribute("data-pick");
          state.qaDetailHeld = false;
          paintQaList({ keepDetail: true });
          paintQaDetail();
        };
      });
    }
    if (opts && opts.keepDetail) return;
    const detail = document.getElementById("qaDetail");
    if (!detail) return;
    const visible = items.some(function (r) { return itemId(r) === state.qaId; });
    if (!visible) {
      state.qaDetailHeld = true;
      detail.innerHTML = empty("选一条记录查看。");
      return;
    }
    if (state.qaDetailHeld) {
      state.qaDetailHeld = false;
      paintQaDetail();
    }
  }

  async function loadMoreRounds() {
    const list = state.qaList;
    if (!list || !list.next) return;
    const btn = document.getElementById("qaMore");
    if (btn) btn.disabled = true;
    try {
      const data = await api("/rounds" + qs(roundParams({ q: state.qaQ, page_size: 50, cursor: list.next })));
      if (state.qaList !== list) return;
      list.items = list.items.concat(data.items || []);
      list.next = data.next_cursor;
      list.more = !!data.has_more;
      state.qaItems = list.items;
      paintQaList({ keepDetail: true });
    } catch (e) {
      if (btn) {
        btn.disabled = false;
        btn.insertAdjacentHTML("afterend", listError(e));
      }
    }
  }

  async function paintQaDetail() {
    const box = document.getElementById("qaDetail");
    if (!box) return;
    const row = state.qaItems.filter(function (r) { return itemId(r) === state.qaId; })[0];
    if (row && state.qaSeg === "convs") {
      await paintConvDetail(box, row.id);
      return;
    }
    /* 反馈详情走反馈接口（按被评价版本），从总览跳来的 id 不在当前页也能打开 */
    if (state.qaSeg === "down" && state.qaId) {
      await paintFbDetail(box, state.qaId);
      return;
    }
    /* 不在当前列表里时，有问答明细仍按 id 取详情。搜索把详情收起后，过期请求不再写回。 */
    if (!row && !(state.qaId && state.qaSeg !== "convs" && hasPerm("问答明细"))) {
      box.innerHTML = empty("选一条记录查看。");
      return;
    }
    box.innerHTML = '<div class="kb-pad"><p class="kb-muted">加载详情…</p></div>';
    const detailId = state.qaId, detailArea = state.area;
    try {
      const full = await api("/rounds/" + encodeURIComponent(detailId));
      if (!box.isConnected || state.area !== detailArea || state.qaId !== detailId) return;
      if (state.qaId !== itemId(full) && state.qaId !== full.round_id) return;
      if (state.qaDetailHeld) return;
      box.innerHTML = detailFromRow(full, false);
      addInputDrill(box,full.conv_id,full.round_id);
      bindContextButtons(box, full.round_id);
      if (hasPerm('问答明细') && hasPerm('Prompt调试') && hasPerm('Prompt查看') && hasPerm('配置查看') && full.user_msg_id) {
        box.insertAdjacentHTML('beforeend','<div class="kb-pad"><button class="kb-btn" type="button" id="qaBringToDebug">带入高级调试</button><p class="kb-muted">仅带入本次执行的提问与回答，进入调试后再确认输入并开始。</p></div>');
        box.querySelector('#qaBringToDebug').onclick = function () {
          state.debugSource = {exec_id:full.round_id,conv_id:full.conv_id,input:full.original_query || '',message_ids:[full.user_msg_id,full.assistant_msg_id].filter(Boolean)};
          state.debugRunId=''; gotoArea('debug');
        };
      }
    } catch (e) {
      if (!box.isConnected || state.area !== detailArea || state.qaId !== detailId) return;
      box.innerHTML = '<p class="kb-err" style="padding:16px">' + escapeHtml(e.message) + "</p>";
    }
  }

  function roundParams(extra) {
    return Object.assign({
      op_type: state.roundFilters.op_type,
      route: state.roundFilters.route,
      pending: state.roundFilters.attention || ""
    }, extra || {});
  }

  function roundListKey(q) {
    return [q, state.roundFilters.op_type, state.roundFilters.route, state.roundFilters.attention].join("\n");
  }

  function roundFiltersHtml() {
    const op = state.roundFilters.op_type;
    const route = state.roundFilters.route;
    const opOpts = [["", "全部发起"], ["send", "发送"], ["refresh", "刷新"]];
    const routeOpts = [["", "全部 Route"], ["knowledge_query", "知识查询"], ["conversation_task", "对话任务"],
      ["ack", "确认"], ["smalltalk", "闲聊"], ["out_of_scope", "越界"], ["unclear", "不清楚"]];
    function opts(list, cur) {
      return list.map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === cur ? " selected" : "") + ">" + o[1] + "</option>";
      }).join("");
    }
    return '<div class="kb-segs kb-round-scopes" aria-label="执行范围"><button type="button" data-round-scope="" class="' + (!state.roundFilters.attention ? 'active' : '') + '" aria-pressed="' + (!state.roundFilters.attention) + '">全部执行</button><button type="button" data-round-scope="1" class="' + (state.roundFilters.attention ? 'active' : '') + '" aria-pressed="' + !!state.roundFilters.attention + '">需关注</button></div>' +
      '<select id="roundScope" aria-label="关注范围" hidden>' + opts([["", "全部执行"], ["1", "需关注：非成功或被踩"]], state.roundFilters.attention || "") + '</select>' +
      '<select class="kb-select" id="roundOp" title="发起方式">' + opts(opOpts, op) + "</select>" +
      '<select class="kb-select" id="roundRoute" title="Route">' + opts(routeOpts, route) + "</select>";
  }

  function bindRoundFilters() {
    els.main.querySelectorAll('[data-round-scope]').forEach(function (btn) { btn.onclick = function () {
      document.getElementById('roundScope').value = btn.dataset.roundScope;
      document.getElementById('roundScope').onchange();
    }; });
    ["roundScope", "roundOp", "roundRoute"].forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      el.onchange = function () {
        state.roundFilters.op_type = document.getElementById("roundOp").value;
        state.roundFilters.route = document.getElementById("roundRoute").value;
        state.roundFilters.attention = document.getElementById("roundScope").value;
        state.qaList = null;
        state.qaId = "";
        pageQa();
      };
    });
  }

  function roundListMark(r) {
    if (r.exec_state === "failed") return badge("执行失败", "danger");
    if (r.msg_save === "failed") return badge("未保存", "danger");
    if (r.check_status === "fail" || r.check_status === "error") return badge("检查未通过", "warn");
    const tone = r.status === "success" ? feedbackTone(r) : statusTone(r.status);
    const label = r.status === "success" ? feedbackLabel(r) : statusLabel(r.status);
    const op = r.op_type === "refresh" ? badge("刷新", "muted") : r.op_type === "send" ? badge("发送", "muted") : "";
    return op + " " + badge(label, tone);
  }

  function usageNumber(value) {
    return Number.isInteger(value) && value >= 0 ? String(value) : '未知';
  }

  function usageValues(usage) {
    usage = usage || {};
    return '<div class="kb-usage-values"><span>输入 ' + usageNumber(usage.input_tokens) +
      '</span><span>输出 ' + usageNumber(usage.output_tokens) + '</span><span>总 ' + usageNumber(usage.total_tokens) + '</span></div>';
  }

  const USAGE_STAGES = {router:'路由',task_prep:'任务准备',rewrite:'改写',generate:'生成',check:'检查',repair:'修正',
    recall:'历史追溯',smalltalk:'闲聊',clarify:'澄清',restate:'重述'};
  const USAGE_STATES = {succeeded:'请求成功',failed:'请求失败',timed_out:'请求超时',cancelled:'请求取消'};
  const USAGE_MISSING = {usage_missing:'供应商未返回该字段',timeout:'超时前未取得',cancelled:'取消前未取得',
    http_error:'失败响应未提供完整统计',invalid_usage:'供应商统计字段无效',request_error:'请求失败前未取得'};

  function usageCallHtml(r) {
    const tasks = r.task_ids || [];
    const shared = tasks.length > 1;
    const preparation = r.relation === 'execution_preparation';
    const rows = [
      '供应商响应模型：' + (r.response_model || '未知') + '；请求模型：' + (r.requested_model || '未知'),
      '服务任务：' + (tasks.join('、') || '执行共同步骤') + (preparation ? '；准备阶段共享，不代表任务已执行' : ''),
      '供应商请求身份：' + (r.provider_request_id || '未提供'),
      'Prompt 身份：' + (r.prompt_sha256 || '未知') + '；Schema：' + (r.schema || '未知'),
      '开始：' + (r.started_at || '未知') + '；结束：' + (r.ended_at || '未知'),
      '形式：' + (r.stream ? '流式' : '普通') + (r.stream ? '；结束标记：' + (r.stream_done ? '已收到' : '未收到或未知') : ''),
    ];
    if (r.missing_reason) rows.push('缺失原因：' + (USAGE_MISSING[r.missing_reason] || r.missing_reason));
    const d = r.details || {};
    const cached = [];
    if (d.prompt_cache_hit_tokens != null) cached.push('命中 ' + usageNumber(d.prompt_cache_hit_tokens));
    if (d.prompt_cache_miss_tokens != null) cached.push('未命中 ' + usageNumber(d.prompt_cache_miss_tokens));
    if (d.prompt_tokens_details && d.prompt_tokens_details.cached_tokens != null) cached.push('cached ' + usageNumber(d.prompt_tokens_details.cached_tokens));
    if (cached.length) rows.push('供应商输入缓存分项（已包含在输入量，不再相加）：' + cached.join('；'));
    return '<details class="kb-usage-call" data-usage-request="' + escapeHtml(r.request_id || '') + '"><summary>' +
      escapeHtml((USAGE_STATES[r.state] || '请求状态未知') + ' · ' + (r.request_id || '身份未知')) + '</summary>' +
      '<p class="kb-muted">' + (shared ? '整次共享用量；不是本子问题独占量。' : '本次供应商实际用量。') + '</p>' +
      usageValues(r.usage) + rows.map(x=>'<p>' + escapeHtml(x) + '</p>').join('') + '</details>';
  }

  function usageStepsHtml(requests) {
    const groups = new Map();
    requests.forEach(r=>{
      const id=r.step_id || 'unknown';
      if (!groups.has(id)) groups.set(id,[]);
      groups.get(id).push(r);
    });
    return Array.from(groups,([id,calls])=>'<details class="kb-usage-step"><summary>' +
      escapeHtml((USAGE_STAGES[calls[0].stage] || calls[0].stage || '步骤未知') + ' · ' + id + ' · ' + calls.length + ' 次已记录请求') +
      '</summary>' + calls.map(usageCallHtml).join('') + '</details>').join('');
  }

  function canUsageDrill(domain) {
    return domain === 'test' ? hasPerm('Prompt调试') && hasPerm('Prompt查看') && hasPerm('配置查看') : hasPerm('问答明细');
  }

  function usageSummaryHtml(usage,title,error) {
    let html='<div class="kb-block kb-usage"><h3>'+escapeHtml(title)+'</h3>';
    if (error) return html+'<p class="kb-err">'+escapeHtml(error)+'</p></div>';
    if (!usage) return html+'<p class="kb-muted">实际用量未记录，不能视为完整0。</p></div>';
    html+='<p>已知小计 · '+(usage.complete ? '已记录范围完整' : '覆盖不完整')+'</p>'+usageValues(usage.known_subtotal);
    html+='<p>单位：供应商实际 token；已记录真实请求 '+usageNumber(usage.request_count)+'；未知执行 '+usageNumber(usage.unknown_execution_count)+'；不完整执行 '+usageNumber(usage.incomplete_execution_count)+'</p>';
    if (!usage.complete) html+='<p class="kb-muted">已知值是可观察下限，缺失字段保持未知。</p>';
    if (usage.status === 'no_data') html+='<p class="kb-muted">原范围没有来源执行。</p>';
    return html+'<p class="kb-muted">共享请求计一次，真实重发分别计量；缓存分项已含在输入量内。模型/工具次数、耗时与估算另列。</p></div>';
  }

  async function openUsageExecutions(box,query,origin) {
    if (!box || !query) return;
    const area=state.area, owner=state.qaId, token={};state.usageView=token;
    const back='<div class="kb-pad"><button class="kb-btn" type="button" id="usageSourceBack">← 返回'+(origin.kind==='conv' ? '会话' : '总览')+'</button> <button class="kb-btn" type="button" id="usageReread">重新读取原范围</button></div>';
    const current=()=>box.isConnected && state.area===area && state.qaId===owner && state.usageView===token;
    function bindSource() {
      document.getElementById('usageSourceBack').onclick=()=>{
        state.usageView=null;
        if (origin.kind==='conv') return paintConvDetail(box,origin.id,{preserveSelection:true,cutoff:query.cutoff});
        state.ovFrozenQuery=Object.assign({},query);return pageOverview();
      };
      document.getElementById('usageReread').onclick=()=>openUsageExecutions(box,query,origin);
    }
    box.innerHTML=back+'<div class="kb-pad"><p class="kb-muted">加载实际用量…</p></div>';bindSource();
    try {
      if (!canUsageDrill(query.domain)) throw new Error('没有该数据域的用量下钻权限');
      const path=query.domain==='test' ? '/admin/test-runs/usage' : '/rounds/usage';
      const data=await api(path+qs(query));
      if (!current()) return;
      const executions=data.executions || [];
      let html=back+'<div class="kb-pad"><h3>实际用量来源执行</h3><p class="kb-muted">'+escapeHtml(query.domain==='test' ? '测试域' : '生产域')+' · '+escapeHtml(query.since || '全部历史')+' ～ '+escapeHtml(query.until || '截止')+' · 数据截止 '+escapeHtml(query.cutoff || '未知')+'（UTC）</p>'+usageSummaryHtml(data,'同口径实际用量');
      html+=executions.map((ex,i)=>'<div class="kb-block kb-usage"><button class="kb-link kb-mono" type="button" data-usage-exec="'+i+'">'+escapeHtml(ex.exec_id)+'</button><p>'+escapeHtml(ex.exec_state || '状态未知')+' · '+(ex.assistant_msg_id ? '已保存回答' : '没有已保存回答')+' · '+(ex.complete ? '已记录范围完整' : '覆盖不完整')+'</p>'+usageValues(ex.known_subtotal)+'</div>').join('');
      box.innerHTML=html+'</div>';bindSource();
      box.querySelectorAll('[data-usage-exec]').forEach(btn=>{btn.onclick=async()=>{
        const ex=executions[Number(btn.getAttribute('data-usage-exec'))];if (!ex) return;
        const targetToken={};state.usageView=targetToken;
        const targetCurrent=()=>box.isConnected && state.area===area && state.qaId===owner && state.usageView===targetToken;
        const returnList='<div class="kb-pad"><button class="kb-btn" type="button" id="usageExecutionBack">← 返回用量执行列表</button></div>';
        function bindList(){document.getElementById('usageExecutionBack').onclick=()=>openUsageExecutions(box,query,origin);}
        box.innerHTML=returnList+'<div class="kb-pad"><p class="kb-muted">加载执行 '+escapeHtml(ex.exec_id)+'…</p></div>';bindList();
        try {
          const full=await api((query.domain==='test' ? '/admin/test-runs/' : '/rounds/')+encodeURIComponent(query.domain==='test' ? ex.test_run_id : ex.exec_id));
          if (!targetCurrent()) return;
          if (query.domain==='test') {
            if (full.id!==ex.test_run_id) throw new Error('目标测试关系不一致');
            const facts=full.execution_facts || full.result || {};
            box.innerHTML=returnList+'<div class="kb-pad"><h3>'+escapeHtml(full.id)+'</h3><p>'+escapeHtml(full.status)+'</p><pre class="kb-pre">'+escapeHtml(full.note || full.error || full.output || '')+'</pre>'+actualUsageHtml(Object.assign({},facts,{actual_usage:full.actual_usage}))+'</div>';
          } else {
            if (full.round_id!==ex.exec_id || (query.conv_id && full.conv_id!==query.conv_id)) throw new Error('目标执行关系不一致');
            box.innerHTML=returnList+detailFromRow(full,false);bindContextButtons(box,ex.exec_id,owner);
          }
          bindList();
        } catch(e) {
          if (!targetCurrent()) return;
          box.innerHTML=returnList+'<p class="kb-err" style="padding:16px">'+escapeHtml(e.message || '目标暂时无法读取')+'</p>';bindList();
        }
      };});
    } catch(e) {
      if (!current()) return;
      box.innerHTML=back+'<p class="kb-err" style="padding:16px">'+escapeHtml(e.message || '实际用量暂时无法读取')+'</p>';bindSource();
    }
  }

  function actualUsageHtml(row) {
    const usage = row.actual_usage;
    let html = '<div class="kb-block kb-usage"><h3>实际 LLM 用量</h3>';
    if (!usage) return html + '<p>旧版未记录；不能按调用次数推算 token。</p></div>';
    html += '<p><strong>执行已知小计 · ' + (usage.complete ? '已记录范围完整' : '覆盖不完整') + '</strong></p>' + usageValues(usage.known_subtotal);
    html += '<p class="kb-muted">仅累计供应商实际 token；共享请求在执行总量中计一次。缓存分项、估算和工具调用次数分开。</p>';
    html += '<p>已记录真实请求：' + usageNumber(usage.request_count) + '；未知执行：' + usageNumber(usage.unknown_execution_count) +
      '；不完整执行：' + usageNumber(usage.incomplete_execution_count) + '</p>';
    if (!usage.complete) html += '<p class="kb-muted">已知小计是可观察下限，缺失字段显示未知；不能视为完整总量。</p>';
    const binding = row.config_binding;
    if (binding) {
      html += '<details class="kb-usage-binding"><summary>本次受理配置 · ' + escapeHtml(binding.package_id || '包身份未知') + '</summary>' +
        '<p>整包身份：' + escapeHtml(binding.package_sha256 || '未知') + '</p>' +
        '<p>候选修订：' + escapeHtml(binding.draft_rev == null ? '正式包或未记录' : String(binding.draft_rev)) + '</p>' +
        Object.entries(binding.prompt_sha256 || {}).map(([slot,hash])=>'<p>' + escapeHtml(USAGE_STAGES[slot] || slot) + ' Prompt：' + escapeHtml(hash) + '</p>').join('') +
        Object.entries(binding.schemas || {}).map(([slot,ver])=>'<p>' + escapeHtml(USAGE_STAGES[slot] || slot) + ' Schema：' + escapeHtml(ver) + '</p>').join('') +
        '<p class="kb-muted">身份来自本次受理记录，后来发布不回填；此处不展示 Prompt 正文。</p></details>';
    } else html += '<p>本次受理配置：旧版未记录，不按当前配置回填。</p>';
    const requests = usage.requests || [];
    const ids = Array.from(new Set(requests.flatMap(r=>r.task_ids || [])));
    const facts = row.task_check || {};
    const tasks = ((facts.final || facts.initial || {}).tasks || []);
    ids.forEach(id=>{
      const task=tasks.find(t=>t.task_id===id);
      html += '<details class="kb-usage-task"><summary>子问题 ' + escapeHtml(id + (task && task.goal ? ' · ' + task.goal : '')) + '</summary>' +
        usageStepsHtml(requests.filter(r=>(r.task_ids || []).includes(id))) + '</details>';
    });
    const common=requests.filter(r=>!(r.task_ids || []).length);
    if (common.length) html += '<details class="kb-usage-task"><summary>执行共同步骤</summary>' + usageStepsHtml(common) + '</details>';
    if (!requests.length) html += '<p>' + (usage.complete ? '本次已记录范围内未派发 LLM 请求。' : '未取得可靠调用记录，不能推定没有请求。') + '</p>';
    html += '<p class="kb-muted">展开仅查看已保存事实；仅列有真实 LLM 请求的步骤，其他工具次数见预算与异常。</p></div>';
    return html;
  }

  function detailFromRow(row, brief) {
    const head = '<div class="kb-pad"><p class="kb-mono" style="color:var(--accent)">' + escapeHtml(row.round_id || "") +
      "</p><p class=\"kb-muted\">" + escapeHtml(accountName(row)) + " · " +
      escapeHtml(row.created_at ? fmtTime(row.created_at, listTz()) + "（" + listTz() + "）" : "") +
      "</p><p>" + roundListMark(row) + " " + badge(feedbackLabel(row), feedbackTone(row)) + "</p>";
    if (brief || !row.view || !row.view.groups) {
      const blocks = brief
        ? block("原句", row.original_query || "")
        : block("原句", row.original_query || "") + block("改写句", row.rewrite_query || "") + block("回答", row.answer || "");
      return head + blocks + "</div>";
    }
    let body = "";
    if (row.view.legacy) body += '<p class="kb-muted">旧版未记录的字段保持空白说明，不按当前配置回填。</p>';
    (row.view.statuses || []).forEach(function (s) {
      body += badge(s.label + " " + s.text, "muted") + " ";
    });
    (row.view.groups || []).forEach(function (g) {
      const items = (g.items || []).map(function (it) {
        return "<p><strong>" + escapeHtml(it.label) + "</strong><br>" + escapeHtml(it.text).replace(/\n/g, "<br>") + "</p>";
      }).join("");
      body += '<div class="kb-block"><h3>' + escapeHtml(g.title) + "</h3>" + items + "</div>";
    });
    body += actualUsageHtml(row);
    const ids = row.view.context_message_ids || ((row.snapshot || {}).l1_msg_ids || []).reduce(function (acc, pair) {
      (pair || []).forEach(function (id) { if (id) acc.push(id); });
      return acc;
    }, []);
    if (ids.length && hasPerm("对话审计")) {
      body += '<div class="kb-block"><h3>历史正文</h3>' + ids.map(function (id) {
        return '<button type="button" class="kb-btn" data-ctx-msg="' + escapeHtml(id) + '">展开 ' +
          escapeHtml(id) + "</button> ";
      }).join("") + '<div id="ctxBody"></div></div>';
    } else if (ids.length) {
      body += '<p class="kb-muted">历史正文需对话审计权限。</p>';
    }
    return head + body + "</div>";
  }

  function bindContextButtons(box, roundId, ownerId) {
    ownerId = ownerId === undefined ? roundId : ownerId;
    box.querySelectorAll("[data-ctx-msg]").forEach(function (btn) {
      btn.onclick = async function () {
        if (!hasPerm("对话审计")) return;
        const workspace = state.area;
        const slot = document.getElementById("ctxBody");
        const mid = btn.getAttribute("data-ctx-msg");
        if (!slot) return;
        slot.innerHTML = '<p class="kb-muted">读取中…</p>';
        try {
          const data = await api("/rounds/" + encodeURIComponent(roundId) + "/context/" + encodeURIComponent(mid));
          if (state.qaId !== ownerId || state.area !== workspace || document.getElementById("ctxBody") !== slot) return;
          slot.innerHTML = '<pre class="kb-pre">' + escapeHtml((data.message && data.message.content) || "") + "</pre>";
        } catch (e) {
          if (state.qaId !== ownerId || state.area !== workspace || document.getElementById("ctxBody") !== slot) return;
          slot.innerHTML = '<p class="kb-err">' + escapeHtml(e.message || "没有权限查看历史正文") + "</p>";
        }
      };
    });
  }

  function block(title, text) {
    return '<div class="kb-block"><h3>' + escapeHtml(title) + '</h3><pre class="kb-pre">' + escapeHtml(text) + "</pre></div>";
  }

  /* ---------- 反馈（A16）：按回答版本只读查看用户赞踩，本节不发任何写请求 ---------- */
  function fbParams(extra) {
    return Object.assign({ value: state.fbFilters.value, account: state.fbFilters.account, handled:state.fbFilters.handled || "", page_size: 50 }, extra || {});
  }

  async function loadFbList() {
    const params = fbParams();
    const key = JSON.stringify(params);
    if (state.fbList && state.fbList.key === key) return state.fbList;
    const data = await api("/admin/feedback" + qs(params));
    state.fbList = { key: key, items: data.items || [], next: data.next_cursor, more: !!data.has_more, meta: data };
    return state.fbList;
  }

  async function loadMoreFb() {
    const list = state.fbList;
    if (!list || !list.next) return;
    const btn = document.getElementById("qaMore");
    if (btn) btn.disabled = true;
    try {
      const data = await api("/admin/feedback" + qs(fbParams({ cursor: list.next })));
      if (state.fbList !== list) return;
      list.items = list.items.concat(data.items || []);
      list.next = data.next_cursor;
      list.more = !!data.has_more;
      state.qaItems = list.items;
      paintQaList({ keepDetail: true });
    } catch (e) {
      if (btn) {
        btn.disabled = false;
        btn.insertAdjacentHTML("afterend", listError(e));
      }
    }
  }

  function fbFiltersHtml() {
    return '<select class="kb-select" id="fbValue" title="反馈值">' + [['down','被踩'],['up','被赞'],['all','全部有反馈']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === state.fbFilters.value ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select><select class="kb-select" id="fbHandled" title="问题处理状态">' + [['','全部处理状态'],['no','未关联问题'],['open','未处理'],['doing','处理中'],['closed','已关闭']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === (state.fbFilters.handled || '') ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
  }

  function bindFbFilters() {
    [['fbValue','value'],['fbHandled','handled']].forEach(function (item) { const sel=document.getElementById(item[0]); if (sel) sel.onchange=function () { state.fbFilters[item[1]]=sel.value; state.qaId=''; pageQa(); }; });
  }

  function fbVersionBadge(r) {
    if (r.legacy) return badge("旧版轮次", "muted");
    if (r.version_no == null) return badge("版本不可确定", "muted");
    return badge("v" + r.version_no + (r.is_current ? "（当前）" : "（旧版）"), r.is_current ? "ok" : "warn");
  }

  function fbRowHtml(r, picked, tz) {
    return '<button type="button" class="kb-qa-row' + picked + '" data-pick="' + escapeHtml(r.exec_id) + '">' +
      '<span class="kb-qa-meta"><span class="kb-mono kb-ellipsis">' + escapeHtml(fmtTime(r.feedback_at, tz)) + "</span>" +
      '<span class="kb-who">' + escapeHtml(accountName(r)) + "</span></span>" +
      '<span class="kb-qa-line"><span class="kb-ellipsis">' + escapeHtml(r.original_query || r.excerpt || "") + "</span>" +
      badge(feedbackLabel(r), feedbackTone(r)) + " " + fbVersionBadge(r) + (r.issue_status ? ' ' + badge('问题 · ' + r.issue_status,'muted') : '') + "</span></button>";
  }

  async function paintFbDetail(box, id) {
    box.innerHTML = '<div class="kb-pad"><p class="kb-muted">加载详情…</p></div>';
    try {
      const d = await api("/admin/feedback/" + encodeURIComponent(id));
      if (state.qaId !== id || state.qaSeg !== "down") return;
      const tz = d.tz || DEFAULT_TZ;
      const execLink = hasPerm("问答明细")
        ? '<button type="button" class="kb-link kb-mono" data-fb-exec="' + escapeHtml(d.exec_id) + '">' + escapeHtml(d.exec_id) + "</button>"
        : escapeHtml(d.exec_id);
      const convLink = d.conv_id && hasPerm("对话审计")
        ? '<button type="button" class="kb-link kb-mono" data-fb-conv="' + escapeHtml(d.conv_id) + '">' + escapeHtml(d.conv_id) + "</button>"
        : escapeHtml(d.conv_id || "—");
      let notes = "";
      if (d.legacy_note) notes += listState("partial", d.legacy_note);
      if (d.stale_note) notes += listState("partial", d.stale_note);
      box.innerHTML = '<div class="kb-detail-toolbar"><h3>反馈详情</h3>' +
        (hasPerm("问题处理") ? '<div class="kb-actions"><button type="button" class="kb-btn" id="kb-fb-issue">记为问题</button></div>' : '') + '</div><div class="kb-pad">' +
        "<p>" + badge(feedbackLabel(d), feedbackTone(d)) + " " + fbVersionBadge(d) + "</p>" + notes +
        kv("反馈时间", escapeHtml(d.feedback_at ? fmtTime(d.feedback_at, tz) : "—")) +
        kv("账号", escapeHtml(accountName(d))) +
        kv("对应执行", execLink) +
        kv("会话", convLink) +
        kv("逻辑回合", escapeHtml(d.logical_round_id || "—")) +
        kv("Route", escapeHtml(d.route || "未记录")) +
        kv("回复生成时间", escapeHtml(d.reply_created_at ? fmtTime(d.reply_created_at, tz) : "—")) +
        block("问题", d.question || "") +
        block("被评价的回答", d.rated_content || "") +
        '<p class="kb-muted kb-list-note">只读：管理员不能创建、撤销或更正用户评价。时间：' + escapeHtml(tz) + "</p></div>";
      box.querySelectorAll("[data-fb-exec]").forEach(function (btn) {
        btn.onclick = function () {
          state.qaSeg = "rounds";
          state.qaId = btn.getAttribute("data-fb-exec");
          state.qaQ = "";
          pageQa();
        };
      });
      box.querySelectorAll("[data-fb-conv]").forEach(function (btn) {
        btn.onclick = function () {
          state.qaSeg = "convs";
          state.convFilters = { q: "", account: "", visibility: "", cleared: "", state: "" };
          state.convList = null;
          state.qaId = btn.getAttribute("data-fb-conv");
          pageQa();
        };
      });
      const issueBtn = box.querySelector("#kb-fb-issue");
      if (issueBtn) bindFeedbackIssue(issueBtn, d);
    } catch (e) {
      box.innerHTML = '<p class="kb-err" style="padding:16px">' + escapeHtml(e.message) + "</p>";
    }
  }

  /* ---------- 会话（A05）：查阅只读。实际删除是超管单独按钮，不走用户删除 ---------- */
  const CONV_STATE_LABEL = { idle: "可继续", busy: "执行忙碌", blocked: "消息保存阻塞", inaccessible: "不可访问" };
  const CONV_STATE_TONE = { idle: "ok", busy: "warn", blocked: "danger", inaccessible: "muted" };
  const COMPLETENESS_LABEL = { complete: "完整", partial: "中断片段", error_notice: "技术错误提示" };

  function convStateBadge(inter) {
    const st = inter && inter.state;
    return badge(CONV_STATE_LABEL[st] || "未知", CONV_STATE_TONE[st] || "muted");
  }

  function convParams(extra) {
    const f = state.convFilters;
    return Object.assign({
      q: f.q, account: f.account, visibility: f.visibility, cleared: f.cleared, state: f.state, page_size: 50
    }, extra || {});
  }

  async function loadConvList() {
    const params = convParams();
    const key = JSON.stringify(params);
    if (state.convList && state.convList.key === key) return state.convList;
    const data = await api("/admin/conversations" + qs(params));
    state.convList = { key: key, items: data.items || [], next: data.next_cursor, more: !!data.has_more, meta: data };
    return state.convList;
  }

  async function loadMoreConvs() {
    const list = state.convList;
    if (!list || !list.next) return;
    const btn = document.getElementById("qaMore");
    if (btn) btn.disabled = true;
    try {
      const data = await api("/admin/conversations" + qs(convParams({ cursor: list.next })));
      if (state.convList !== list) return;
      list.items = list.items.concat(data.items || []);
      list.next = data.next_cursor;
      list.more = !!data.has_more;
      state.qaItems = list.items;
      paintQaList({ keepDetail: true });
    } catch (e) {
      if (btn) {
        btn.disabled = false;
        btn.insertAdjacentHTML("afterend", listError(e));
      }
    }
  }

  function convSelect(name, label, options) {
    const cur = state.convFilters[name] || "";
    return '<select class="kb-select" data-conv-filter="' + name + '" title="' + escapeHtml(label) + '">' +
      '<option value="">' + escapeHtml(label) + "：全部</option>" +
      options.map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === cur ? " selected" : "") + ">" + escapeHtml(o[1]) + "</option>";
      }).join("") + "</select>";
  }

  function convFiltersHtml() {
    return '<input id="convAccount" class="kb-search kb-search-sm" placeholder="账号（回车）" value="' +
      escapeHtml(state.convFilters.account) + '">' +
      convSelect("visibility", "可见性", [["visible", "用户可见"], ["hidden", "用户侧已移除"]]) +
      convSelect("cleared", "清空", [["yes", "发生过清空"], ["no", "未清空"]]) +
      convSelect("state", "交互状态", [["idle", "可继续"], ["busy", "执行忙碌"], ["blocked", "消息保存阻塞"], ["inaccessible", "不可访问"]]);
  }

  function bindConvFilters() {
    els.main.querySelectorAll("[data-conv-filter]").forEach(function (sel) {
      sel.onchange = function () {
        state.convFilters[sel.getAttribute("data-conv-filter")] = sel.value;
        state.qaId = "";
        pageQa();
      };
    });
    const acc = document.getElementById("convAccount");
    if (acc) {
      acc.onkeydown = function (ev) {
        if (ev.key !== "Enter") return;
        state.convFilters.account = ev.target.value.trim();
        state.qaId = "";
        pageQa();
      };
    }
  }

  function convRowHtml(r, picked, tz) {
    const marks = [];
    if (r.visibility === "hidden") marks.push(badge("用户侧已移除", "muted"));
    if (r.cleared) marks.push(badge("清空 " + (r.clear_count || 1) + " 次", "warn"));
    if (r.legacy) marks.push(badge("旧会话", "muted"));
    if (r.interaction && r.interaction.state && r.interaction.state !== "idle") marks.push(convStateBadge(r.interaction));
    const hit = (r.hits || [])[0];
    const hitLine = hit
      ? '<span class="kb-qa-line kb-muted"><span class="kb-ellipsis">' +
        escapeHtml((hit.role === "user" ? "问" : "答 v" + (hit.version_no || "?")) + "：" + hit.excerpt) + "</span></span>"
      : "";
    return '<button type="button" class="kb-qa-row' + picked + '" data-pick="' + escapeHtml(r.id) + '">' +
      '<span class="kb-qa-meta"><span class="kb-mono kb-ellipsis">' + escapeHtml(fmtTime(r.updated_at, tz)) + "</span>" +
      '<span class="kb-who">' + escapeHtml(accountName(r)) + "</span></span>" +
      '<span class="kb-qa-line"><span class="kb-ellipsis">' + escapeHtml(r.title || "—") + "</span>" + marks.join(" ") + "</span>" +
      hitLine + "</button>";
  }

  async function paintConvDetail(box, id, opts) {
    const token = {}, area = state.area;
    state.convLoadToken = token;
    state.convExecView = null;
    state.usageView = null;
    box.innerHTML = '<div class="kb-pad"><p class="kb-muted">加载详情…</p></div>';
    try {
      const query = opts && opts.cutoff ? '?'+new URLSearchParams({cutoff:opts.cutoff}).toString() : '';
      const d = await api("/admin/conversations/" + encodeURIComponent(id)+query);
      if (!box.isConnected || state.area !== area || state.qaId !== id || state.qaSeg !== "convs" || state.convLoadToken !== token) return;
      if (!(opts && opts.preserveSelection) && (!state.convDetail || state.convDetail.id !== id)) state.convVerPick = {};
      state.convDetail = d;
      state.purgeAsk = "";
      renderConvDetail(box);
    } catch (e) {
      if (!box.isConnected || state.area !== area || state.qaId !== id || state.qaSeg !== "convs" || state.convLoadToken !== token) return;
      box.innerHTML = '<p class="kb-err" style="padding:16px">' + escapeHtml(e.message) + "</p>";
    }
  }

  async function openConvExecution(box, eid, origin) {
    if (!hasPerm('问答明细')) return;
    const token = {convId:origin.id,execId:eid}, area = state.area;
    state.convExecView = token;
    const back = '<div class="kb-pad"><button class="kb-btn" type="button" id="convExecBack">← 返回会话</button></div>';
    function bindBack() {
      const button = document.getElementById('convExecBack');
      if (button) button.onclick = () => paintConvDetail(box,origin.id,{preserveSelection:true,cutoff:origin.usage_cutoff});
    }
    function current() {return box.isConnected && state.area === area && state.qaId === origin.id && state.qaSeg === 'convs' && state.convExecView === token;}
    box.innerHTML = back+'<div class="kb-pad"><p class="kb-muted">加载执行 '+escapeHtml(eid)+'…</p></div>';
    bindBack();
    try {
      const full = await api('/rounds/'+encodeURIComponent(eid));
      if (!current()) return;
      if (full.round_id !== eid || full.conv_id !== origin.id) throw new Error('目标执行关系不一致，未替换为其他记录');
      box.innerHTML = back+detailFromRow(full,false);
      bindBack();
      bindContextButtons(box,eid,origin.id);
    } catch(e) {
      if (!current()) return;
      box.innerHTML = back+'<p class="kb-err" style="padding:16px">'+escapeHtml(e.message || '执行暂时无法读取')+'</p>';
      bindBack();
    }
  }

  function kv(label, value) {
    return '<div class="kb-kv"><b>' + escapeHtml(label) + "</b><span>" + value + "</span></div>";
  }

  function convVersionHtml(g, v, tz) {
    const versions = g.versions || [];
    const current = versions.find(function (item) { return item.msg_id === g.current_msg_id; }) ||
      versions.find(function (item) { return item.is_current; });
    const isCurrent = current ? current.msg_id === v.msg_id : !!v.is_current;
    const versionNo = escapeHtml(String(v.version_no || "?"));
    const execBtn = v.exec_id && hasPerm("问答明细")
      ? '<button type="button" class="kb-link kb-mono" data-conv-exec="' + escapeHtml(v.exec_id) + '">' + escapeHtml(v.exec_id) + "</button>"
      : '<span class="kb-mono">' + escapeHtml(v.exec_id || "—") + "</span>";
    const fb = v.exec_known ? feedbackLabel(v) : "反馈未知";
    const status = isCurrent
      ? '<span class="kb-conv-answer-current">当前采用 · v' + versionNo + '</span>'
      : '<span class="kb-conv-answer-history">正在查看历史版本 v' + versionNo + '</span>' +
        (current ? badge('当前采用 v' + (current.version_no || '?'), 'ok') : badge('当前采用版本未知', 'warn'));
    const tabs = versions.length > 1
      ? '<nav class="kb-conv-tabs" aria-label="回答版本">' + versions.map(function (item) {
          const selected = item.msg_id === v.msg_id;
          const adopted = current ? current.msg_id === item.msg_id : !!item.is_current;
          return '<button type="button" data-conv-ver="' + escapeHtml(g.round_id) + '" data-msg="' + escapeHtml(item.msg_id) + '"' +
            ' aria-pressed="' + selected + '"' + (selected ? ' class="active"' : '') + '>v' + escapeHtml(String(item.version_no || "?")) +
            (adopted ? '（当前采用）' : selected ? '（正在查看）' : '') + '</button>';
        }).join('') + '</nav>'
      : '';
    const original = v.content || '';
    const rendered = window.KBMarkdown ? window.KBMarkdown.parse(original, {safeText:true}) : '<pre class="kb-pre">' + escapeHtml(original) + '</pre>';
    return '<section class="kb-conv-answer ' + (isCurrent ? 'is-current' : 'is-history') + '" aria-label="回答正文">' +
      '<div class="kb-conv-answer-head"><h5>回答正文</h5><div class="kb-conv-answer-status">' + status + '</div></div>' +
      '<div class="kb-conv-answer-meta">' +
      badge('回答完整性：' + (COMPLETENESS_LABEL[v.completeness] || v.completeness || '未知'), v.completeness === 'complete' ? 'ok' : 'warn') +
      badge(fb, v.exec_known ? feedbackTone(v) : 'muted') +
      '<span>保存时间 ' + escapeHtml(fmtTime(v.created_at, tz)) + '</span><span>执行 ' + execBtn + '</span>' +
      '<span class="kb-mono">回答消息 ' + escapeHtml(v.msg_id || '—') + '</span></div>' + tabs +
      '<div class="kb-conv-answer-body">' + rendered + '</div>' +
      '<details class="kb-conv-raw"><summary>查看原始文本</summary><pre class="kb-pre">' + escapeHtml(original) + '</pre></details></section>';
  }

  function convRoundHtml(g, tz, ordinal) {
    const vs = g.versions || [];
    const shown = vs.find(function (v) { return v.msg_id === state.convVerPick[g.round_id]; }) ||
      vs.find(function (v) { return v.msg_id === g.current_msg_id; }) || vs.find(function (v) { return v.is_current; }) || vs[vs.length - 1];
    const number = Number.isInteger(ordinal) && ordinal > 0 ? ordinal : 1;
    let refs = "";
    if (g.refs_old_versions && g.refs_old_versions.length) {
      refs = '<p class="kb-muted">本回合当时引用的旧版本：' + g.refs_old_versions.map(function (r) {
        return "v" + escapeHtml(String(r.version_no || "?")) + "（" + escapeHtml(r.round_id) + "）";
      }).join("、") + "</p>";
    } else if (g.user && !g.refs_known) {
      refs = '<p class="kb-muted">当时引用的版本：不可确定</p>';
    }
    const user = g.user
      ? '<p class="kb-conv-message-meta">问 · <span class="kb-mono">' + escapeHtml(g.user.msg_id) + "</span> · " +
        escapeHtml(fmtTime(g.user.created_at, tz)) + '</p><pre class="kb-pre">' + escapeHtml(g.user.content) + "</pre>"
      : '<p class="kb-conv-empty">本回合没有 User 记录</p>';
    let usage = '<section class="kb-conv-round-usage"><h5>本回合用量 · Token</h5>';
    if (g.actual_usage) {
      usage += '<p>问句已知小计 · '+(g.actual_usage.complete ? '已记录范围完整' : '覆盖不完整')+'</p>'+usageValues(g.actual_usage.known_subtotal);
      usage += '<p class="kb-muted">包含成功、失败、取消及未保存回答的真实执行；共享请求只计一次，真实重发分别计量。</p>';
    } else usage += '<p class="kb-muted">原问句执行关系未知或来源无法读取，不能从回答版本推断全部尝试或完整0。</p>';
    usage += '</section><section class="kb-conv-executions"><h5>执行记录</h5>';
    (g.executions || []).forEach(ex=>{
      const id=escapeHtml(ex.exec_id);
      const button=hasPerm('问答明细') ? '<button class="kb-link kb-mono" type="button" data-conv-exec="'+id+'">'+id+'</button>' : '<span class="kb-mono">'+id+'</span>';
      const detail = hasPerm('问答明细') ? '<button class="kb-link kb-conv-execution-detail" type="button" data-conv-exec="'+id+'">查看执行详情</button>' : '';
      usage += '<div class="kb-conv-execution"><div class="kb-conv-execution-head">'+button+'<span>'+escapeHtml(ex.exec_state || '状态未知')+'</span>'+badge(ex.assistant_msg_id ? '已保存回答' : '没有已保存回答', ex.assistant_msg_id ? 'ok' : 'warn')+badge(ex.complete ? '已记录范围完整' : '覆盖不完整', ex.complete ? 'muted' : 'warn')+detail+'</div>'+usageValues(ex.known_subtotal)+'</div>';
    });
    if (!(g.executions || []).length) usage += '<p class="kb-muted">'+(g.executions_known ? '当前范围没有执行记录。' : '原问句执行关系未知或来源无法读取。')+'</p>';
    if (!hasPerm('问答明细')) usage += '<p class="kb-muted">执行详情需问答明细权限。</p>';
    usage += '</section>';
    const answer = shown ? convVersionHtml(g, shown, tz) : '<section class="kb-conv-answer is-missing" aria-label="回答正文"><h5>回答正文</h5><p class="kb-conv-empty">没有已保存的回答</p></section>';
    return '<article class="kb-conv-round" aria-label="第 ' + number + ' 回合"><header class="kb-conv-round-head">' +
      '<span class="kb-conv-round-number" aria-hidden="true">' + String(number).padStart(2, '0') + '</span>' +
      '<div class="kb-conv-round-heading"><h4>第 ' + number + ' 回合</h4>' + (g.user ? '<time>' + escapeHtml(fmtTime(g.user.created_at, tz)) + '</time>' : '') + '</div>' +
      '<span class="kb-conv-round-id">回合 ' + escapeHtml(g.round_id) + '</span></header>' +
      '<section class="kb-conv-question"><h5>用户问句</h5>' + user + '</section>' + answer + usage +
      (refs ? '<section class="kb-conv-refs"><h5>历史引用说明</h5>' + refs + '</section>' : '') + '</article>';
  }

  function renderConvDetail(box) {
    const d = state.convDetail;
    if (!d) return;
    const tz = d.tz || DEFAULT_TZ;
    const inter = d.interaction || {};
    const stateText = convStateBadge(inter) +
      (inter.busy ? ' <span class="kb-mono">' + escapeHtml(inter.running_exec_id || "") + "</span>" : "") +
      (inter.save_blocked ? ' <span class="kb-mono">' + escapeHtml(inter.blocked_exec_id || "") + "</span>" : "");
    const visibility = d.visibility === "hidden" ? badge("用户侧已移除（仅管理查阅）", "muted") : badge("用户可见", "ok");
    const head = '<section class="kb-conv-overview" aria-label="会话概览">' +
      '<div class="kb-conv-heading"><h3>' + escapeHtml(d.title || "—") + '</h3>' + visibility + stateText + '</div>' +
      '<div class="kb-conv-summary"><span>' + escapeHtml(accountName(d)) + '</span><span>' + escapeHtml(d.round_count == null ? '回合数不可确定' : d.round_count + ' 个回合') + '</span><span>' + escapeHtml(tz) + '</span></div>' +
      '<div class="kb-conv-summary"><span>最近消息 ' + escapeHtml(d.last_message_at ? fmtTime(d.last_message_at, tz) : '—') + '</span><span>创建时间 ' + escapeHtml(fmtTime(d.created_at, tz)) + '</span></div></section>';
    const audit = '<section class="kb-conv-overview kb-conv-audit" aria-label="会话信息与总用量"><h4>会话信息与总用量</h4>' +
      '<div class="kb-conv-meta">' + kv('会话 ID', '<span class="kb-mono">' + escapeHtml(d.id) + '</span>') +
      kv("账号", escapeHtml(accountName(d)) + ' <span class="kb-mono">' + escapeHtml(d.account_id || "") + "</span>") +
      kv("创建时间", escapeHtml(fmtTime(d.created_at, tz))) +
      kv("最近消息时间", escapeHtml(d.last_message_at ? fmtTime(d.last_message_at, tz) : "—")) +
      kv("逻辑回合数", escapeHtml(d.round_count == null ? "不可确定" : String(d.round_count))) +
      kv("用户侧可见性", visibility) +
      kv("清空", escapeHtml(d.clear_count ? d.clear_count + " 次，最近 " + fmtTime(d.last_clear_at, tz) : "未发生")) +
      kv("当前交互状态", stateText) + '</div>' +
      '<p class="kb-muted kb-list-note">只读查阅：不改原话、不代评价、不改默认版本、不处理忙碌或阻塞。时间：' + escapeHtml(tz) + "</p>" +
      purgeBar(d) + '<div class="kb-conv-overview-usage"><p class="kb-muted">用量范围：全部源执行，按执行开始时间；数据截止 '+escapeHtml(fmtTime(d.usage_cutoff,tz))+'（'+escapeHtml(tz)+'）</p>'+usageSummaryHtml(d.actual_usage,'会话实际 LLM 用量',d.usage_error) +
      (hasPerm('问答明细') ? '<button class="kb-btn" type="button" id="convUsageDrill">查看会话用量执行</button>' : '<p class="kb-muted">会话用量下钻需问答明细权限。</p>') + '</div></section>';
    let body = "";
    if (d.usage_error) body += '<div class="kb-pad"><p class="kb-err">'+escapeHtml(d.usage_error)+'</p></div>';
    if (d.legacy_note) {
      body += '<div class="kb-pad">' + listState("partial", d.legacy_note) +
        (d.payload_messages || []).map(function (m) {
          return '<p class="kb-muted">' + escapeHtml(m.role === "user" ? "问" : "答") + '</p><pre class="kb-pre">' + escapeHtml(m.text) + "</pre>";
        }).join("") + "</div>";
    }
    const clears = d.clears || [];
    const rounds = d.rounds || [];
    const roundNumbers = new Map(rounds.map(function (g, i) { return [g.round_id, i + 1]; }));
    for (let i = 0; i <= clears.length; i += 1) {
      const part = rounds.filter(function (g) { return g.segment === i; });
      let label = "";
      if (i < clears.length) {
        label = "以下为第 " + (i + 1) + " 次清空前保留记录，仅管理查阅（清空于 " + fmtTime(clears[i].created_at, tz) + "）";
      } else if (clears.length) {
        label = "以下为最后一次清空之后，用户当前可见范围";
      }
      if (!part.length && !label) continue;
      body += '<div class="kb-pad kb-conv-seg">' + (label ? '<p class="kb-conv-divider">' + escapeHtml(label) + "</p>" : "") +
        (part.length ? part.map(function (g) { return convRoundHtml(g, tz, roundNumbers.get(g.round_id)); }).join("") : '<p class="kb-muted">这一段没有消息</p>') + "</div>";
    }
    if (!rounds.length && !d.legacy_note) body += '<div class="kb-pad">' + empty("这个会话还没有消息。") + "</div>";
    box.innerHTML = '<div class="kb-conv-detail">' + head + body + audit + '</div>';
    box.querySelectorAll("[data-conv-ver]").forEach(function (btn) {
      btn.onclick = function () {
        state.convVerPick[btn.getAttribute("data-conv-ver")] = btn.getAttribute("data-msg");
        renderConvDetail(box);
      };
    });
    box.querySelectorAll("[data-conv-exec]").forEach(function (btn) {
      btn.onclick = function () {
        return openConvExecution(box,btn.getAttribute("data-conv-exec"),d);
      };
    });
    const usageDrill=document.getElementById('convUsageDrill');
    if (usageDrill) usageDrill.onclick=()=>openUsageExecutions(box,d.usage_query,{kind:'conv',id:d.id});
    addInputDrill(box,d.id);
    bindPurge(box, d);
  }

  /* ---------- 实际删除（A06）：仅超管，二次确认；用户删除仍只隐藏 ---------- */
  function purgeBar(d) {
    if (!(state.me && state.me.is_super)) return "";
    if (state.purgeAsk === d.id) {
      return '<div class="kb-pad" style="padding-top:0"><p class="kb-muted">将删除本会话的消息、版本、执行记录和记忆索引，不可恢复。备份不在这次删除范围内。</p>' +
        '<p id="kb-purge-err" class="kb-err" hidden></p>' +
        '<button type="button" class="kb-btn danger" id="kb-purge-go">确认删除</button> ' +
        '<button type="button" class="kb-btn" id="kb-purge-cancel">取消</button></div>';
    }
    return '<div class="kb-pad" style="padding-top:0"><button type="button" class="kb-btn" id="kb-purge-ask">实际删除</button></div>';
  }

  function bindPurge(box, d) {
    const ask = box.querySelector("#kb-purge-ask");
    if (ask) ask.onclick = function () { state.purgeAsk = d.id; renderConvDetail(box); };
    const cancel = box.querySelector("#kb-purge-cancel");
    if (cancel) cancel.onclick = function () { state.purgeAsk = ""; renderConvDetail(box); };
    const go = box.querySelector("#kb-purge-go");
    if (!go) return;
    go.onclick = async function () {
      go.disabled = true;
      const err = box.querySelector("#kb-purge-err");
      try {
        const op = await api("/admin/conversations/" + encodeURIComponent(d.id) + "/purge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: d.id })
        });
        state.convDetail = null;
        state.purgeAsk = "";
        box.innerHTML = '<div class="kb-pad"><p>已删除。操作号 <span class="kb-mono">' + escapeHtml(op.id) +
          "</span>。备份不在这次删除范围内。</p></div>";
      } catch (e) {
        go.disabled = false;
        if (err) {
          err.hidden = false;
          err.textContent = e.message || "删除失败";
        }
      }
    };
  }

  /* ---------- 诊断（A18）：只观察、定位、跳转；唯一的写动作是「标记已查看」，不改任何业务状态 ---------- */
  const DIAG_STATUS = {
    ok: ["正常", "ok"], degraded: ["有异常", "warn"], down: ["不可用", "danger"],
    limited: ["观察受限", "warn"], unknown: ["未知", "muted"], not_connected: ["未接入", "muted"]
  };
  const DIAG_TYPE_LABEL = {
    user_save_fail: "User 保存失败",
    assistant_save_fail: "Assistant 首次保存失败",
    assistant_save_blocked: "Assistant 补写仍失败（会话保存阻塞）",
    retry_save_fail: "用户重试保存失败",
    runtime_insert_fail: "Runtime 写入失败",
    runtime_update_fail: "Runtime 不完整",
    audit_write_fail: "审计写入失败",
    retrieve_error: "知识检索异常",
    model_error: "模型调用异常"
  };

  function diagStatusBadge(st) {
    const s = DIAG_STATUS[st] || DIAG_STATUS.unknown;
    return badge(s[0], s[1]);
  }

  function diagSectionHtml() {
    return '<div class="kb-status-layout"><section class="kb-card kb-diag"><div class="kb-card-h"><span>依赖快照</span>' +
      '<button type="button" class="kb-link" id="diagReload">刷新快照</button></div>' +
      '<div id="diagSnap"><p class="kb-muted kb-pad">加载中…</p></div></section>' +
      '<section class="kb-card kb-diag-events"><div class="kb-card-h"><span>异常排查</span><span class="kb-muted">左侧选记录，右侧看详情</span></div>' +
      '<div class="kb-split kb-diag-split"><div id="diagList" class="kb-card" aria-label="异常记录"></div><div id="diagDetail" class="kb-card" aria-label="异常详情"></div></div></section></div>';
  }

  function diagCardHtml(it, tz) {
    const rows = [];
    if (it.db_ping != null) rows.push(it.db_ping ? "数据库可连通" : "数据库连接失败");
    if (it.qdrant_ready != null) rows.push("Qdrant " + (it.qdrant_ready ? "可达" : "不可达") + " / 索引" + (it.index_ready ? "就绪" : "未就绪") + " · " + it.chunk_count + " 块");
    if (it.keys) rows.push("DashScope " + it.keys.dashscope + " · DeepSeek " + it.keys.deepseek);
    if (it.recent) {
      rows.push("近 " + it.recent.window_hours + " 小时异常 " + it.recent.total +
        (it.recent.last_at ? "，最近 " + fmtTime(it.recent.last_at, tz) : ""));
    }
    if (it.integrity) rows.push("审计失败：读取 " + it.integrity.read_audit_failures + " · 结果 " +
      it.integrity.result_audit_failures + " · 阻断 " + it.integrity.blocked_high_risk);
    if (it.bound_version) rows.push("生效包 " + it.bound_version);
    return '<tr><th scope="row">' + escapeHtml(it.label) + '</th><td>' + diagStatusBadge(it.status) + '</td><td>' +
      rows.map(function (row) { return '<p>' + escapeHtml(row) + '</p>'; }).join('') +
      (!rows.length ? '<p class="kb-muted">' + escapeHtml(it.note || '暂无观测数据') + '</p>' : '') + '</td><td>' +
      '<details class="kb-diag-note"><summary>说明</summary>' + (it.impact ? '<p>' + escapeHtml(it.impact) + '</p>' : '') +
      '<p>' + escapeHtml(it.note || '') + '</p></details></td></tr>';
  }

  async function paintDiag() {
    const snap = document.getElementById("diagSnap");
    if (!snap) return;
    const token = {}; state.diagLoadToken = token;
    const reload = document.getElementById("diagReload");
    if (reload) reload.onclick = function () { state.diagSel = ""; paintDiag(); };
    try {
      const d = await api("/admin/diagnostics");
      if (!snap.isConnected || state.diagLoadToken !== token) return;
      const tz = d.tz || DEFAULT_TZ;
      const counts = {};
      (d.items || []).forEach(function (it) { counts[it.status] = (counts[it.status] || 0) + 1; });
      snap.innerHTML = (d.observation && d.observation.limited ? listState("partial", "诊断记录写入或读取失败，观察受限；无记录不等于零失败。") : "") +
        '<div class="kb-diag-summary">' + Object.keys(counts).map(function (st) {
          const s = DIAG_STATUS[st] || DIAG_STATUS.unknown; return badge(s[0] + ' ' + counts[st], s[1]);
        }).join('') + '</div><div class="kb-table-wrap"><table class="kb-table kb-diag-table"><thead><tr><th>组件</th><th>状态</th><th>当前观测</th><th>诊断说明</th></tr></thead><tbody>' +
        (d.items || []).map(function (it) { return diagCardHtml(it, tz); }).join("") + "</tbody></table></div>" +
        '<p class="kb-muted kb-list-note">检查于 ' + escapeHtml(fmtTime(d.checked_at, tz)) + "（" + escapeHtml(tz) +
        "）。打开本页只做数据库与 Qdrant 连通检查，不调用模型、不重建索引。</p>";
    } catch (e) {
      if (!snap.isConnected || state.diagLoadToken !== token) return;
      snap.innerHTML = listError(e);
    }
    if (snap.isConnected && state.diagLoadToken === token) await paintDiagList();
  }

  async function paintDiagList() {
    const box = document.getElementById("diagList");
    if (!box) return;
    box.innerHTML = listState("loading");
    try {
      const data = await api("/admin/diag-events" + qs({ page_size: 50 }));
      if (!box.isConnected) return;
      const tz = data.tz || DEFAULT_TZ;
      const items = data.items || [];
      state.diagItems = items;
      if (!state.diagSel && items.length) state.diagSel = items[0].id;
      box.innerHTML = tzNote(data) + coverageNote(data) + (items.length ? items.map(function (e) {
        return '<button type="button" class="kb-qa-row' + (e.id === state.diagSel ? " kb-pick" : "") + '" data-diag="' + escapeHtml(e.id) + '">' +
          '<span class="kb-qa-meta"><span class="kb-mono">' + escapeHtml(fmtTime(e.ts, tz)) + "</span>" +
          '<span class="kb-who">' + escapeHtml(e.module_label || e.module || "") + "</span></span>" +
          '<span class="kb-qa-line"><span class="kb-ellipsis">' + escapeHtml(DIAG_TYPE_LABEL[e.type] || e.type) + "</span>" +
          (e.acked ? badge("已查看", "muted") : badge("未查看", "warn")) + "</span></button>";
      }).join("") : listState("empty", "还没有观察到异常。"));
      box.querySelectorAll("[data-diag]").forEach(function (btn) {
        btn.onclick = function () {
          state.diagSel = btn.getAttribute("data-diag");
          paintDiagList();
        };
      });
    } catch (e) {
      box.innerHTML = listError(e);
    }
    await paintDiagDetail();
  }

  async function paintDiagDetail() {
    const box = document.getElementById("diagDetail");
    if (!box) return;
    const id = state.diagSel;
    if (!id) {
      box.innerHTML = empty("选一条异常查看。");
      return;
    }
    box.innerHTML = '<div class="kb-pad"><p class="kb-muted">加载详情…</p></div>';
    try {
      const d = await api("/admin/diag-events/" + encodeURIComponent(id));
      if (!box.isConnected || state.diagSel !== id) return;
      const tz = d.tz || DEFAULT_TZ;
      const cur = d.current || {};
      const rows = [
        kv("类型", escapeHtml(DIAG_TYPE_LABEL[d.type] || d.type)),
        kv("模块", escapeHtml(d.module_label || d.module || "")),
        kv("错误码", escapeHtml(d.code || "—")),
        kv("观察时间", escapeHtml(fmtTime(d.ts, tz)))
      ];
      if (d.conv_id) {
        rows.push(kv("会话", hasPerm("对话审计")
          ? '<button type="button" class="kb-link kb-mono" data-diag-conv="' + escapeHtml(d.conv_id) + '">' + escapeHtml(d.conv_id) + "</button>"
          : escapeHtml(d.conv_id)));
        const ci = cur.conversation;
        rows.push(kv("会话当前状态", ci ? convStateBadge(ci) : escapeHtml("未知/待核对")));
      }
      if (d.exec_id) {
        rows.push(kv("执行", hasPerm("问答明细")
          ? '<button type="button" class="kb-link kb-mono" data-diag-exec="' + escapeHtml(d.exec_id) + '">' + escapeHtml(d.exec_id) + "</button>"
          : escapeHtml(d.exec_id)));
        const ex = cur.exec;
        rows.push(kv("执行当前保存状态", escapeHtml(ex ? ("消息 " + (ex.msg_save || "未知") + " · Runtime " + (ex.runtime_save || "未知")) : "未知/待核对")));
      }
      if (d.retries_note) rows.push(kv("后端已做的补写", escapeHtml(d.retries_note)));
      rows.push(kv("查看记录", escapeHtml(d.acks.length ? d.acks.map(function (a) {
        return (a.actor_username || a.actor_id || "—") + " · " + fmtTime(a.ts, tz);
      }).join("；") : "还没人查看")));
      box.innerHTML = '<div class="kb-detail-toolbar"><h3>异常详情</h3><div class="kb-actions">' +
        '<button type="button" class="kb-btn" id="diagAck">标记已查看</button>' +
        (hasPerm("问题处理") ? '<button type="button" class="kb-btn" id="kb-diag-issue">记为问题</button>' : '') +
        '</div><p class="kb-action-note">已查看仅记录阅读；需要持续处理时，记为问题。</p></div>' +
        '<div class="kb-pad kb-diag-detail">' + rows.join("") +
        '<p class="kb-muted">' + escapeHtml(d.note || "") + "</p></div>";
      document.getElementById("diagAck").onclick = async function (ev) {
        ev.target.disabled = true;
        try {
          await api("/admin/diag-events/" + encodeURIComponent(id) + "/ack", { method: "POST" });
          setMsg("已记录查看；会话阻塞与执行状态不变");
          paintDiagList();
        } catch (e) {
          ev.target.disabled = false;
          setMsg(e.message, true);
        }
      };
      box.querySelectorAll("[data-diag-conv]").forEach(function (btn) {
        btn.onclick = function () {
          state.qaSeg = "convs";
          state.convFilters = { q: "", account: "", visibility: "", cleared: "", state: "" };
          state.convList = null;
          state.qaId = btn.getAttribute("data-diag-conv");
          gotoArea("qa");
        };
      });
      box.querySelectorAll("[data-diag-exec]").forEach(function (btn) {
        btn.onclick = function () {
          state.qaSeg = "rounds";
          state.qaId = btn.getAttribute("data-diag-exec");
          state.qaQ = "";
          gotoArea("qa");
        };
      });
      const diagIssue = document.getElementById("kb-diag-issue");
      if (diagIssue) {
        diagIssue.onclick = async function () {
          diagIssue.disabled = true;
          try {
            const row = await api("/admin/issues", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                title: ("异常 " + String(d.code || d.id || "")).slice(0, 80),
                source_type: "diag",
                source_id: d.id || "",
                conv_id: d.conv_id || "",
                category: "other"
              })
            });
            state.issueId = row.id;
            gotoArea("issues");
          } catch (e) {
            diagIssue.disabled = false;
            setMsg(e.message, true);
          }
        };
      }
    } catch (e) {
      box.innerHTML = '<p class="kb-err" style="padding:16px">' + escapeHtml(e.message) + "</p>";
    }
  }

  /* ---------- 配置、知识与记忆、运行状态：按工作区分别加载 ---------- */
  async function pageConfig() {
    els.main.innerHTML = pageHead("配置", "编辑草稿，完成测试后审阅发布。") + '<div id="indexBody"><p class="kb-muted">加载中…</p></div>';
    const body = document.getElementById("indexBody");
    try {
      const cfg = await api('/config');
      if (!body.isConnected) return;
      state.configView = cfg;
      body.innerHTML = configColumns(cfg);
      bindConfig();
    } catch (e) {
      if (body.isConnected) body.innerHTML = listError(e);
    }
  }

  async function pageKnowledge() {
    const tabs = [];
    if (hasPerm("知识源查看")) {
      tabs.push({id:"sources", label:"知识来源"}, {id:"memory", label:"对话记忆"});
    }
    if (hasPerm("知识源查看") || hasPerm("重建")) tabs.push({id:"tasks", label:"索引任务"});
    if (!tabs.some(function (t) { return t.id === state.knowledgeTab; })) state.knowledgeTab = tabs[0].id;
    els.main.innerHTML = pageHead("知识与记忆", "查看知识来源、对话记忆覆盖和索引任务。") +
      pageTabs(tabs, state.knowledgeTab, "knowledge-tab") + '<div id="knowledgeBody"></div>';
    els.main.querySelectorAll('[data-knowledge-tab]').forEach(function (btn) {
      btn.onclick = function () { state.knowledgeTab = btn.dataset.knowledgeTab; pageKnowledge(); };
    });
    const body = document.getElementById("knowledgeBody");
    if (state.knowledgeTab === "sources") {
      body.innerHTML = '<div id="kbSources"></div>';
      await paintSources();
    } else if (state.knowledgeTab === "memory") {
      body.innerHTML = '<div id="kbMemory"></div>';
      await paintMemory();
    } else {
      body.innerHTML = (hasPerm("重建") ? reindexBar() : "") + '<div id="kbIndexTasks"></div>';
      bindReindex();
      await paintIndexTasks();
    }
  }

  async function pageStatus() {
    els.main.innerHTML = pageHead("运行状态", "查看依赖健康与异常记录，定位关联会话和执行。") + diagSectionHtml();
    await paintDiag();
  }

  function isLongField(key) {
    return String(key).toLowerCase().indexOf("prompt") >= 0;
  }

  /* 接口键仍是英文，页面上用原来的中文名。提交时 name 不变。 */
  function fieldLabel(key) {
    const map = {
      recall_k: "召回 K",
      rerank_n: "重排 n",
      history_turns: "历史轮数",
      temperature: "temperature",
      system_prompt: "系统 Prompt",
      rewrite_prompt: "改写 Prompt",
      history_recovery: '历史恢复', recall_budget: '追溯预算', test_budget: '隔离测试预算',
      pools: '固定话术', prompts: 'Prompt 职责'
    };
    return map[key] || key;
  }

  function readonlyRows(ro) {
    const rows = [];
    Object.keys(ro || {}).forEach(function (k) {
      const val = ro[k];
      if (val && typeof val === "object" && !Array.isArray(val)) {
        Object.keys(val).forEach(function (sk) {
          rows.push([k + " · " + sk, String(val[sk])]);
        });
      } else if (Array.isArray(val)) {
        rows.push([k, val.join("、")]);
      } else {
        rows.push([k, String(val == null ? "" : val)]);
      }
    });
    return rows;
  }

  function promptRole(id) {
    const roles = {
      router: ['请求分流', '入口环节：判断请求属于知识问答、对话任务、确认、闲聊、澄清或服务范围之外，并判断是否需要历史上下文。'],
      task_prep: ['任务准备与追溯', '路由之后：整理本轮要执行的任务、排除项与信息缺口；必要时恢复此前对话中的任务背景。'],
      rewriter: ['检索问题整理', '知识检索之前：结合任务与上下文，生成独立检索问题和回答约束。'],
      check: ['证据检查', '答案草稿生成之后：依据本轮知识原文核验结论、条件、对象、引用及任务范围，返回通过或需修正的问题。'],
      repair: ['答案修正', '证据检查发现实质问题之后：依据问题与原文修正草稿，最多一次，修正后再次检查。'],
      smalltalk: ['闲聊回复', '闲聊分支：处理问候和无业务任务的社交表达，不补充平台业务规则。'],
      clarify: ['澄清追问', '信息不足、指向不明或任务尚不可执行时：提出必要的澄清问题。'],
      restate: ['对话内容重述', '仅重述已有对话的任务：整理已说过的内容，不核验或新增业务事实。'],
      recall: ['历史查找动作', '历史追溯环节：决定搜索、读取、继续或停止，在本轮有限预算内查找更早的聊天记录。'],
      generate: ['答案生成', '根据任务、上下文和检索证据撰写答案；完整 Generate 槽位尚未接入，目前编辑下方的回答系统 Prompt。']
    };
    const role = roles[id] || [id, '当前职责的 Prompt 正文。'];
    return {name:role[0], description:role[1]};
  }

  function sameConfigValue(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(function (key) {
      return Object.prototype.hasOwnProperty.call(b,key) && sameConfigValue(a[key],b[key]);
    });
  }

  function configPoolBody(editor) {
    return Array.from(editor.querySelectorAll('[data-phrase-row]')).map(function (row) {
      return {text:row.querySelector('[data-phrase-text]').value,enabled:row.querySelector('[data-phrase-enabled]').checked};
    });
  }

  function configPhraseRow(item,editable) {
    return '<div class="kb-phrase-row" data-phrase-row><label class="kb-field"><span class="kb-sr-only">话术正文</span><textarea data-phrase-text aria-label="话术正文"' + (editable ? '' : ' readonly') + '>' + escapeHtml(item.text || '') + '</textarea></label>' +
      '<label class="kb-check"><input type="checkbox" data-phrase-enabled' + (item.enabled===false ? '' : ' checked') + (editable ? '' : ' disabled') + '>启用</label>' +
      (editable ? '<button type="button" class="kb-btn" data-phrase-remove aria-label="删除此条话术">删除</button>' : '') + '</div>';
  }

  function configPromptEditorHtml(cfg) {
    const visible=cfg.visible || {}, edit=cfg.editable || {}, wr=cfg.draft || cfg.writable || {};
    const published=cfg.published || {}, old=Object.fromEntries((cfg.published_prompts || []).map(function (slot) { return [slot.id,slot.text]; }));
    const entries=[];
    if (visible.prompt) (cfg.prompts || []).forEach(function (slot) {
      const connected=slot.connected, key=connected ? slot.id : 'system_prompt', role=promptRole(slot.id);
      entries.push({key:key,title:role.name,description:role.description,text:connected ? slot.text : wr.system_prompt || '',before:connected ? old[slot.id] : published.system_prompt,
        connected:connected,editable:edit.prompt,category:'Prompt'});
    });
    if (visible.config) ['ack','scope'].forEach(function (kind) {
      entries.push({key:kind + '_pool',kind:kind,title:kind==='ack' ? '确认话术' : '范围话术',description:kind==='ack' ? '没有新任务的感谢、接受或收口表达，直接使用启用的话术。' : '超出服务范围时，说明可以处理的业务边界。',
        text:(cfg.pools || {})[kind] || [],before:(published.pools || {})[kind] || [],editable:edit.config,category:'话术'});
    });
    function changed(entry) { return cfg.draft && (entry.kind ? poolText(entry.text)!==poolText(entry.before) : entry.text!==entry.before); }
    const selected=entries.some(function (entry) { return entry.key===state.configPromptPick; }) ? state.configPromptPick : (entries[0] || {}).key;
    return '<section class="kb-card kb-config-prompt-layout"><aside class="kb-prompt-sidebar" aria-label="Prompt 与话术内容"><h3>编辑内容</h3>' +
      entries.map(function (entry,index) { return '<button type="button" class="kb-prompt-pick" data-prompt-pick="' + entry.key + '" aria-pressed="' + (entry.key===selected) + '" aria-controls="cfgEditor' + index + '"><span>' + escapeHtml(entry.title) + '</span>' + (changed(entry) ? '<span class="kb-prompt-dot" aria-label="有草稿修改"></span>' : '') + '</button>'; }).join('') +
      '</aside><div class="kb-prompt-workspace">' + entries.map(function (entry,index) {
        const mark=changed(entry) ? '<span class="kb-draft-mark" data-draft-field="' + entry.key + '">' + entry.category + ' · 草稿</span>' : '';
        const id='cfgCompare' + index;
        return '<section class="kb-config-prompt-pane" id="cfgEditor' + index + '" data-prompt-pane="' + entry.key + '"' + (entry.key===selected ? '' : ' hidden') + '><header class="kb-prompt-editor-head"><div class="kb-section-head"><h3>' + escapeHtml(entry.title) + mark + '</h3>' + badge(entry.editable ? '可编辑' : '只读','muted') + '</div><p class="kb-muted">' + escapeHtml(entry.description) + '</p>' +
          (!entry.kind ? '<label class="kb-check"><input type="checkbox" data-config-ui data-prompt-compare="' + entry.key + '" aria-controls="' + id + '">对比当前生效</label>' : '') + '</header>' +
          (entry.kind ? '<div class="kb-phrase-editor" data-pool-editor="' + entry.kind + '"><div class="kb-phrase-rows">' + entry.text.map(function (item) { return configPhraseRow(item,entry.editable); }).join('') + '</div>' +
            (entry.editable ? '<button type="button" class="kb-btn" data-phrase-add>添加话术</button>' : '') + '</div>' :
            '<div class="kb-prompt-edit-panes" data-prompt-edit-panes><label class="kb-field kb-prompt-published" id="' + id + '" hidden><span>当前生效</span><textarea readonly aria-label="' + escapeHtml(entry.title + ' 当前生效') + '">' + escapeHtml(entry.before===undefined ? '无法读取当前生效内容' : entry.before) + '</textarea></label>' +
            '<label class="kb-field"><span>' + (cfg.draft ? '已保存草稿，可继续修改' : '当前生效内容，修改后保存为草稿') + '</span><textarea ' + (entry.connected ? 'data-slot="' + entry.key + '"' : 'name="system_prompt"') + ' aria-label="' + escapeHtml(entry.title + ' 正文') + '"' + (entry.editable ? '' : ' readonly') + '>' + escapeHtml(entry.text) + '</textarea></label></div>') + '</section>';
      }).join('') + '<footer class="kb-prompt-editor-foot"><span class="kb-muted" id="cfgEditorSaveState" role="status">' + (cfg.draft ? '已保存草稿 · 修订 ' + cfg.draft_rev : '修改后保存为草稿') + '</span><div class="kb-actions">' +
      (edit.config || edit.prompt ? '<button type="button" class="kb-btn" data-config-save>保存草稿</button><button type="button" class="kb-btn primary" data-config-save-test>保存并去测试</button>' : '<button type="button" class="kb-btn" data-config-edit-test>去测试</button>') + '</div></footer></div></section>';
  }

  function bindConfigPromptEditor(form) {
    form.selectPrompt=function (key) {
      const picks=Array.from(form.querySelectorAll('[data-prompt-pick]'));
      if (!picks.some(function (btn) { return btn.dataset.promptPick===key; })) return;
      state.configPromptPick=key;
      picks.forEach(function (btn) { btn.setAttribute('aria-pressed',String(btn.dataset.promptPick===key)); });
      form.querySelectorAll('[data-prompt-pane]').forEach(function (pane) { pane.hidden=pane.dataset.promptPane!==key; });
    };
    form.querySelectorAll('[data-prompt-pick]').forEach(function (btn) { btn.onclick=function () { form.selectPrompt(btn.dataset.promptPick); }; });
    form.querySelectorAll('[data-prompt-compare]').forEach(function (toggle) { toggle.onchange=function () {
      const pane=toggle.closest('[data-prompt-pane]');pane.querySelector('.kb-prompt-published').hidden=!toggle.checked;pane.querySelector('[data-prompt-edit-panes]').classList.toggle('is-comparing',toggle.checked);
    }; });
    form.querySelectorAll('[data-pool-editor]').forEach(function (editor) {
      editor.onclick=function (event) {
        const remove=event.target.closest('[data-phrase-remove]'), add=event.target.closest('[data-phrase-add]');
        if (!remove && !add) return;
        if (!state.configView.editable.config) return;
        if (remove) remove.closest('[data-phrase-row]').remove();
        if (add) editor.querySelector('.kb-phrase-rows').insertAdjacentHTML('beforeend',configPhraseRow({text:'',enabled:true},true));
        form.markConfigDirty();
      };
    });
    form.querySelectorAll('[data-config-edit-test]').forEach(function (btn) { btn.onclick=function () { setConfigTab('test'); }; });
  }

  function configDraftBody(form, view) {
    const body = {rev:Number(form.dataset.rev)};
    const current = view.draft || view.writable || {};
    function changed(key, value, before) { if (!sameConfigValue(value,before)) body[key] = value; }
    form.querySelectorAll('[name]').forEach(function (node) {
      if (node.readOnly || node.disabled || node.name === 'publish_reason' || node.name === 'recall_budget_mode') return;
      if (node.name.indexOf('budget_') === 0 || node.name.indexOf('test_') === 0) return;
      if (node.name === 'ack_pool' || node.name === 'scope_pool') {
        const kind = node.name === 'ack_pool' ? 'ack' : 'scope';
        changed(node.name,parsePool(node.value),parsePool(poolText(view.pools && view.pools[kind])));
      } else if (node.name === 'history_recovery') changed(node.name,node.checked,view.history_recovery !== false);
      else changed(node.name,node.type === 'number' ? Number(node.value) : node.value,current[node.name]);
    });
    if (view.editable.config) {
      ['ack','scope'].forEach(function (kind) {
        const editor=form.querySelector('[data-pool-editor="' + kind + '"]');
        if (editor) changed(kind + '_pool',configPoolBody(editor),((view.pools || {})[kind] || []).map(function (item) { return {text:item.text || '',enabled:item.enabled!==false}; }));
      });
      ['budget_', 'test_'].forEach(function (prefix) {
        const key = prefix === 'budget_' ? 'recall_budget' : 'test_budget';
        const mode = form.querySelector('[name=recall_budget_mode]');
        if (key === 'recall_budget' && mode && mode.value === 'default') {
          changed(key,null,view.recall_budget == null ? null : view.recall_budget);
          return;
        }
        const values = {};
        form.querySelectorAll('[name^="' + prefix + '"]').forEach(function (node) {
          values[node.name.slice(prefix.length)] = node.value.trim() ? Number(node.value) : '';
        });
        changed(key,values,view[key]);
      });
    }
    const before = Object.fromEntries((view.prompts || []).map(function (slot) { return [slot.id,slot.text]; }));
    const prompts = {};
    form.querySelectorAll('[data-slot]').forEach(function (node) {
      if (!node.readOnly && node.value !== before[node.dataset.slot]) prompts[node.dataset.slot] = node.value;
    });
    if (Object.keys(prompts).length) body.prompts = prompts;
    return body;
  }

  // 以相同原文行作为锚点；删增行配对并留空，保持两个窗口位置一致。
  function promptDiffRows(oldText, newText) {
    const a = String(oldText).split('\n'), b = String(newText).split('\n');
    const rows = [];
    function replacements(left, right) {
      for (let i=0;i<Math.max(left.length,right.length);i++) rows.push({old:left[i],next:right[i],changed:true});
    }
    if (a.length*b.length > 1000000) { replacements(a,b); return rows; }
    const table = Array.from({length:a.length+1},function () { return new Uint32Array(b.length+1); });
    for (let i=a.length-1;i>=0;i--) for (let j=b.length-1;j>=0;j--) {
      table[i][j] = a[i] === b[j] ? table[i+1][j+1]+1 : Math.max(table[i+1][j],table[i][j+1]);
    }
    let i=0,j=0,left=[],right=[];
    function flush() { replacements(left,right); left=[]; right=[]; }
    while (i<a.length || j<b.length) {
      if (i<a.length && j<b.length && a[i] === b[j]) {
        flush(); rows.push({old:a[i],next:b[j],changed:false}); i++;j++;
      } else if (i<a.length && (j===b.length || table[i+1][j]>=table[i][j+1])) left.push(a[i++]);
      else right.push(b[j++]);
    }
    flush(); return rows;
  }

  function promptDiffLine(row, side) {
    const text = side === 'old' ? row.old : row.next;
    if (text === undefined) return '<div class="kb-diff-line kb-diff-gap" aria-hidden="true"></div>';
    if (!row.changed) return '<div class="kb-diff-line">' + escapeHtml(text) + '</div>';
    const a = Array.from(row.old || ''), b = Array.from(row.next || '');
    let start=0,end=0;
    while (start<Math.min(a.length,b.length) && a[start]===b[start]) start++;
    while (end<Math.min(a.length,b.length)-start && a[a.length-1-end]===b[b.length-1-end]) end++;
    const chars = side === 'old' ? a : b;
    const tag = side === 'old' ? 'del' : 'ins';
    return '<div class="kb-diff-line">' + escapeHtml(chars.slice(0,start).join('')) + '<' + tag + '>' +
      escapeHtml(chars.slice(start,chars.length-end).join('')) + '</' + tag + '>' +
      escapeHtml(end ? chars.slice(-end).join('') : '') + '</div>';
  }

  function configReviewChanges(cfg) {
    const published = cfg.published || {};
    const next = Object.assign({},cfg.draft,cfg.visible && cfg.visible.config === false ? {} :
      {pools:cfg.pools,history_recovery:cfg.history_recovery,recall_budget:cfg.recall_budget,test_budget:cfg.test_budget});
    const oldSlots = Object.fromEntries((cfg.published_prompts || []).map(function (slot) { return [slot.id,slot]; }));
    const changes = [];
    (cfg.prompts || []).filter(function (slot) { return slot.connected; }).forEach(function (slot) {
      const old = oldSlots[slot.id];
      if (!old) throw new Error('无法读取当前生效的 ' + slot.title + '，请刷新后重试');
      if (slot.text === old.text) return;
      const role = promptRole(slot.id);
      changes.push({id:slot.id,title:role.name + ' · ' + slot.title + '（' + slot.id + '）',
        description:role.description,old:old.text,next:slot.text,prompt:true,category:'Prompt'});
    });
    Object.keys(next).filter(function (key) { return key !== 'prompts' && !sameConfigValue(published[key],next[key]); }).forEach(function (key) {
      function readable(value) {
        if (key === 'recall_budget' && value == null) return '使用系统默认有限预算';
        if (typeof value === 'boolean') return value ? '启用' : '停用';
        if (key === 'pools') return ['ack','scope'].map(function (kind) {
          return (kind==='ack' ? '确认话术池' : '范围话术池') + '\n' + poolText(value && value[kind]);
        }).join('\n\n');
        if (value && typeof value === 'object') {
          const labels = {calls:'调用次数上限',steps:'步骤上限',parallel:'最大并行数',tokens:'token 上限',timeout_seconds:'截止时间（秒）'};
          return Object.keys(value).map(function (k) { return (labels[k] || k) + '：' + (value[k] === '' ? '未填写' : value[k]); }).join('\n');
        }
        return String(value == null ? '未配置' : value);
      }
      changes.push({id:key,title:fieldLabel(key),description:'',old:readable(published[key]),next:readable(next[key]),prompt:isLongField(key),category:key === 'pools' ? '话术' : isLongField(key) ? 'Prompt' : '参数'});
    });
    return changes;
  }

  function configReviewHtml(changes, options) {
    const opts = options || {}, oldLabel = opts.oldLabel || '当前生效', newLabel = opts.newLabel || '待发布';
    return '<p class="kb-muted">' + escapeHtml(opts.summaryLabel || '本次修改') + '：' + escapeHtml(changes.map(function (item) { return item.title; }).join('、') || '已留存字段无内容变更') +
      '</p><p class="kb-muted">左侧为' + escapeHtml(oldLabel) + '，右侧为' + escapeHtml(newLabel) + '；双窗口同步滚动。红色删除线表示旧版删改文字，红色下划线表示新版新增文字。</p>' + changes.map(function (item) {
      const rows = promptDiffRows(item.old,item.next);
      return '<details class="kb-slot kb-prompt-review' + (item.prompt ? '' : ' kb-value-review') + '" data-prompt-review="' + escapeHtml(item.id) + '"' + (opts.collapsed ? '' : ' open') + '><summary><span class="kb-slot-label"><span>' + escapeHtml(item.title) + '</span>' +
        (item.description ? '<small class="kb-muted kb-slot-description">' + escapeHtml(item.description) + '</small>' : '') + '</span>' + badge(item.category + ' · ' + (item.unknown ? '记录不完整' : opts.badgeText || '草稿'),'muted') + '</summary>' +
        '<div class="kb-diff">' + ['old','new'].map(function (side) {
          const label = side==='old' ? oldLabel : newLabel;
          return '<div><h4>' + escapeHtml(label) + '</h4><div class="kb-prompt-diff-scroll" data-diff-side="' + side + '" tabindex="0" role="region" aria-label="' +
            escapeHtml(item.title + ' ' + label) + '">' + rows.map(function (row) { return promptDiffLine(row,side); }).join('') + '</div></div>';
        }).join('') + '</div></details>';
    }).join('');
  }

  function configCompatibilityHtml(cfg) {
    const status=cfg.compatibility, edit=cfg.editable || {};
    if (!cfg.draft || !status || status.ok) return '';
    const names=(status.slots || []).map(function (id) { return promptRole(id).name; }).join('、');
    return '<section class="kb-card kb-pad kb-compatibility" role="status"><h3>草稿需要补齐协议</h3><p>' +
      escapeHtml(names ? names + '的输出协议需要更新。' : '草稿的协议声明需要更新。') +
      '保留原正文，追加当前协议后保存为新修订，再重新运行发布必测。</p>' +
      (edit.config && edit.prompt ? '<button type="button" class="kb-btn" id="cfgPrepare">保留正文，补齐协议并保存草稿</button>' : '<p class="kb-muted">请具有配置与 Prompt 编辑权限的人员处理。</p>') + '</section>';
  }

  function configChangeSummary(changes) {
    return ['Prompt','参数','话术'].map(function (category) {
      const count=changes.filter(function (item) { return item.category===category; }).length;
      return count ? category + ' ' + count + ' 项' : '';
    }).filter(Boolean).join('、') || '已留存字段无内容变更';
  }

  function configVersionsHtml(cfg) {
    const versions=(cfg.versions || []).slice().sort(function (a,b) { return b.number-a.number; });
    function item(id,title,subtitle,status,draft) {
      return '<button type="button" class="kb-version-pick' + (draft ? ' kb-version-draft' : '') + '" ' +
        (draft ? 'data-version-draft' : 'data-version="' + escapeHtml(id) + '"') +
        ' aria-pressed="false" aria-controls="cfgVersionDetail"><span><b>' + title + '</b>' + status +
        '</span><small>' + escapeHtml(subtitle) + '</small></button>';
    }
    return '<div class="kb-version-browser"><aside class="kb-version-sidebar" aria-label="配置版本"><h3>版本列表</h3><div class="kb-version-list">' +
      (cfg.draft ? item('draft','草稿 · 修订 ' + escapeHtml(cfg.draft_rev),'相对当前生效版本的修改',badge('未发布','muted'),true) : '') +
      versions.map(function (v) { return item(v.id,'V' + escapeHtml(v.number),v.reason || (v.initial ? '初始版本' : '未记录说明'),
        badge(v.status==='current' ? '当前生效' : '历史版本',v.status==='current' ? 'ok' : 'muted'),false); }).join('') +
      '</div></aside><section id="cfgVersionDetail" class="kb-version-detail" aria-label="版本详情" aria-busy="false">' + empty('请选择版本查看详情。') + '</section></div>';
  }

  function configVersionChanges(detail) {
    const before = detail.before || {}, after = detail.after || {}, changes = [];
    const known = ['recall_k','rerank_n','temperature','history_turns','history_recovery','recall_budget','test_budget','system_prompt','rewrite_prompt','pools'];
    function readable(key,value) {
      if (value===undefined) return '未留存，无法还原';
      if (key==='pools') return ['ack','scope'].map(function (kind) { return (kind==='ack' ? '确认话术池' : '范围话术池') + '\n' + poolText(value && value[kind]); }).join('\n\n');
      if (key==='recall_budget' && value==null) return '使用系统默认有限预算';
      if (typeof value==='boolean') return value ? '启用' : '停用';
      if (value && typeof value==='object') {
        const labels={calls:'调用次数上限',steps:'步骤上限',parallel:'最大并行数',tokens:'token 上限',timeout_seconds:'截止时间（秒）'};
        return Object.keys(value).sort().map(function (k) { return (labels[k] || k) + '：' + value[k]; }).join('\n');
      }
      return String(value==null ? '未配置' : value);
    }
    known.forEach(function (key) {
      if (!(key in before) && !(key in after)) return;
      const old=readable(key,before[key]), next=readable(key,after[key]);
      if (old===next) return;
      const title=key==='pools' ? '固定话术' : fieldLabel(key) + (key==='rewrite_prompt' || key==='history_turns' ? '（仅兼容存储）' : '');
      changes.push({id:key,title:title,old:old,next:next,
        prompt:isLongField(key),category:key==='pools' ? '话术' : isLongField(key) ? 'Prompt' : '参数',
        unknown:!(key in before) || !(key in after)});
    });
    const oldSlots=before.prompts || {}, newSlots=after.prompts || {};
    const slots=Array.from(new Set(Object.keys(oldSlots).concat(Object.keys(newSlots))));
    const promptVisible='prompts' in before || 'prompts' in after;
    let incompletePrompts=promptVisible && (!Object.keys(oldSlots).length || !Object.keys(newSlots).length);
    slots.forEach(function (id) {
      const unknown=!(id in oldSlots) || !(id in newSlots);
      if (unknown) incompletePrompts=true;
      if (!unknown && oldSlots[id]===newSlots[id]) return;
      const role=promptRole(id);
      changes.push({id:id,title:role.name + '（' + id + '）',description:role.description,
        old:id in oldSlots ? oldSlots[id] : '未留存，无法还原',next:id in newSlots ? newSlots[id] : '未留存，无法还原',
        prompt:true,category:'Prompt',unknown:unknown});
    });
    return {changes:changes,incompletePrompts:incompletePrompts};
  }

  function bindConfigVersions(form,cfg) {
    let selection=0, selected=null;
    const panel=document.getElementById('cfgVersionDetail'), entries=[];
    ['[data-version-draft]','[data-version]'].forEach(function (selector) {
      form.querySelectorAll(selector).forEach(function (btn) { entries.push({btn:btn,draft:selector==='[data-version-draft]'}); });
    });
    function current(token,entry) { return token===selection && selected===entry && state.area==='config' && form.isConnected && document.getElementById('cfgForm')===form; }
    function show(html) {
      panel.innerHTML=html; panel.scrollTop=0;bindPromptDiff(panel);
      panel.querySelectorAll('[data-draft-edit]').forEach(function (btn) { btn.onclick=function () { setConfigTab((cfg.visible || {}).prompt ? 'prompts' : 'runtime'); }; });
      panel.querySelectorAll('[data-draft-test]').forEach(function (btn) { btn.onclick=function () { setConfigTab('test'); }; });
      panel.querySelectorAll('[data-draft-publish]').forEach(function (btn) { btn.onclick=function () { return document.getElementById('cfgPublish').onclick(); }; });
      panel.querySelectorAll('[data-restore]').forEach(function (btn) { btn.onclick=function () { return form.restoreVersion(btn); }; });
    }
    form.setDraftReadiness=function (check) {
      if (!selected || !selected.draft) return;
      const status=panel.querySelector('[data-draft-readiness]');
      if (status) { status.textContent=check.ready ? '发布校验通过' : '暂不能发布：' + check.message;status.className=check.ready ? 'kb-version-check is-ready' : 'kb-version-check'; }
    };
    entries.forEach(function (entry,index) {
      entry.btn.onkeydown=function (event) {
        const keys={ArrowDown:Math.min(index+1,entries.length-1),ArrowUp:Math.max(index-1,0),Home:0,End:entries.length-1};
        if (!(event.key in keys)) return;
        event.preventDefault();entries[keys[event.key]].btn.focus();entries[keys[event.key]].btn.onclick();
      };
      entry.btn.onclick=async function () {
        if (selected===entry) return;
        const token=++selection; selected=entry;
        entries.forEach(function (other) { other.btn.setAttribute('aria-pressed',String(other===entry)); });
        panel.setAttribute('aria-busy','false');
        if (entry.draft) {
          try {
            const changes=configReviewChanges(cfg), edit=cfg.editable || {}, visible=cfg.visible || {};
            show('<div class="kb-version-detail-head"><div><span class="kb-eyebrow">待发布修改</span><h3>草稿 · 修订 ' + escapeHtml(cfg.draft_rev) + '</h3></div>' + badge('未发布','muted') + '</div>' +
              '<p class="kb-muted">相对当前生效版本 · ' + escapeHtml(configChangeSummary(changes)) + '</p>' +
              '<div class="kb-version-actions">' + (edit.config || edit.prompt ? '<button type="button" class="kb-btn" data-draft-edit>继续编辑</button>' : '') +
              (canConfigTest() ? '<button type="button" class="kb-btn" data-draft-test>去测试</button>' : '') +
              (hasPerm('配置发布') && visible.config && visible.prompt ? '<button type="button" class="kb-btn primary" data-draft-publish>审阅发布</button>' : '') + '</div>' +
              '<p class="kb-version-check" data-draft-readiness role="status">' + (visible.config && visible.prompt ? '正在检查发布条件…' : '发布校验需要配置与 Prompt 查看权限。') + '</p>' +
              '<h4>修改内容</h4>' + configReviewHtml(changes,{collapsed:true}));
            if (!visible.config || !visible.prompt) return;
            const check=await api('/config/release-check?rev=' + cfg.draft_rev);
            if (current(token,entry)) form.setDraftReadiness(check);
          } catch (e) { if (current(token,entry)) form.setDraftReadiness({ready:false,message:e.message}); }
          return;
        }
        panel.setAttribute('aria-busy','true');show('<p class="kb-muted">正在读取版本详情…</p>');
        try {
          const detail=await api('/config/versions/' + encodeURIComponent(entry.btn.dataset.version));
          if (!current(token,entry)) return;
          if (!detail.version || detail.version.id!==entry.btn.dataset.version) throw new Error('版本详情身份不一致，请重新选择');
          const version=detail.version, result=configVersionChanges(detail), edit=cfg.editable || {};
          let html='<div class="kb-version-detail-head"><h3>V' + escapeHtml(version.number) + '</h3>' +
            badge(version.status==='current' ? '当前生效' : '历史版本',version.status==='current' ? 'ok' : 'muted') + '</div>' +
            '<p class="kb-version-reason">发布说明：' + escapeHtml(version.reason || (version.initial ? '初始版本' : '未记录说明')) + '</p>' +
            '<p class="kb-muted">' + escapeHtml(configChangeSummary(result.changes)) + '</p>' +
            (version.status!=='current' && edit.config && edit.prompt ? '<div class="kb-version-actions"><button type="button" class="kb-btn" data-restore="' + escapeHtml(version.id) + '">恢复为草稿</button></div>' : '');
          if (version.initial) html+='<p class="kb-muted">初始版本没有上一发布版本，以下为已留存的初始内容。</p>';
          else if (!detail.before) html+='<p class="kb-muted">上一发布版本快照未留存，无法完整还原差异；以下为本版本留存内容。</p>';
          if (result.incompletePrompts) html+='<p class="kb-muted">部分历史 Prompt 正文未留存，无法还原；不以当前默认 Prompt 补齐历史内容。</p>';
          html+='<h4>修改内容</h4>' + configReviewHtml(result.changes,{oldLabel:version.previous_number ? 'V' + version.previous_number : '无上一版本',
            newLabel:'V' + version.number,badgeText:'已发布',summaryLabel:version.initial || !detail.before ? '已留存内容' : '相对上一版本的修改',collapsed:true}) +
            '<p class="kb-muted kb-version-id">包编号：' + escapeHtml(version.id) + '</p>';
          show(html);
        } catch (e) { if (current(token,entry)) show(listError(e)); }
        finally { if (current(token,entry)) panel.setAttribute('aria-busy','false'); }
      };
    });
    const draft=entries.find(function (entry) { return entry.draft; });
    form.openDraftVersion=function () { if (draft) return draft.btn.onclick(); };
    form.ensureVersionSelection=function () { if (!selected && entries.length) return (draft || entries.find(function (entry) { return entry.btn.dataset.version===cfg.package_id; }) || entries[0]).btn.onclick(); };
    if (state.configTab==='versions') form.ensureVersionSelection();
  }

  function alignPromptDiff(card) {
    const panes = card.querySelectorAll('[data-diff-side]');
    if (panes.length !== 2 || !card.open) return;
    const left = panes[0].children, right = panes[1].children;
    Array.from(left).concat(Array.from(right)).forEach(function (line) { line.style.height = ''; });
    for (let i=0;i<left.length;i++) {
      const height = Math.max(left[i].getBoundingClientRect().height,right[i].getBoundingClientRect().height);
      left[i].style.height = right[i].style.height = height + 'px';
    }
  }

  function bindPromptDiff(panel) {
    panel.querySelectorAll('.kb-prompt-review').forEach(function (card) {
      const panes = card.querySelectorAll('[data-diff-side]');
      card.ontoggle = function () { alignPromptDiff(card); };
      panes.forEach(function (pane,i) {
        pane.onscroll = function () { if (panes[1-i].scrollTop !== pane.scrollTop) panes[1-i].scrollTop = pane.scrollTop; };
      });
      alignPromptDiff(card);
    });
  }

  function canConfigTest() {
    return hasPerm('Prompt调试') && hasPerm('Prompt查看') && hasPerm('配置查看');
  }

  function configTestHtml(cfg) {
    if (!cfg.draft) return '<section class="kb-card kb-pad">' + empty('暂无待测试修改，修改并保存草稿后即可测试。') + '<button type="button" class="kb-btn" data-config-edit>去修改配置</button></section>';
    if (!canConfigTest()) return '<section class="kb-card kb-pad"><p class="kb-muted">测试需要 Prompt调试、Prompt查看和配置查看权限。</p></section>';
    const knowledge=hasPerm('知识问答') || hasPerm('知识源查看');
    return '<section class="kb-card kb-pad kb-config-suite-head"><div class="kb-section-head"><h3>测试本次修改</h3>' + badge('草稿 · 修订 ' + cfg.draft_rev,'muted') + '</div>' +
      '<p class="kb-muted">根据已保存的修改自动匹配固定方案，点击即可测试。</p><div id="cfgTestPlan" aria-live="polite"><p class="kb-muted">进入测试后读取方案…</p></div>' +
      '<div class="kb-actions"><button type="button" class="kb-btn primary" id="cfgTestStart">开始测试</button><button type="button" class="kb-btn" id="cfgTestCancel" hidden>停止测试</button><span class="kb-muted" id="cfgTestHint" role="status"></span></div></section>' +
      '<div class="kb-config-test-layout"><section class="kb-card kb-pad kb-config-suite-results"><div class="kb-section-head"><h3>测试结果</h3><span id="cfgTestCount" class="kb-muted">尚未运行</span></div><progress id="cfgTestProgress" value="0" max="1" aria-label="固定测试进度"></progress><div id="cfgTestCases" aria-live="polite">' + empty('开始测试后，这里展示每个场景的回答和检查结果。') + '</div></section>' +
      '<aside class="kb-card kb-pad kb-config-release-check"><h3>发布检查</h3><div id="cfgTestChecks" aria-live="polite"><p class="kb-muted">固定测试完成后自动进行原发布校验。</p></div>' +
      (hasPerm('配置发布') ? '<button type="button" class="kb-btn primary" id="cfgTestReview" hidden>审阅发布</button>' : '') + '<p class="kb-muted">仅测试当前草稿；保存新修改后需重新测试。</p></aside></div>' +
      '<details class="kb-card kb-pad kb-config-manual"><summary>手动试用（可选）</summary><p class="kb-muted">补充查看回答效果，不替代固定测试。' + (knowledge ? '' : '需要知识读取权限。') + '</p><div id="cfgTestOutput" class="kb-config-chat" aria-live="polite"></div>' +
      '<label class="kb-field"><span>试用问题</span><textarea id="cfgTestInput" aria-label="试用问题" maxlength="12000" placeholder="输入想补充查看的问题"' + (knowledge ? '' : ' disabled') + '></textarea></label><button type="button" class="kb-btn" id="cfgManualStart">发送问题</button></details>';
  }

  function configTestIsCurrent(session) {
    const cfg = state.configView;
    return state.configTest === session && session.form.isConnected && !state.configDirty &&
      !!cfg && !!cfg.draft && cfg.draft_rev === session.rev;
  }

  function configTestSummary(passed,total,check) {
    const result='本次通过 ' + passed + '/' + total + '。';
    if (!check.ready) return result + '暂不能发布：' + check.message;
    return result + (passed===total ? '发布校验通过，可以审阅发布。' : '本修订已有合格发布证据；本次未通过项仍需检查。');
  }

  function configCaseResultHtml(item,row) {
    const pending=row && ['queued','running'].includes(row.status);
    const label=!row ? '待运行' : pending ? '运行中' : row.passed ? '通过' : row.status==='cancelled' ? '已停止' : row.error ? '运行异常' : '未通过';
    const answer=row && row.output || (pending ? '正在生成回答…' : '暂无输出');
    const rendered=window.KBMarkdown ? window.KBMarkdown.parse(answer,{safeText:true}) : escapeHtml(answer);
    return '<details class="kb-config-case"' + (row && !pending && !row.passed ? ' open' : '') + '><summary><span>' + escapeHtml(item.title) + '</span>' + badge(label,row ? row.passed ? 'ok' : pending ? 'muted' : 'danger' : 'muted') + '</summary>' +
      '<dl><dt>固定输入</dt><dd>' + escapeHtml(item.input) + '</dd><dt>通过要求</dt><dd>' + escapeHtml(item.expectation) + '</dd></dl>' +
      (item.materials && item.materials.length ? '<details class="kb-config-fixture"><summary>查看固定资料</summary>' + item.materials.map(function (m) {return '<p>' + escapeHtml(typeof m==='string' ? m : m.content) + '</p>';}).join('') + '</details>' : '') +
      (item.messages && item.messages.length ? '<details class="kb-config-fixture"><summary>查看固定对话</summary>' + item.messages.map(function (m) {return '<p>' + escapeHtml(m.role + '：' + m.content) + '</p>';}).join('') + '</details>' : '') +
      '<div class="kb-config-answer">' + rendered + '</div>' + (row && row.error ? '<p class="kb-err">' + escapeHtml(row.error) + '</p>' : '') +
      (row && row.assertion_results ? '<div class="kb-config-assertions">' + Object.entries(row.assertion_results).map(function (entry) { return '<span>' + escapeHtml(configAssertionLabel(entry[0])) + ' ' + (entry[1] ? '✓' : '✕') + '</span>'; }).join('') + '</div>' : '') + '</details>';
  }

  function configAssertionLabel(key) {
    return {schema_ok:'输出结构',route:'处理分支',task_expectations:'任务范围',history_requirements:'历史要求',history_references:'历史身份与版本',response_constraint_contains:'表达约束',query_task_ids:'改写范围',execute_task_ids:'执行范围',completed_task_ids:'任务完成',consumer_task_ids:'环节一致性',recall_result:'历史查找结果',contains:'要求内容',number_unit:'期限数值与单位',recall_disabled:'历史查找已停用',check_status:'核验结论',pool_output:'草稿话术',nonempty:'回答非空',refused:'拒答状态',error:'终止原因'}[key] || key;
  }

  async function runConfigTest(session, body, onUpdate, existing) {
    if (existing) session.runId=existing;
    let row = existing ? await api('/admin/test-runs/' + encodeURIComponent(existing)) : await api('/admin/test-runs', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if (!configTestIsCurrent(session)) return null;
    const id = row.id;
    session.runId = id;
    while (configTestIsCurrent(session)) {
      if (row.id !== id || row.against_rev !== session.rev) throw new Error('测试修订不一致，请刷新配置');
      if (row.stale) throw new Error('草稿已变化，请刷新后重新测试');
      onUpdate(row);
      if (!['queued','running'].includes(row.status)) { session.runId = null; return row; }
      // Stop may be clicked before POST returns an ID. Honor it as soon as
      // the accepted run is known rather than letting the full case continue.
      if (session.stopping && session.cancelRunId!==id) {
        session.cancelRunId=id;
        await api('/admin/test-runs/' + encodeURIComponent(id) + '/cancel',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      }
      await new Promise(function (resolve) { setTimeout(resolve, 1000); });
      if (!configTestIsCurrent(session)) return null;
      row = await api('/admin/test-runs/' + encodeURIComponent(id));
    }
    return null;
  }

  function bindConfigTests(form, cfg) {
    const session={form:form,rev:cfg.draft_rev,busy:false,runId:null,stopping:false,ready:false,plan:null,results:{},loading:null,check:null};
    state.configTest=session;
    const start=document.getElementById('cfgTestStart'), manual=document.getElementById('cfgManualStart');
    const cancel=document.getElementById('cfgTestCancel'), hint=document.getElementById('cfgTestHint'), output=document.getElementById('cfgTestOutput');
    const checks=document.getElementById('cfgTestChecks'), review=document.getElementById('cfgTestReview'), count=document.getElementById('cfgTestCount'), progress=document.getElementById('cfgTestProgress');
    const planBox=document.getElementById('cfgTestPlan'), casesBox=document.getElementById('cfgTestCases');
    if (review) review.onclick=function () { return document.getElementById('cfgPublish').onclick(); };
    session.sync=function () {
      const blocked=!cfg.draft || state.configDirty || !canConfigTest() || (cfg.compatibility && !cfg.compatibility.ok);
      if (start) {start.disabled=blocked || session.busy || !!session.loading || !!(session.plan && session.plan.blocked);start.textContent=session.busy ? '测试中…' : session.resume ? '继续测试' : Object.keys(session.results).length ? '重新测试' : '开始测试';}
      if (manual) manual.disabled=blocked || session.busy || !(hasPerm('知识问答') || hasPerm('知识源查看'));
      if (review) {review.hidden=!session.ready || state.configDirty;review.disabled=blocked || session.busy;}
      if (cancel) {cancel.hidden=!session.busy;cancel.disabled=session.stopping;}
      if (hint) hint.textContent=state.configDirty ? '有未保存修改，请先保存草稿再测试。' : session.busy ? session.stopping ? '正在停止…' : '测试中…' : cfg.compatibility && !cfg.compatibility.ok ? '请先保留正文并补齐协议，再测试新修订。' : '仅测试已保存草稿 · 修订 ' + cfg.draft_rev;
      if (state.configDirty) {
        session.ready=false;if (review) review.hidden=true;
        if (casesBox) casesBox.innerHTML=empty('修改保存后，请重新测试。');
        if (checks) checks.textContent='有未保存修改，当前结果不能用于发布。';
      }
    };
    session.paint=function (message) {
      if (!configTestIsCurrent(session) || !session.plan) return;
      const items=session.plan.cases || [], rows=items.map(function (c) {return session.results[c.id];});
      const done=rows.filter(function (r) {return r && !['queued','running'].includes(r.status);}).length;
      const passed=rows.filter(function (r) {return r && r.passed;}).length;
      if (count) count.textContent='通过 ' + passed + ' / ' + items.length + ' · 已完成 ' + done + ' 项';
      if (progress) {progress.max=items.length || 1;progress.value=done;}
      if (casesBox) casesBox.innerHTML=items.map(function (c) {return configCaseResultHtml(c,session.results[c.id]);}).join('') || empty('尚未配置关键用例，当前不能发布。');
      if (checks) checks.textContent=message || (session.plan.blocked || '完成全部固定测试后自动进行发布校验。');
      session.sync();
    };
    session.load=function () {
      if (!configTestIsCurrent(session) || !canConfigTest()) return Promise.resolve(null);
      if (session.plan) return Promise.resolve(session.plan);
      if (session.loading) return session.loading;
      session.loading=(async function () {
        const alreadyBusy=session.busy;let observing=false;
        try {
          const plan=await api('/config/test-plan?rev=' + session.rev);
          if (!configTestIsCurrent(session)) return null;
          if (plan.rev!==session.rev || !plan.plan_id || !Array.isArray(plan.cases)) throw new Error('测试方案修订不一致，请重新加载');
          session.plan=plan;
          plan.cases.forEach(function (c) {if (c.latest) session.results[c.id]=c.latest;});
          session.resume=Object.keys(session.results).length>0 && plan.cases.some(function (c) {return !session.results[c.id] || ['queued','running'].includes(session.results[c.id].status);});
          if (planBox) planBox.innerHTML='<div class="kb-config-change-tags">' + (plan.changes || []).map(function (c) {return badge(c.category + ' · ' + c.label,'muted');}).join('') + '</div><div class="kb-config-plan-groups">' + (plan.groups || []).map(function (g) {return '<div><strong>' + escapeHtml(g.title) + '</strong><span>' + g.case_ids.length + ' 项 · ' + escapeHtml(g.reason) + '</span></div>';}).join('') + '</div><p class="kb-muted">共 ' + plan.cases.length + ' 项，重复场景已合并。固定知识场景使用合成资料。</p>';
          session.paint();
          const pending=plan.cases.filter(function (c) {return session.results[c.id] && ['queued','running'].includes(session.results[c.id].status);});
          if (pending.length) {
            observing=true;session.busy=true;session.sync();
            for (const item of pending) {
              if (!configTestIsCurrent(session)) return null;
              await runConfigTest(session,null,function (row) {
                session.results[item.id]=row;session.paint('正在查看已启动的测试：' + item.title);
              },session.results[item.id].id);
            }
          }
          const allPassed=plan.cases.length && plan.cases.every(function (c) {return session.results[c.id] && session.results[c.id].passed;});
          if (allPassed || pending.length) {
            const check=await api('/config/release-check?rev=' + session.rev);
            if (!configTestIsCurrent(session)) return null;
            if (check.rev!==session.rev) throw new Error('发布校验修订不一致，请重新加载');
            session.check=check;session.ready=check.ready && allPassed && !session.stopping;
            const passed=plan.cases.filter(function (c) {return session.results[c.id] && session.results[c.id].passed;}).length;
            session.paint(configTestSummary(passed,plan.cases.length,check));
          }
          return plan;
        } catch (e) {if (configTestIsCurrent(session)) {if (planBox) planBox.innerHTML=listError(e);if (checks) checks.textContent='测试方案加载失败，请点击开始测试重试。';}return null;}
        finally {session.loading=null;if (observing && !alreadyBusy) session.busy=false;if (session.plan) session.resume=Object.keys(session.results).length>0 && session.plan.cases.some(function (c) {return !session.results[c.id] || ['queued','running'].includes(session.results[c.id].status);});if (state.configTest===session && form.isConnected) session.sync();}
      })();
      session.sync();return session.loading;
    };
    session.sync();
    if (!cfg.draft || !canConfigTest() || !start) return;
    async function execute(action,kind) {
      if (!configTestIsCurrent(session) || session.busy || (cfg.compatibility && !cfg.compatibility.ok)) return;
      session.busy=true;session.stopping=false;session.ready=false;session.sync();
      try {await action();}
      catch (e) {if (configTestIsCurrent(session)) {setMsg(e.message,true);if (kind==='suite') {session.ready=false;session.paint('测试未完成：' + e.message);}else if (output) output.innerHTML=listError(e);}}
      finally {session.busy=false;session.runId=null;if (session.plan) session.resume=Object.keys(session.results).length>0 && session.plan.cases.some(function (c) {return !session.results[c.id] || ['queued','running'].includes(session.results[c.id].status);});if (state.configTest===session && form.isConnected) session.sync();}
    }
    start.onclick=function () {
      return execute(async function () {
        const plan=await session.load();
        if (!plan || !configTestIsCurrent(session)) return;
        if (plan.blocked || !plan.cases.length) {session.paint(plan.blocked || '尚未配置关键用例，当前不能发布。');return;}
        const previous=session.results, resume=session.resume;session.results=resume ? Object.assign({},previous) : {};
        for (const item of plan.cases) {
          if (!configTestIsCurrent(session) || session.stopping) break;
          if (resume && previous[item.id] && previous[item.id].passed) continue;
          session.paint('正在测试：' + item.title);
          const pending=previous[item.id] && ['queued','running'].includes(previous[item.id].status) ? previous[item.id].id : null;
          const row=await runConfigTest(session,{purpose:'config_suite',case_id:item.id,plan_id:plan.plan_id,rev:session.rev},function (r) {
            session.results[item.id]=r;session.paint('正在测试：' + item.title);
          },pending);
          if (!row) return;
        }
        if (!configTestIsCurrent(session)) return;
        const check=await api('/config/release-check?rev=' + session.rev);
        if (!configTestIsCurrent(session)) return;
        if (check.rev!==session.rev) throw new Error('发布校验修订不一致，请重新加载');
        session.check=check;
        const passed=plan.cases.filter(function (c) {return session.results[c.id] && session.results[c.id].passed;}).length;
        session.ready=check.ready && passed===plan.cases.length && !session.stopping;
        if (form.setDraftReadiness) form.setDraftReadiness(check);
        session.paint((session.stopping ? '已停止。' : '') + configTestSummary(passed,plan.cases.length,check));
      },'suite');
    };
    if (manual) manual.onclick=function () {
      if (!(hasPerm('知识问答') || hasPerm('知识源查看'))) return;
      const question=document.getElementById('cfgTestInput').value.trim();
      if (!question) {setMsg('请输入试用问题',true);return;}
      const ready=session.ready;
      return execute(async function () {
        await runConfigTest(session,{purpose:'config_preview',input:question,rev:session.rev},function (row) {
          const answer=row.output || (['queued','running'].includes(row.status) ? '正在生成回答…' : '本次没有输出回答。');
          const rendered=window.KBMarkdown ? window.KBMarkdown.parse(answer,{safeText:true}) : escapeHtml(answer);
          output.innerHTML='<div class="kb-config-question">' + escapeHtml(question) + '</div><div class="kb-config-answer">' + rendered + '</div><p class="kb-muted">' + escapeHtml(row.error || '手动试用，不计入固定测试结果') + '</p>';
        });
        session.ready=ready;
      },'manual');
    };
    if (cancel) cancel.onclick=async function () {
      session.stopping=true;session.sync();
      if (!session.runId) return;
      try {session.cancelRunId=session.runId;await api('/admin/test-runs/' + encodeURIComponent(session.runId) + '/cancel',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});}
      catch (e) {if (configTestIsCurrent(session)) {session.stopping=false;session.sync();setMsg(e.message,true);}}
    };
    if (state.configTab==='test') session.load();
  }

  // 独立于问答整包的编辑区。每次保存提交打开草稿时的修订号。
  async function submitLexOperation(section,status,kind,body,current,refresh) {
    const key='correction-operation:'+String(state.me?.id || state.me?.username || '');
    sessionStorage.setItem(key,body.op_id);
    async function show(receipt) {
      if (!current()) return;
      if (receipt.status==='success') {
        sessionStorage.removeItem(key); await refresh(); setMsg('操作成功 · '+receipt.op_id);
      } else if (receipt.status==='failed') {
        sessionStorage.removeItem(key); status.textContent=receipt.result.message+' · '+receipt.op_id;
      } else pending();
    }
    function pending() {
      if (!current()) return;
      status.textContent='结果待核对 · '+body.op_id;
      const lookup=document.createElement('button');lookup.type='button';lookup.className='kb-btn';lookup.textContent='核对操作结果';
      lookup.onclick=async()=>{
        try {await show(await api('/config/correction/operations/'+encodeURIComponent(body.op_id)));}
        catch(error){if(current())status.textContent='待核对 · '+body.op_id+' · '+error.message;}
      };
      section.append(lookup);
    }
    try {
      const receipt=await api('/config/correction/'+kind,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      await show(receipt);
    } catch(error) {
      if (error.status && error.status<500) {sessionStorage.removeItem(key);status.textContent=error.message;}
      else pending();
    }
  }

  async function loadCorrection(panel, rev) {
    const token = {};
    panel.loadToken = token;
    const current = () => panel.isConnected && panel.loadToken === token && state.area === 'lexicon';
    let view;
    try { view = await api('/config/correction' + (rev == null ? '' : '?rev=' + encodeURIComponent(rev))); }
    catch (error) {
      if (current()) panel.innerHTML = pageHead('纠错词库', '') + '<p class="kb-err">' + escapeHtml(error.message) + '</p>';
      return;
    }
    if (!current()) return;
    state.lexDirty = false;
    const vocabulary = view.vocabulary;
    const editable = hasPerm('配置查看') && hasPerm('配置编辑') && rev == null;
    const termFields = [
      ['text','标准写法'],['term_id','词条 ID'],['domain','业务域'],['language','语言'],
      ['features','适用功能','list'],['readings','读音索引','list'],['source','依据章节'],['enabled','启用词条','bool']
    ];
    const ruleFields = [
      ['form','输入词形'],['target','目标标准词'],['rule_id','规则 ID'],['priority','优先级','number'],
      ['strategy','匹配方式',{exact:'精确',alias:'合法别称',phonetic:'近音',fuzzy:'模糊',protect:'保护'}],
      ['action','处置',{keep:'保留',auto:'自动采用',suggest:'仅建议'}],['scope','适用范围'],
      ['requires','正向条件','list'],['excludes','排除条件','list'],['positives','正例','list'],['negatives','反例','list'],
      ['source','依据章节'],['reviewed','已审核','bool'],['enabled','启用规则','bool']
    ];
    const paramFields = [
      ['near_pairs','近音映射（如 z/zh）','list'],['threshold','相似度阈值','number'],
      ['objects','业务对象','list'],['actions','动作槽位','list'],['amounts','金额问法','list'],['excludes','字面义排除','list']
    ];
    const sections = [{id:'entries',label:'词条与规则'},{id:'trials',label:'试跑与校验'},
      {id:'versions',label:'版本记录'},{id:'settings',label:'运行设置'}];
    const tools = '<div class="kb-lex-tools"><select data-lex-version aria-label="查看修订"></select><div data-lex-actions class="kb-actions"></div></div>';
    panel.innerHTML = pageHead('纠错词库', '', tools) +
      '<div class="kb-lex-context"><div data-lex-summary class="kb-lex-summary"></div><div class="kb-lex-feedback"><span role="status" data-lex-status></span></div></div>' +
      pageTabs(sections, panel.lexTab || 'entries', 'lex-tab') +
      '<section data-lex-pane="entries"><div class="kb-lex-list"><div class="kb-lex-searchbar"><label class="kb-lex-search">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>' +
      '<input type="search" data-lex-search aria-label="搜索词条或规则" placeholder="搜索标准词、输入词形或 ID"></label>' +
      '<select data-lex-filter aria-label="筛选内容类型"><option value="">全部类型</option><option value="terms">标准词</option><option value="rules">表达规则</option></select></div>' +
      '<div data-lex-entries></div></div><datalist id="kbLexTargets"></datalist><datalist id="kbLexSources"></datalist></section>' +
      '<section data-lex-pane="trials"></section><section data-lex-pane="versions"></section>' +
      '<section data-lex-pane="settings"><section class="kb-card kb-pad"><h3>匹配参数</h3><div data-lex-params class="kb-form-grid"></div></section></section>';
    const pane = id => panel.querySelector('[data-lex-pane="'+id+'"]');
    function openTab(id) {
      panel.lexTab = id;
      panel.querySelectorAll('[data-lex-pane]').forEach(node=>{node.hidden=node.dataset.lexPane!==id;});
      panel.querySelectorAll('[data-lex-tab]').forEach(btn=>{
        const selected=btn.dataset.lexTab===id;
        btn.classList.toggle('active',selected);
        btn.setAttribute('aria-pressed',String(selected));
      });
    }
    panel.querySelectorAll('[data-lex-tab]').forEach(btn=>{btn.onclick=()=>openTab(btn.dataset.lexTab);});
    openTab(panel.lexTab || 'entries');
    if (hasPerm('对话审计') && hasPerm('配置查看') && view.rev) {
      api('/admin/input-corrections/source/'+view.rev).then(link=>{
        if(!current())return;
        const b=document.createElement('button');b.className='kb-btn';b.textContent='查看该修订的受控来源';
        b.onclick=()=>{state.inputAudit={filters:{input_id:link.input_id,conversation_id:link.conv_id},pages:[]};
          state.qaSeg='inputs';gotoArea('qa');};
        pane('versions').append(b);
      }).catch(()=>{});
    }
    const pick = panel.querySelector('[data-lex-version]');
    pick.add(new Option('当前草稿',''));
    for (let i=view.latest_rev;i>0;i--) pick.add(new Option('修订 ' + i,i));
    pick.value = rev == null ? '' : String(rev);
    pick.onchange = () => {
      if (state.lexDirty && !window.confirm('放弃本页未保存的词库修改？')) { pick.value=rev == null ? '' : String(rev); return; }
      loadCorrection(panel, pick.value === '' ? null : Number(pick.value));
    };
    const summary = panel.querySelector('[data-lex-summary]');
    const liveVersion = view.release ?
      '<details class="kb-lex-live-id"><summary title="查看生效版本标识">修订 '+escapeHtml(view.release.rev)+'</summary><code>'+escapeHtml(view.release.release_id)+'</code></details>' :
      '<strong class="kb-lex-live unpublished">尚未发布</strong>';
    summary.innerHTML = '<div><span>生效词库</span>'+liveVersion+'</div>' +
      '<div><span>最新草稿</span><strong>修订 '+view.latest_rev+'</strong></div>' +
      (rev == null ? '' : '<div><span>正在查看</span><strong>只读修订 '+rev+'</strong></div>');
    const status = panel.querySelector('[data-lex-status]');
    status.textContent = ['已保存', ...view.problems].join(' · ');
    const opKey='correction-operation:'+String(state.me?.id || state.me?.username || '');
    const pendingId=sessionStorage.getItem(opKey);
    if(pendingId) {
      const lookup=document.createElement('button');lookup.type='button';lookup.textContent='核对上次操作';
      status.textContent='上次操作待核对 · '+pendingId;status.after(lookup);
      lookup.onclick=async()=>{
        try {
          const receipt=await api('/config/correction/operations/'+encodeURIComponent(pendingId));
          if(!current()) return;
          if(receipt.status==='pending') {status.textContent='结果待核对 · '+pendingId;return;}
          sessionStorage.removeItem(opKey);lookup.remove();
          status.textContent=(receipt.status==='success'?'上次操作已生效':receipt.result.message)+' · '+pendingId;
        } catch(error){status.textContent='待核对 · '+pendingId+' · '+error.message;}
      };
    }
    function dirty() { state.lexDirty = true; status.textContent = '有未保存修改'; }
    let hintNumber = 0;
    function refreshFieldOptions(key) {
      const options = new Map();
      if (key === 'target') {
        for (const term of vocabulary.terms) {
          if (term.term_id && term.enabled !== false) options.set(term.term_id, term.text || term.term_id);
        }
      } else {
        for (const entry of [...vocabulary.terms, ...vocabulary.rules]) {
          if (entry.source && !options.has(entry.source)) options.set(entry.source, entry.text || entry.form || entry.source);
        }
      }
      const list = panel.querySelector(key === 'target' ? '#kbLexTargets' : '#kbLexSources');
      list.replaceChildren(...Array.from(options, ([value, label]) => new Option(label, value)));
    }
    function fields(container, spec, row, stable, onEdit, type) {
      let sourceNote;
      spec.forEach(([key,label,kind]) => {
        const wrap = document.createElement('label');
        const caption = document.createElement('span');
        wrap.className = 'kb-field';
        wrap.dataset.lexControl = key;
        caption.className = 'kb-lex-caption';
        caption.textContent = label;
        wrap.append(caption);
        let field;
        if (typeof kind === 'object') {
          field = document.createElement('select');
          Object.entries(kind).forEach(([value,text]) => field.add(new Option(text,value)));
        } else {
          field = document.createElement(kind === 'list' ? 'textarea' : 'input');
          if (kind === 'number') { field.type = 'number'; field.step = 'any'; }
          if (kind === 'bool') {
            field.type = 'checkbox';
            wrap.classList.add('kb-lex-check');
          }
        }
        if (key === 'source' || key === 'target') {
          field.setAttribute('list', key === 'target' ? 'kbLexTargets' : 'kbLexSources');
          field.addEventListener('focus', () => refreshFieldOptions(key));
        }
        if (key === 'target') field.placeholder = '选择已有标准词，或输入词条 ID';
        field.dataset.lexField = key;
        if (kind === 'bool') field.checked = row[key] !== false && Boolean(row[key]);
        else field.value = kind === 'list' ? (row[key] || []).join('\n') : row[key] ?? '';
        field.disabled = !editable || (stable && (key === 'term_id' || key === 'rule_id'));
        field.oninput = () => {
          row[key] = kind === 'bool' ? field.checked : kind === 'number' ? field.valueAsNumber :
            kind === 'list' ? field.value.split('\n').map(x => x.trim()).filter(Boolean) : field.value;
          dirty();
          if (onEdit) onEdit();
          if (key === 'source') field.removeAttribute('aria-invalid');
          if ((key === 'action' || key === 'enabled') && sourceNote) sourceNote();
        };
        if (kind === 'bool') wrap.prepend(field);
        else wrap.append(field);
        if (key === 'scope' || key === 'source') wrap.classList.add('kb-lex-wide');
        if (key === 'source') {
          const badge = document.createElement('small'), hint = document.createElement('small');
          badge.className = 'kb-lex-requirement';
          caption.append(badge);
          hint.id = 'kbLexSourceHint' + (++hintNumber);
          caption.id = 'kbLexSourceLabel' + hintNumber;
          hint.className = 'kb-lex-help';
          field.setAttribute('aria-labelledby', caption.id);
          field.setAttribute('aria-describedby', hint.id);
          field.required = type === 'terms';
          field.placeholder = '选择已用章节，或粘贴文档路径#小节';
          sourceNote = () => {
            const auto = type === 'rules' && row.action === 'auto' && row.enabled !== false;
            badge.textContent = type === 'terms' ? '必填' : auto ? '发布前必填' : '选填';
            hint.textContent = type === 'terms' ? '填写定义这个标准词的业务文档章节，供编辑和发布时核对。' :
              auto ? '自动改写需有章节依据，发布前还要完成审核并提供正例、反例。' :
              row.action === 'auto' ? '规则已停用。再次启用并发布时，需要章节依据、审核和正反例。' :
              '仅建议或保留原词时，关联目标标准词即可，章节可留空。';
          };
          sourceNote();
          wrap.append(hint);
        }
        container.append(wrap);
      });
    }
    const entries=panel.querySelector('[data-lex-entries]');
    const search=panel.querySelector('[data-lex-search]');
    const filter=panel.querySelector('[data-lex-filter]');
    const savedRows = new Set([...vocabulary.terms, ...vocabulary.rules]);
    const domainNames={recharge:'充值',coupon:'券类',payout:'提现',vip:'VIP'};
    function showEntries(openRow) {
      entries.replaceChildren();
      const query=search.value.trim().toLowerCase();
      for (const [type,label,spec] of [['terms','标准词',termFields],['rules','表达规则',ruleFields]]) {
        if (filter.value && filter.value!==type) continue;
        const rows=vocabulary[type];
        const matches=rows.filter(row => !query || [row.text,row.form,row.term_id,row.rule_id,row.target].some(x=>x && x.toLowerCase().includes(query)));
        if (query && !matches.length) continue;
        const group=document.createElement('section');
        group.className='kb-lex-group';
        const header=document.createElement('header');
        header.innerHTML='<h3>'+label+' <span>'+matches.length+'</span></h3>';
        if (editable) addButton(type==='terms'?'新增标准词':'新增规则',()=>{
          const row=type==='terms'?{enabled:true,language:'zh'}:{enabled:true,reviewed:false,strategy:'exact',action:'suggest',priority:0};
          rows.push(row);search.value='';dirty();showEntries(row);
          entries.querySelector('details[open] input')?.focus();
        },header);
        group.append(header); entries.append(group);
        if (matches.length) {
          const columns=document.createElement('div');columns.className='kb-lex-columns';
          columns.innerHTML='<span>'+(type==='terms'?'标准写法':'输入词形')+'</span><span>'+(type==='terms'?'词条 ID':'规则 ID')+
            '</span><span>'+(type==='terms'?'业务域':'处置与目标词')+'</span><span>状态</span>';
          group.append(columns);
        }
        if (!matches.length) group.insertAdjacentHTML('beforeend',empty('暂无'+label));
        matches.forEach(row => {
          const details=document.createElement('details'), summary=document.createElement('summary');
          const describe = () => {
            const target=type==='rules' && vocabulary.terms.find(term=>term.term_id===row.target);
            const meta=type==='terms'?(domainNames[row.domain] || row.domain):[{suggest:'仅建议',auto:'自动采用',keep:'保留'}[row.action],target?.text || row.target].filter(Boolean).join(' · ');
            summary.innerHTML='<b class="kb-lex-name">'+escapeHtml(row.text || row.form || '新建'+label)+'</b><code class="kb-lex-id">'+
              escapeHtml(row.term_id || row.rule_id || '—')+'</code><span class="kb-lex-meta">'+(meta && type==='terms'?'<small>业务域 · </small>':'')+escapeHtml(meta || '—')+
              '</span><span class="kb-lex-state'+(row.enabled===false?' off':'')+'">'+(row.enabled===false?'已停用':'已启用')+'</span>';
          };
          describe(); details.append(summary);
          const grid=document.createElement('div'); grid.className='kb-form-grid kb-lex-editor';details.append(grid);
          function openFields() {
            if(details.open && !grid.childElementCount) fields(grid,spec,row,savedRows.has(row),describe,type);
          }
          details.open = row === openRow || Boolean(query && matches.length===1);
          details.ontoggle=openFields; openFields(); group.append(details);
        });
      }
      if (!entries.childElementCount) entries.innerHTML=empty('没有匹配的词条或规则');
    }
    const actions=panel.querySelector('[data-lex-actions]');
    function addButton(label,click,parent=actions) {
      const button=document.createElement('button'); button.type='button'; button.className='kb-btn';
      button.textContent=label; button.onclick=click; parent.append(button); return button;
    }
    search.oninput=filter.onchange=()=>showEntries();
    showEntries(); fields(panel.querySelector('[data-lex-params]'),paramFields,vocabulary.params,false);
    const validation=document.createElement('p'); validation.className='kb-lex-validation';pane('trials').append(validation);
    validation.textContent=view.validation ? '修订 '+view.rev+' 必测'+(view.validation.passed?'通过':'未通过')+' · '+
      view.validation.checks.map(c=>c.name+' '+(c.passed?'✓':'×')).join('，') : '本修订尚无必测结果';
    if (canDebug() && view.rev>0) {
      const group=document.createElement('section'); group.className='kb-card kb-pad';
      group.innerHTML='<h3>草稿试跑 · 修订 '+view.rev+'</h3><label class="kb-field">合成问句<textarea data-lex-query></textarea></label>' +
        '<details><summary>添加合成上下文</summary><label class="kb-field">最多三条完整回合（JSON 数组）<textarea data-lex-history></textarea></label></details><div data-trial-buttons class="kb-actions"></div><div data-trial-results></div>';
      pane('trials').append(group);
      for (const [mode,label] of [['free','自由试一句'],['suite','运行发布必测']]) {
        const btn=document.createElement('button'); btn.type='button';btn.className='kb-btn';btn.textContent=label; group.querySelector('[data-trial-buttons]').append(btn);
        btn.onclick=async()=>{
          if(state.lexDirty) { status.textContent='先保存词库修改再试跑'; return; }
          btn.disabled=true;
          try {
            const history=group.querySelector('[data-lex-history]').value.trim();
            const run=await api('/config/correction/trials',{method:'POST',headers:{'Content-Type':'application/json'},
              body:JSON.stringify({mode,rev:view.rev,query:group.querySelector('[data-lex-query]').value,history:history?JSON.parse(history):[]})});
            if(!current()) return;
            const results=group.querySelector('[data-trial-results]'); results.replaceChildren();
            for(const item of run.tests) {
              const info=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('pre');
              title.textContent=item.name+' · '+(item.passed?'通过':'未通过'); body.textContent=JSON.stringify(item,null,2); info.append(title,body);results.append(info);
            }
            status.textContent='试跑 '+run.run_id+' · 修订 '+run.rev;
            if(mode==='suite') validation.textContent='修订 '+run.rev+' 必测'+(run.passed?'通过':'未通过');
          } catch(error) {status.textContent=error.message;}
          finally {btn.disabled=false;}
        };
      }
    }
    const canPublishLex=hasPerm('配置查看') && hasPerm('配置发布') && hasPerm('Prompt查看');
    const settingsBox=document.createElement('section'); settingsBox.className='kb-card kb-pad';
    const settingsTitle=document.createElement('h3');settingsTitle.textContent='纠错运行设置'; settingsBox.append(settingsTitle);pane('settings').prepend(settingsBox);
    async function showSettings(){
      const settings=await api('/config/correction/settings');
      if(!current()) return;
      settingsBox.replaceChildren(settingsTitle);
      for(const [name,label] of [['enabled','新输入检测开关'],['wait_hours','确认卡默认时长（小时）']]) {
        const setting=settings[name],row=document.createElement('div'),title=document.createElement('h5');
        row.className='kb-lex-setting';title.textContent=label;
        const copy=document.createElement('div');copy.className='kb-lex-setting-copy';
        const values=document.createElement('p');
        values.textContent='生效值 '+setting.value+' · 拟变更值 '+setting.draft+' · 修订 '+setting.rev+
          (setting.actor?' · '+setting.actor+' · '+setting.changed_at:'');copy.append(title,values);row.append(copy);
        const edit=document.createElement('input');edit.setAttribute('aria-label',label+'拟变更值');
        if(name==='enabled') {edit.type='checkbox';edit.checked=setting.draft;} else {edit.type='number';edit.step='any';edit.value=setting.draft;}
        edit.disabled=!hasPerm('配置编辑');row.append(edit);
        for(const [path,text,allowed] of [['save','保存设置草稿',hasPerm('配置编辑')],['apply','使该项生效',canPublishLex]]) {
          if(!allowed) continue;
          const button=document.createElement('button');button.type='button';button.className='kb-btn';button.textContent=text;
          button.disabled=path==='apply' && setting.rev===setting.live_rev;
          button.onclick=async()=>{
            if(path==='apply' && !window.confirm(label+'：'+setting.value+' → '+setting.draft+'，用于之后的新输入。')) return;
            const payload={op_id:crypto.randomUUID(),name,expected_rev:setting.rev};
            if(path==='save') payload.value=name==='enabled'?edit.checked:edit.value===''?null:Number(edit.value);
            button.disabled=true;
            try {await submitLexOperation(row,status,'settings/'+path,payload,current,showSettings);}
            finally {button.disabled=false;}
          };row.append(button);
        }
        settingsBox.append(row);
      }
    }
    showSettings().catch(error=>{if(current()) settingsBox.append(document.createTextNode(error.message));});
    if (canPublishLex && view.rev>0) {
      const section=document.createElement('section'); section.className='kb-card kb-pad';
      const reviewBtn=document.createElement('button'); reviewBtn.type='button';reviewBtn.className='kb-btn';
      reviewBtn.textContent='审阅词库发布'; section.innerHTML='<h3>发布当前修订</h3>';section.append(reviewBtn); pane('versions').append(section);
      reviewBtn.onclick=async()=>{
        if(state.lexDirty) {status.textContent='请先保存词库草稿';return;}
        let review;
        try { review=await api('/config/correction/review?rev='+view.rev); }
        catch(error) { status.textContent=error.message;return; }
        if(!current()) return;
        section.replaceChildren();
        const title=document.createElement('h4'); title.textContent='审阅修订 '+review.rev;section.append(title);
        const diff=document.createElement('pre');
        diff.textContent=review.diffs.map(d=>d.id+'：'+JSON.stringify(d.before)+' → '+JSON.stringify(d.after)).join('\n') || '没有差异';
        section.append(diff);
        const checks=document.createElement('p');
        checks.textContent=review.validation ? review.validation.checks.map(c=>c.name+' '+(c.passed?'✓':'×')).join('，') : '缺少本修订必测结果';
        section.append(checks);
        const reason=document.createElement('input'); reason.placeholder='发布说明';reason.setAttribute('aria-label','发布说明');section.append(reason);
        const commit=document.createElement('button');commit.type='button';commit.className='kb-btn primary';commit.textContent='确认发布词库';section.append(commit);
        commit.disabled=!review.validation?.passed || review.problems.length>0 || review.rev!==view.latest_rev;
        commit.onclick=async()=>{
          if(!reason.value.trim()) {status.textContent='请填写发布说明';return;}
          commit.disabled=true;
          const opId=crypto.randomUUID(),body={op_id:opId,rev:review.rev,expected_release:review.active?.release_id || null,reason:reason.value};
          await submitLexOperation(section,status,'publish',body,current,()=>loadCorrection(panel));
        };
      };
    }
    if (view.release) {
      const versions=document.createElement('section');versions.className='kb-card kb-pad';
      const show=document.createElement('button');show.type='button';show.className='kb-btn';show.textContent='查看已发布词库';versions.innerHTML='<h3>已发布版本</h3>';versions.append(show);pane('versions').append(versions);
      show.onclick=async()=>{
        try {
          const list=await api('/config/correction/versions');
          if(!current()) return;
          const heading=document.createElement('h3');heading.textContent='已发布版本';versions.replaceChildren(heading);
          for(const row of list) {
            const line=document.createElement('div');line.className='kb-lex-release';
            const info=document.createElement('div');info.className='kb-lex-release-info';
            const version=document.createElement('strong');version.textContent='修订 '+row.rev;
            const ident=document.createElement('code');ident.textContent=row.release_id;
            const date=document.createElement('time');date.dateTime=row.created_at;date.textContent=fmtTime(row.created_at);
            const buttons=document.createElement('div');buttons.className='kb-actions';
            info.append(version,ident);line.append(info,date,buttons);
            addButton('查看快照',()=>{if(!state.lexDirty || window.confirm('放弃未保存的词库修改？')) loadCorrection(panel,row.rev);},buttons);
            if(canPublishLex && view.release.release_id!==row.release_id) {
              const revert=document.createElement('button');revert.type='button';revert.className='kb-btn';revert.textContent='比较并回退';
              revert.onclick=async()=>{
                if(state.lexDirty) {status.textContent='请先处理未保存修改';return;}
                const comparison=await api('/config/correction/review?rev='+row.rev);
                if(!current()) return;
                const detail=document.createElement('section'),head=document.createElement('h4'),diff=document.createElement('pre');
                detail.className='kb-lex-review';
                head.textContent='回退到修订 '+row.rev+'，替换当前词库草稿修订 '+view.latest_rev;
                diff.textContent=comparison.diffs.map(d=>d.id+'：'+JSON.stringify(d.before)+' → '+JSON.stringify(d.after)).join('\n');
                const reason=document.createElement('input');reason.placeholder='回退原因';reason.setAttribute('aria-label','回退原因');
                const confirm=document.createElement('button');confirm.type='button';confirm.textContent='确认回退并替换词库草稿';
                const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消回退';cancel.onclick=()=>detail.remove();
                const actions=document.createElement('div');actions.className='kb-actions';
                cancel.className='kb-btn';confirm.className='kb-btn danger';actions.append(cancel,confirm);
                detail.append(head,diff,reason,actions);line.after(detail);
                confirm.onclick=async()=>{
                  if(!reason.value.trim()) {status.textContent='请填写回退原因';return;}
                  confirm.disabled=true;
                  await submitLexOperation(detail,status,'rollback',{op_id:crypto.randomUUID(),target:row.release_id,reason:reason.value,
                    expected_release:view.release.release_id,expected_rev:view.latest_rev,replace_draft:true},current,()=>loadCorrection(panel));
                };
              };buttons.append(revert);
            }
            versions.append(line);
          }
        } catch(error) {status.textContent=error.message;}
      };
    }
    if (!view.release) pane('versions').insertAdjacentHTML('beforeend',empty('尚无已发布版本'));
    if (editable) {
      if (!vocabulary.terms.length && !vocabulary.rules.length) {
        const seed=addButton('载入首发草稿',async()=>{
          try {
            const template=await api('/config/correction/first-draft');
            if (!current() || vocabulary.terms.length || vocabulary.rules.length) return;
            vocabulary.terms.push(...template.terms); vocabulary.rules.push(...template.rules);
            dirty(); showEntries(); seed.hidden=true;
          } catch(error) { status.textContent=error.message; }
        });
      }
      const save=addButton('保存词库草稿',async()=>{
        const missingSource=vocabulary.terms.find(term=>!term.source?.trim());
        if (missingSource) {
          openTab('entries');search.value='';
          if (filter.value==='rules') filter.value='terms';
          showEntries(missingSource);
          const sourceField=entries.querySelector('details[open] [data-lex-field="source"]');
          sourceField.setAttribute('aria-invalid','true');
          status.textContent='请为「'+(missingSource.text || missingSource.term_id || '新标准词')+'」填写依据章节，再保存草稿。';
          sourceField.focus();
          return;
        }
        save.disabled=true;
        try {
          const result=await api('/config/correction',{method:'PUT',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({expected_rev:view.rev,vocabulary})});
          if (current()) { state.lexDirty=false; await loadCorrection(panel); }
        } catch (error) {
          if (current()) {
            status.textContent=error.message;
            if (error.status===409) {
              const latest=await api('/config/correction');
              if (current()) {
                const diff=document.createElement('details'), heading=document.createElement('summary'), body=document.createElement('pre');
                heading.textContent='查看最新修订 '+latest.rev; body.textContent=JSON.stringify(latest.vocabulary,null,2);
                diff.append(heading,body); status.append(diff);
              }
            }
          }
        } finally { save.disabled=false; }
      });
      save.classList.add('primary');
    }
  }

  function configColumns(cfg) {
    const edit = cfg.editable || {};
    const visible = cfg.visible || {};
    const wr = cfg.draft || cfg.writable || {};
    const published = cfg.published || {};
    const oldPrompts = Object.fromEntries((cfg.published_prompts || []).map(function (slot) { return [slot.id,slot.text]; }));
    function mark(key, next, before, category) {
      return cfg.draft && !sameConfigValue(next,before) ? '<span class="kb-draft-mark" data-draft-field="' + escapeHtml(key) + '">' + category + ' · 草稿</span>' : '';
    }
    const params = Object.keys(wr).filter(function (k) { return !isLongField(k) && k !== 'history_turns'; }).map(function (k) {
      return '<label class="kb-field"><span>' + escapeHtml(fieldLabel(k)) + mark(k,wr[k],published[k],'参数') + '</span><input type="number" step="' + (k === "temperature" ? "0.1" : "1") + '" name="' + k + '" value="' + escapeHtml(wr[k]) + '"' + (edit.config ? '' : ' readonly data-cfg-ro') + '></label>';
    }).join("");
    const locked = edit.config ? '' : ' readonly data-cfg-ro';
    function budgetFields(prefix, values, labels) {
      return '<div class="kb-form-grid">' + Object.keys(labels).map(function (k) {
        return '<label class="kb-field"><span>' + labels[k] + mark(prefix + k,values[k],(published[prefix === 'budget_' ? 'recall_budget' : 'test_budget'] || {})[k],'参数') + '</span><input type="number" min="1" name="' + prefix + k + '" value="' + escapeHtml(values[k] == null ? '' : values[k]) + '"' + locked + '></label>';
      }).join('') + '</div>';
    }
    const runtime = visible.config ? '<section class="kb-card kb-pad"><div class="kb-section-head"><h3>运行参数</h3>' + badge(edit.config ? '可编辑' : '只读', 'muted') + '</div><div class="kb-form-grid">' + params + '</div>' +
      '<p class="kb-muted">当前上下文固定最多 10 个完整回合 / 5000 tokens；旧历史轮数配置已停用。</p><label class="kb-check"><input type="checkbox" name="history_recovery"' + (cfg.history_recovery === false ? '' : ' checked') + (edit.config ? '' : ' disabled') + '>允许查找更早的聊天记录' + mark('history_recovery',cfg.history_recovery,published.history_recovery,'参数') + '</label><p class="kb-muted">多步历史追溯：当前上下文不足时，继续搜索和读取本会话更早的记录，找到所需内容或达到上限后停止。停用后仍保留当前上下文。</p>' +
      '<label class="kb-field"><span>历史追溯预算' + mark('recall_budget',cfg.recall_budget,published.recall_budget,'参数') + '</span><select name="recall_budget_mode"' + (edit.config ? '' : ' disabled') + '><option value="default"' + (cfg.recall_budget == null ? ' selected' : '') + '>使用系统默认有限预算</option><option value="custom"' + (cfg.recall_budget != null ? ' selected' : '') + '>自定义预算</option></select></label><p class="kb-muted">系统默认预算有明确上限，不代表无限。启用追溯并选择自定义时，以下四项必须填写完整。</p><div id="cfgRecallBudget">' +
      budgetFields('budget_', cfg.recall_budget || {}, {calls:'搜索 / 读取调用次数上限',steps:'追溯决策步骤上限',parallel:'同时派发的最大调用数',tokens:'读取历史内容的 token 上限'}) + '</div>' +
      '<h4>隔离测试预算</h4>' + budgetFields('test_', cfg.test_budget || {}, {calls:'模型/工具调用上限',steps:'步骤上限',tokens:'估算 token 上限',timeout_seconds:'总截止（秒）'}) + '</section>' : '';
    const ro = readonlyRows(cfg.readonly || {}).map(function (r) { return '<div class="kb-kv"><b>' + escapeHtml(r[0]) + '</b><span>' + escapeHtml(r[1]) + '</span></div>'; }).join('');
    const rules = (cfg.fixed_rules || []).map(function (r) { return '<div class="kb-kv"><b>' + escapeHtml(r.title) + '</b><span>' + escapeHtml(r.value) + '</span></div>'; }).join('');
    const canSave = edit.config || edit.prompt;
    const canPublish = hasPerm('配置发布') && visible.config && visible.prompt;
    const tabs = [];
    if (visible.config) tabs.push({id:'runtime',label:'运行参数'});
    if (visible.prompt || visible.config) tabs.push({id:'prompts',label:visible.prompt && visible.config ? 'Prompt 与话术' : visible.prompt ? 'Prompt' : '固定话术'});
    tabs.push({id:'test',label:'测试'},{id:'versions',label:'版本管理'});
    if (canDebug()) tabs.push({id:'debug',label:'高级调试'});
    if (!tabs.some(function (t) { return t.id === state.configTab; })) state.configTab = tabs[0].id;
    return '<form id="cfgForm" class="kb-config-workspace" data-rev="' + cfg.draft_rev + '"><div class="kb-config-status"><div><span class="kb-eyebrow">CONFIGURATION</span><h3>' + (cfg.draft ? '草稿待发布' : '当前生效配置') + '</h3><p class="kb-muted">生效包 <span class="kb-mono">' + escapeHtml(cfg.package_id) + '</span> · 草稿修订 ' + cfg.draft_rev + '</p></div>' +
      '<div class="kb-actions">' + (canSave ? '<button class="kb-btn primary" type="submit" id="cfgSave">保存草稿</button>' : '') + (canPublish ? '<button class="kb-btn" type="button" id="cfgPublish">审阅发布</button>' : '') +
      (cfg.draft && edit.config && edit.prompt ? '<button class="kb-btn" type="button" id="cfgDiscard">取消草稿</button>' : '') + '</div></div>' +
      configCompatibilityHtml(cfg) + pageTabs(tabs, state.configTab, 'config-tab') +
      (visible.config ? '<div data-config-panel="runtime" class="kb-config-layout">' + runtime + '<aside class="kb-config-aside"><section class="kb-card kb-pad"><h3>系统约束</h3><p class="kb-muted">固定规则与当前环境。</p>' + ro + rules + '<p class="kb-muted">' + escapeHtml(cfg.key_note) + '</p></section></aside></div>' : '') +
      '<div data-config-panel="prompts" class="kb-config-editor">' + configPromptEditorHtml(cfg) + '</div>' +
      '<div data-config-panel="test" class="kb-config-editor">' + configTestHtml(cfg) + '</div>' +
      '<div data-config-panel="versions" class="kb-config-editor"><section class="kb-card kb-version-workspace">' +
      configVersionsHtml(cfg) + '</section></div></form>' +
      (canDebug() ? '<section id="cfgDebugPanel" hidden></section>' : '');
  }

  function poolText(items) {
    return (items || []).map(function (x) {
      return (x.enabled === false ? "0" : "1") + "|" + (x.text || "");
    }).join("\n");
  }

  function parsePool(text) {
    return String(text || "").split("\n").filter(function (line) { return line.trim(); }).map(function (line) {
      var bar = line.indexOf("|");
      var on = bar < 0 || line.slice(0, bar) !== "0";
      return { text: bar < 0 ? line : line.slice(bar + 1), enabled: on };
    });
  }

  /* Prompt 按全文撑开，避免框内再出一条滚动。 */
  function fitPrompt(node) {
    node.style.minHeight = "0px";
    node.style.height = "1px";
    var full = node.scrollHeight;
    node.style.minHeight = "";
    node.style.height = full + "px";
  }

  function setConfigTab(tab) {
    if (tab === 'debug' && !canDebug()) return;
    state.configTab = tab;
    const form = document.getElementById('cfgForm');
    if (!form) return;
    form.querySelectorAll('[data-config-panel]').forEach(function (panel) { panel.hidden = panel.dataset.configPanel !== tab; });
    form.querySelectorAll('[data-config-tab]').forEach(function (btn) {
      const selected = btn.dataset.configTab === tab;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });
    const debug = document.getElementById('cfgDebugPanel');
    if (debug) debug.hidden = tab !== 'debug';
    if (tab !== 'debug') { state.debugRead = null; state.debugComparison = null; state.debugLoadToken = null; }
    else pageDebug();
    const publish=document.getElementById('cfgPublish');
    if (publish) publish.hidden=['versions','test','prompts','debug'].includes(tab);
    const save=document.getElementById('cfgSave');if (save) save.hidden=['prompts','test','debug'].includes(tab);
    if (tab==='versions' && form.ensureVersionSelection) form.ensureVersionSelection();
    if (tab==='test' && state.configTest && state.configTest.form===form && state.configTest.load) state.configTest.load();
  }

  function bindConfig() {
    const form = document.getElementById('cfgForm');
    if (!form) return;
    async function refreshAfterChange(message) {
      if (form.isConnected) {
        state.configDirty = false;
        await pageConfig();
      }
      setMsg(message);
    }
    setConfigTab(state.configTab);
    const budgetMode = form.querySelector('[name=recall_budget_mode]');
    function showRecallBudget() {
      const fields = document.getElementById('cfgRecallBudget');
      if (!fields || !budgetMode) return;
      fields.hidden = budgetMode.value === 'default';
      fields.querySelectorAll('input').forEach(function (node) { node.disabled = fields.hidden || !state.configView.editable.config; });
    }
    if (budgetMode) budgetMode.onchange = showRecallBudget;
    showRecallBudget();
    form.querySelectorAll('[data-config-tab]').forEach(function (btn) { btn.onclick = function () { setConfigTab(btn.dataset.configTab); }; });
    form.addEventListener('invalid', function (event) {
      const panel = event.target.closest('[data-config-panel]');
      if (panel) setConfigTab(panel.dataset.configPanel);
    }, true);
    bindConfigTests(form, state.configView);
    bindConfigVersions(form, state.configView);
    bindConfigPromptEditor(form);
    form.markConfigDirty=function () {
      state.configDirty=true;const status=document.getElementById('cfgEditorSaveState');if (status) status.textContent='有未保存修改';
      if (state.configTest && state.configTest.form===form) state.configTest.sync();
    };
    form.querySelectorAll('[data-config-edit]').forEach(function (btn) { btn.onclick=function () { setConfigTab('prompts'); }; });
    form.addEventListener('input', function (event) {
      if (event.target.name === 'publish_reason' || event.target.hasAttribute && event.target.hasAttribute('data-config-ui') || event.target.closest('[data-config-panel="test"]')) return;
      form.markConfigDirty();
    });
    let saving=false;
    form.saveConfig=async function (goTest) {
      if (saving || form.reportValidity && !form.reportValidity()) return;
      const cfg=state.configView, body=configDraftBody(form,cfg);
      if (Object.keys(body).length===1) {
        state.configDirty=false;if (state.configTest && state.configTest.form===form) state.configTest.sync();
        if (goTest) setConfigTab('test');setMsg('没有新的修改，当前已保存内容保持不变');return;
      }
      saving=true;
      const buttons=Array.from(form.querySelectorAll('[data-config-save],[data-config-save-test],[type=submit]'));
      buttons.forEach(function (btn) { btn.disabled=true; });
      try {
        await api('/config',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        if (form.isConnected && state.area==='config' && state.configView===cfg) {
          if (goTest) state.configTab='test';
          await refreshAfterChange('已存成草稿，请测试当前修订后再发布');
        }
      } catch (e) { setMsg(e.message + '，未保存',true); }
      finally { saving=false;buttons.forEach(function (btn) { btn.disabled=false; }); }
    };
    form.onsubmit=function (ev) { ev.preventDefault();return form.saveConfig(false); };
    form.querySelectorAll('[data-config-save]').forEach(function (btn) { btn.onclick=function () { return form.saveConfig(false); }; });
    form.querySelectorAll('[data-config-save-test]').forEach(function (btn) { btn.onclick=function () { return form.saveConfig(true); }; });
    const prepare=document.getElementById('cfgPrepare');
    if (prepare) prepare.onclick=async function () {
      if (state.configDirty) { setMsg('有未保存修改，请先保存草稿再补齐协议',true);return; }
      if (prepare.disabled) return;
      prepare.disabled=true;
      try {
        const out=await api('/config/prepare-candidate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev:Number(form.dataset.rev)})});
        if (form.isConnected && state.area==='config') state.configTab='test';
        await refreshAfterChange('原正文已保留，协议已补齐为草稿修订 ' + out.draft_rev + '，请重新运行发布必测');
      } catch (e) { setMsg(e.message,true); }
      prepare.disabled=false;
    };
    const pub = document.getElementById('cfgPublish');
    if (pub) pub.onclick = async function () {
      if (pub.disabled) return;
      if (state.configDirty) { setMsg('页面有未保存修改，请先保存草稿再审阅', true); return; }
      const cfg = state.configView;
      if (!cfg.draft) { setMsg('没有可发布的草稿', true); return; }
      setConfigTab('versions');
      if (form.openDraftVersion) form.openDraftVersion();
      if (cfg.compatibility && !cfg.compatibility.ok) {
        if (form.setDraftReadiness) form.setDraftReadiness({ready:false,message:'草稿需要先保留正文并补齐协议，再测试新修订'});
        setMsg('草稿需要先补齐协议，再测试并发布',true);return;
      }
      let readiness;
      pub.disabled=true;
      try { readiness=await api('/config/release-check?rev=' + cfg.draft_rev); }
      catch (e) { if (form.isConnected) { setMsg(e.message,true);if (form.setDraftReadiness) form.setDraftReadiness({ready:false,message:e.message}); }return; }
      finally { pub.disabled=false; }
      if (!form.isConnected || state.area!=='config' || state.configView!==cfg || state.configDirty) return;
      if (readiness.rev!==cfg.draft_rev) { setMsg('发布校验修订不一致，请刷新后重试',true);return; }
      if (form.setDraftReadiness) form.setDraftReadiness(readiness);
      if (!readiness.ready) {
        document.getElementById('cfgTestChecks').textContent='暂不能发布：' + readiness.message;
        setMsg('暂不能发布：' + readiness.message,true);return;
      }
      let changes;
      try { changes=configReviewChanges(cfg); } catch (e) { setMsg(e.message,true);return; }
      const saved=state.publishReview && state.publishReview.rev===cfg.draft_rev ? state.publishReview : {rev:cfg.draft_rev,reason:''};
      state.publishReview=saved;
      const dialog=openDrawer('发布草稿 · 修订 ' + cfg.draft_rev,
        '<dl class="kb-publish-summary"><div><dt>修改内容</dt><dd>' + escapeHtml(configChangeSummary(changes)) + '</dd></div><div><dt>测试状态</dt><dd>' + badge('发布校验通过','ok') + '</dd></div></dl>' +
        ((readiness.warnings || []).length ? '<p class="kb-warn">' + escapeHtml(readiness.warnings.join('；')) + '</p>' : '') +
        '<label class="kb-field"><span>发布说明（必填）</span><textarea name="publish_reason" id="cfgReason" placeholder="说明本次修改的目的与验证范围" required>' + escapeHtml(saved.reason) + '</textarea></label>' +
        '<p class="kb-muted">确认后，此草稿将成为当前生效版本。</p><div id="cfgPubResult" class="kb-err" role="alert"></div>' +
        '<div class="kb-actions kb-publish-actions"><button type="button" class="kb-btn" id="cfgCancelPublish">取消</button><button type="button" class="kb-btn primary" id="cfgConfirmPublish">确认发布</button></div>');
      dialog.classList.add('kb-publish-dialog');
      const reasonInput=dialog.querySelector('#cfgReason'), confirm=dialog.querySelector('#cfgConfirmPublish');
      const cancel=dialog.querySelector('#cfgCancelPublish'), close=dialog.querySelector('#kbDrawerClose'), resultBox=dialog.querySelector('#cfgPubResult');
      let busy=false;
      reasonInput.oninput=function () { saved.reason=reasonInput.value;resultBox.textContent=''; };
      reasonInput.focus();
      cancel.onclick=function () { saved.reason=reasonInput.value;dialog.close(); };
      dialog.addEventListener('cancel',function (event) { if (busy) event.preventDefault(); });
      dialog.addEventListener('close',function () { saved.reason=reasonInput.value; });
      const opId=state.publishOperation && state.publishOperation.rev===cfg.draft_rev ? state.publishOperation.id : 'ui-' + crypto.randomUUID();
      state.publishOperation={id:opId,rev:cfg.draft_rev};
      confirm.onclick=async function () {
        if (busy) return;
        const reason=reasonInput.value.trim();saved.reason=reasonInput.value;
        if (!reason) { resultBox.textContent='请填写发布说明';reasonInput.focus();return; }
        if (state.configDirty || state.configView!==cfg || !form.isConnected || state.area!=='config') { resultBox.textContent='配置已变化，请关闭后重新审阅';return; }
        function pending(value) { busy=value;confirm.disabled=value;cancel.disabled=value;close.disabled=value;reasonInput.disabled=value;confirm.textContent=value ? '发布中…' : '确认发布'; }
        async function complete(message) {
          if (state.publishOperation && state.publishOperation.id===opId) state.publishOperation=null;
          state.publishReview=null;dialog.close();state.configTab='versions';await refreshAfterChange(message);
        }
        pending(true);resultBox.textContent='';
        try {
          const result=await api('/config/publish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev:cfg.draft_rev,op_id:opId,reason:reason})});
          await complete('已发布，新接受的提问使用这一版。' + (result.warnings || []).join('；'));
        } catch (e) {
          try {
            const done=await api('/config/ops/' + encodeURIComponent(opId));
            if (done.status==='done' && done.operation==='publish' && done.source_rev===cfg.draft_rev) { await complete('已核实发布成功：' + done.package_id);return; }
          } catch (_) { /* 保留同一操作编号，避免未确认结果重复发布。 */ }
          resultBox.textContent=e.message + ' · 操作号 ' + opId;pending(false);
        }
      };
    };
    const discard = document.getElementById('cfgDiscard');
    if (discard) discard.onclick = async function () {
      try { await api('/config/discard', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev:Number(form.dataset.rev)})}); await refreshAfterChange('草稿已取消，已恢复当前生效内容'); } catch (e) { setMsg(e.message,true); }
    };
    form.restoreVersion=async function (btn) {
      if (state.configDirty) { setMsg('请先保存或丢弃页面修改',true); return; }
      if (state.configView.draft && !window.confirm('当前已有草稿。恢复此历史版本将替换当前草稿，是否继续？')) return;
      btn.disabled=true;
      try { await api('/config/restore-draft', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({package_id:btn.dataset.restore,rev:Number(form.dataset.rev)})}); await refreshAfterChange('历史整包已准备为草稿，请测试并审阅后发布'); } catch (e) { setMsg(e.message,true);btn.disabled=false; }
    };
    form.querySelectorAll('[data-restore]').forEach(function (btn) { btn.onclick=function () { return form.restoreVersion(btn); }; });
  }

  /* ---------- 调试（A11）：隔离测试，不写生产消息 ---------- */
  async function pageDebug() {
    if (!isDebugWorkspace()) return;
    const pane = document.getElementById('cfgDebugPanel'), cfg = state.configView;
    if (!pane || !cfg) return;
    if (pane.debugConfig === cfg && pane.debugSource === state.debugSource && pane.debugReady) {
      pane.querySelector('#dbgUnsaved').hidden = !state.configDirty;
      if (state.debugRunId) await showTestRun(state.debugRunId);
      return;
    }
    const token = {}; state.debugLoadToken = token;
    pane.innerHTML = '<div class="kb-debug-intro"><div><h3>高级调试</h3><p class="kb-muted">定位具体处理步骤，或维护测试用例。日常草稿验收请使用配置「测试」。</p>' +
      '<p id="dbgUnsaved" class="kb-warn"' + (state.configDirty ? '' : ' hidden') + '>当前有未保存修改；调试仅使用已保存修订，不包含未保存输入。</p>' +
      '</div><button type="button" class="kb-btn" id="dbgBackTest">返回配置测试</button></div><div id="dbgBody">' + listState('loading') + '</div>';
    pane.querySelector('#dbgBackTest').onclick = function () { setConfigTab('test'); };
    let cases;
    try { cases = await api('/admin/test-cases'); }
    catch (e) { if (pane.isConnected && isDebugWorkspace() && state.debugLoadToken === token) pane.querySelector('#dbgBody').innerHTML = listError(e); return; }
    if (!pane.isConnected || !isDebugWorkspace() || state.configView !== cfg || state.debugLoadToken !== token) return;
    pane.debugConfig = cfg; pane.debugSource = state.debugSource; pane.debugReady = true;
    const slots = (cfg.prompts || []).filter(function (s) { return s.connected; });
    document.getElementById('dbgBody').innerHTML = '<div class="kb-debug-layout"><section class="kb-card kb-pad"><div class="kb-section-head"><h3>测试输入</h3>' + badge('修订 ' + cfg.draft_rev,'muted') + '</div><form id="dbgForm" class="kb-pad" style="padding:0">' +
      '<div class="kb-form-grid"><label class="kb-field"><span>执行模式</span><select name="mode"><option value="slot">单职责测试</option><option value="chain">整链路测试</option></select></label><label class="kb-field"><span>职责槽位</span><select name="slot">' + slots.map(function (s) { return '<option value="' + s.id + '">' + escapeHtml(s.title) + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="kb-field"><span>已保存用例</span><select name="case_id"><option value="">手工输入</option>' + (cases.items || []).map(function (c) { return '<option value="' + escapeHtml(c.id) + '">' + (c.critical ? '必测 · ' : '') + escapeHtml(c.title) + '</option>'; }).join('') + '</select></label><label class="kb-field"><span>输入正文</span><textarea name="input" placeholder="输入要验证的问题或职责材料" required></textarea></label>' +
      '<details class="kb-slot"><summary>知识材料与调用方式</summary><div class="kb-pad"><label class="kb-field"><span>合成材料，每段之间空一行</span><textarea name="materials" placeholder="测试材料不进入正式知识库"></textarea></label>' + ((hasPerm('知识问答') || hasPerm('知识源查看')) ? '<label class="kb-check"><input type="checkbox" name="real_knowledge">读取真实受控知识（使用模型/工具额度）</label>' : '') + '<label class="kb-check"><input type="checkbox" name="simulate">标记为模拟依赖测试（不能作为发布通过证据）</label></div></details>' +
      (hasPerm('对话审计') ? '<details class="kb-slot"><summary>选取真实对话快照</summary><div class="kb-pad"><label class="kb-field"><span>会话编号</span><input name="conv_id" placeholder="仅带入勾选的消息"></label><button class="kb-btn" type="button" id="dbgLoadSource">读取并选择消息</button><div id="dbgMessages"></div></div></details>' : '') +
      '<p class="kb-muted">预算：最多 ' + (cfg.test_budget || {}).calls + ' 次调用，' + (cfg.test_budget || {}).timeout_seconds + ' 秒。打开和保存不调用模型，点击开始才执行。</p><button class="kb-btn primary" type="submit">开始测试</button></form></section><section class="kb-card kb-pad kb-debug-result"><div class="kb-section-head"><h3>执行结果</h3><span id="dbgStatus"></span></div><div id="dbgOut">' + empty('选择输入后开始测试。可从下方记录恢复查看。') + '</div></section></div>' +
      (hasPerm('配置发布') ? '<details class="kb-slot kb-debug-record"><summary>建立发布必测用例</summary><form id="dbgCase" class="kb-pad"><div class="kb-form-grid"><label class="kb-field"><span>用例名称</span><input name="title" required></label><label class="kb-field"><span>预期 Route</span><select name="route"><option value="ack">ack · 确认</option><option value="knowledge_query">knowledge_query · 知识问答</option><option value="out_of_scope">out_of_scope · 越界</option><option value="unclear">unclear · 澄清</option><option value="smalltalk">smalltalk · 闲聊</option><option value="conversation_task">conversation_task · 对话任务</option></select></label></div><label class="kb-field"><span>固定输入</span><textarea name="input" required></textarea></label><div class="kb-form-grid"><label class="kb-field"><span>用例模式</span><select name="mode"><option value="slot">单职责</option><option value="chain">整链路</option></select></label><label class="kb-field"><span>职责 ID</span><input name="slot" value="router" placeholder="router / task_prep / rewriter…"></label></div><label class="kb-field"><span>必要断言 JSON（可选，覆盖预期 Route）</span><textarea name="assertions" placeholder="{&quot;schema_ok&quot;:true}"></textarea></label><label class="kb-field"><span>用例知识材料，每段空一行</span><textarea name="materials" placeholder="随用例版本冻结；修改材料请建立新版本"></textarea></label><label class="kb-check"><input name="critical" type="checkbox" checked>关键必测</label><button class="kb-btn" type="submit">保存用例</button><p class="kb-muted">预期由实际输出验证。已有用例不能通过同编号覆盖来降低门禁。</p></form></details>' : '') +
      '<section class="kb-card kb-debug-record"><div class="kb-card-h">测试记录<div class="kb-actions"><button class="kb-btn" id="dbgCompare" type="button">对比所选两次</button><button class="kb-btn" id="dbgRefresh" type="button">刷新记录</button></div></div><div id="dbgRuns"></div><div id="dbgComparison" class="kb-pad" hidden></div></section>';
    const form = document.getElementById('dbgForm');
    const source = state.debugSource;
    if (source) {
      form.elements.input.value=source.input;
      if (form.elements.conv_id) form.elements.conv_id.disabled=true;
      form.insertAdjacentHTML('afterbegin','<div class="kb-block"><h3>带入执行 ' + escapeHtml(source.exec_id) + '</h3><p class="kb-muted">仅复制本次执行关联消息；不包含整段历史。请勾选需要的正文。</p>' + source.message_ids.map(function (id) { return '<label class="kb-check"><input type="checkbox" data-message="' + escapeHtml(id) + '" checked>' + escapeHtml(id) + '</label>'; }).join('') + '<button class="kb-btn" id="dbgClearSource" type="button">改用手工输入</button></div>');
      document.getElementById('dbgClearSource').onclick=function () { state.debugSource=null; pageDebug(); };
    }
    form.elements.mode.onchange = function () { form.elements.slot.disabled = form.elements.mode.value === 'chain'; };
    form.elements.case_id.onchange = function () { const item = (cases.items || []).find(function (c) { return c.id === form.elements.case_id.value; }); if (item) { form.elements.input.value=item.input; form.elements.mode.value=item.mode; form.elements.slot.value=item.slot; form.elements.materials.value=(item.materials || []).map(function (m) {return typeof m === 'string' ? m : m.content || '';}).join('\n\n'); } form.elements.mode.onchange(); form.elements.input.readOnly=!!item; form.elements.materials.readOnly=!!item; };
    const load = document.getElementById('dbgLoadSource');
    if (load && source) load.disabled=true;
    if (load) load.onclick = async function () {
      const box = document.getElementById('dbgMessages'); box.innerHTML=listState('loading');
      try {
        const detail = await api('/admin/conversations/' + encodeURIComponent(form.elements.conv_id.value));
        const messages = [];
        (detail.rounds || []).forEach(function (r) { if (r.user) messages.push(Object.assign({role:'User'},r.user)); (r.versions || []).forEach(function (v) { messages.push(Object.assign({role:'Assistant · v' + v.version_no},v)); }); });
        box.innerHTML = messages.map(function (m) { return '<label class="kb-source-pick"><input type="checkbox" data-message="' + escapeHtml(m.msg_id) + '"><div><strong>' + escapeHtml(m.role) + '</strong><p>' + escapeHtml(m.content) + '</p></div></label>'; }).join('') || empty('没有可选择的消息。');
      } catch (e) { box.innerHTML=listError(e); }
    };
    form.onsubmit = async function (ev) {
      ev.preventDefault(); const data = new FormData(form); const btn = form.querySelector('[type=submit]'); btn.disabled=true;
      try {
        const row = await api('/admin/test-runs', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({input:data.get('input'),mode:data.get('mode'),slot:data.get('slot') || 'router',case_id:data.get('case_id'),exec_id:source ? source.exec_id : '',conv_id:source ? source.conv_id : data.get('conv_id') || '',message_ids:Array.from(form.querySelectorAll('[data-message]:checked')).map(function (n) { return n.dataset.message; }),simulate_tool:!!data.get('simulate'),real_knowledge:!!data.get('real_knowledge'),materials:data.get('case_id') ? undefined : String(data.get('materials') || '').split(/\n\s*\n/).filter(Boolean).map(function (text) { return {content:text}; }),rev:cfg.draft_rev})});
        state.debugRunId=row.id; await showTestRun(row.id); await debugRecords();
      } catch (e) { setMsg(e.message,true); } finally { btn.disabled=false; }
    };
    const caseForm=document.getElementById('dbgCase');
    if (caseForm) caseForm.onsubmit=async function (ev) { ev.preventDefault(); const data=new FormData(caseForm); try { await api('/admin/test-cases',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:data.get('title'),input:data.get('input'),mode:data.get('mode'),slot:data.get('slot') || 'router',critical:!!data.get('critical'),materials:String(data.get('materials') || '').split(/\n\s*\n/).filter(Boolean).map(function (text) {return {content:text};}),assertions:data.get('assertions').trim() ? JSON.parse(data.get('assertions')) : {route:data.get('route')}})}); pane.debugReady=false; await pageDebug(); setMsg('用例已保存，请选择后运行'); } catch (e) { setMsg(e.message,true); } };
    document.getElementById('dbgRefresh').onclick=debugRecords;
    document.getElementById('dbgCompare').onclick=async function () {
      const ids=Array.from(document.querySelectorAll('[data-compare]:checked')).map(function (n) { return n.dataset.compare; });
      if (ids.length !== 2) { setMsg('请选择两条测试记录',true); return; }
      await showTestComparison(ids,document.getElementById('dbgComparison'));
    };
    await debugRecords(); if (state.debugRunId) await showTestRun(state.debugRunId);
  }

  function testRunHtml(row) {
    const facts=row.execution_facts || {},usage=row.usage || {};
    const assertions=Object.keys(row.assertion_results || {}).map(function (key) {
      return kv(key,row.assertion_results[key] ? '达到预期' : '未达到预期');
    }).join('');
    const groups=((row.view || {}).groups || []).map(function (group) {
      return '<details class="kb-slot"><summary>'+escapeHtml(group.title)+'</summary>'+(group.items || []).map(function (item) {
        return kv(item.label,item.text);
      }).join('')+'</details>';
    }).join('');
    return '<p class="kb-mono">'+escapeHtml(row.id)+' · 修订 '+escapeHtml(row.against_rev)+
      (row.stale ? ' · 针对旧修订' : '')+'</p><div class="kb-form-grid"><div>'+kv('结构校验',row.schema_ok == null ? '未完成' : row.schema_ok ? '通过' : '未通过')+
      kv('业务解决',facts.biz_result === 'partial' ? '部分回答' : row.biz_resolved == null ? '未判定' : row.biz_resolved ? '已回答' : '未回答')+'</div><div>'+
      kv('发布断言',row.case_id ? row.passed ? '符合预期' : '未达到预期' : '未关联用例')+
      kv('调用 / 耗时',usage.calls == null ? '执行中' : usage.calls+' 次 / '+(row.elapsed_ms == null ? '执行中' : row.elapsed_ms+' ms'))+
      kv('预算估算',usage.estimated_tokens == null ? '未记录' : usage.estimated_tokens+' 估算 token；不加入实际量')+'</div></div>'+
      '<pre class="kb-pre">'+escapeHtml(row.note || row.error || row.output || '测试已受理，服务端继续执行…')+'</pre>'+
      '<p class="kb-muted">材料：'+escapeHtml(row.imported ? '获权选定副本' : '合成输入')+' · '+
      escapeHtml(row.simulated ? '模拟依赖，不能满足真实关键测试' : row.knowledge_mode === 'real' ? '真实知识读取' : '明确隔离材料')+' · '+
      escapeHtml((row.limitations || []).join('；'))+'</p>'+assertions+groups+
      actualUsageHtml(Object.assign({},facts,{actual_usage:row.actual_usage}))+
      '<details class="kb-slot"><summary>步骤与渲染输入</summary><pre class="kb-pre">'+escapeHtml(JSON.stringify({events:row.events,rendered:row.rendered},null,2))+'</pre></details>';
  }

  function testCompareHtml(result) {
    return '<p>'+ (result.same_input ? '相同输入' : '输入不同')+' · '+(result.same_source ? '相同来源快照' : '来源内容已变化')+
      ' · '+(result.same_time_base ? '相同时间基准' : '时间基准不同')+' · '+(result.same_materials ? '相同测试材料' : '测试材料不同')+
      ' · '+(result.same_config ? '相同精确配置' : '精确配置不同')+'</p><div class="kb-diff">'+[result.left,result.right].map(function (row) {
        return '<div><h4>'+escapeHtml(row.id)+'</h4><p>修订 '+escapeHtml(row.against_rev)+' · '+escapeHtml(row.config_hash)+'</p>'+
          '<pre class="kb-pre">'+escapeHtml(row.output || row.error || '')+'</pre>'+kv('预算估算',(row.usage || {}).estimated_tokens == null ? '未记录' : row.usage.estimated_tokens+' 估算 token')+
          actualUsageHtml(Object.assign({},row.execution_facts || {},{actual_usage:row.actual_usage}))+ '</div>';
      }).join('')+'</div>';
  }

  async function showTestComparison(ids,box) {
    const token={};state.debugComparison=token;
    const current=function () {return state.debugComparison===token && isDebugWorkspace() && box && box.isConnected;};
    if (!current()) return;
    box.hidden=false;box.innerHTML=listState('loading','正在读取两次测试…');
    try {
      const result=await api('/admin/test-runs/compare'+qs({a:ids[0],b:ids[1]}));
      if (!current()) return;
      if (result.left.id!==ids[0] || result.right.id!==ids[1]) throw new Error('测试比较目标身份不一致');
      box.innerHTML=testCompareHtml(result);
    } catch (e) {if (current()) box.innerHTML=listError(e);}
  }

  async function showTestRun(id) {
    if (!isDebugWorkspace() || state.debugRunId !== id) return;
    const out=document.getElementById('dbgOut'); if (!out) return;
    const token={};state.debugRead=token;
    const current=function () {return state.debugRead === token && isDebugWorkspace() && state.debugRunId === id && out.isConnected;};
    try {
      const row=await api('/admin/test-runs/'+encodeURIComponent(id));
      if (!current()) return;
      if (row.id !== id) throw new Error('测试目标身份不一致');
      document.getElementById('dbgStatus').innerHTML=badge(row.status,row.status === 'done' ? 'ok' : ['failed','cancelled','interrupted'].includes(row.status) ? 'danger' : 'muted');
      out.innerHTML=testRunHtml(row);
      if (row.status === 'queued' || row.status === 'running') {
        out.insertAdjacentHTML('afterbegin','<button type="button" class="kb-btn" id="dbgCancel">取消本次测试</button>');
        const cancel=document.getElementById('dbgCancel');cancel.onclick=async function () {
          if (!current()) return;cancel.disabled=true;
          try {await api('/admin/test-runs/'+encodeURIComponent(id)+'/cancel',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
            if (current()) await showTestRun(id);
          } catch (e) {if (current()) {setMsg(e.message,true);cancel.disabled=false;}}
        };
        setTimeout(function () {if (current()) showTestRun(id);},1500);
      }
    } catch (e) {if (current()) out.innerHTML=listError(e);}
  }

  async function debugRecords(cursor) {
    const box=document.getElementById('dbgRuns'); if (!box || !isDebugWorkspace()) return;
    const token = {}; state.debugRecordsToken = token;
    try {
      const data=await api('/admin/test-runs' + qs({cursor:typeof cursor === 'string' ? cursor : ''}));
      if (!box.isConnected || !isDebugWorkspace() || state.debugRecordsToken !== token) return;
      const html=(data.items || []).map(function (r) { return '<div class="kb-debug-run"><input type="checkbox" aria-label="选择对比" data-compare="' + escapeHtml(r.id) + '"><button type="button" class="kb-pick-btn" data-run="' + escapeHtml(r.id) + '"><strong>' + escapeHtml(r.slot) + ' · ' + escapeHtml(r.mode) + '</strong><p class="kb-mono">' + escapeHtml(r.id) + '</p></button>' + badge(r.status,r.status === 'done' ? 'ok' : 'muted') + '<span class="kb-muted">修订 ' + r.against_rev + '</span></div>'; }).join('');
      if (typeof cursor === 'string' && cursor) box.querySelector('[data-runs-more]').remove();
      else box.innerHTML='';
      box.insertAdjacentHTML('beforeend',html || empty('暂无测试记录。'));
      if (data.has_more) box.insertAdjacentHTML('beforeend','<div class="kb-pad"><button class="kb-btn" data-runs-more="' + escapeHtml(data.next_cursor) + '">加载更多</button></div>');
      box.querySelectorAll('[data-run]').forEach(function (btn) { btn.onclick=function () { state.debugRunId=btn.dataset.run; showTestRun(btn.dataset.run); }; });
      const more=box.querySelector('[data-runs-more]'); if (more) more.onclick=function () { debugRecords(more.dataset.runsMore); };
    } catch (e) { if (box.isConnected && isDebugWorkspace() && state.debugRecordsToken === token) box.innerHTML=listError(e); }
  }

  function reindexBar() {
    return '<section class="kb-card kb-rebuild"><div><strong>重建</strong><p class="kb-muted">按内容 hash 增量对账。打开本页不会自动执行。</p></div>' +
      '<button class="kb-btn primary" type="button" id="reindexGo">开始重建</button></section>' +
      '<div id="reindexOut" style="margin-top:12px">' + (state.reindexHtml || "") + "</div>";
  }

  function renderReindexResult(data) {
    const rows = (data.changed || []).concat(data.failed || []);
    const table = rows.length
      ? '<div class="kb-card kb-table-wrap"><table class="kb-table"><thead><tr><th>path</th><th>chunk_id</th><th>action</th><th>旧 hash</th><th>新 hash</th><th>失败</th></tr></thead><tbody>' +
        rows.map(function (r) {
          return "<tr><td>" + escapeHtml(r.path) + "</td><td>" + escapeHtml(r.chunk_id) + "</td><td>" +
            escapeHtml(r.action) + "</td><td>" + escapeHtml(r.old_hash || "") + "</td><td>" +
            escapeHtml(r.new_hash || "") + "</td><td>" + escapeHtml(r.reason || "") + "</td></tr>";
        }).join("") + "</tbody></table></div>"
      : empty("无变更。");
    return "<p class=\"kb-muted\">扫描 " + escapeHtml(String(data.scanned || 0)) + " 块，库内 " +
      escapeHtml(String(data.chunk_count || 0)) + " 点。</p>" + table;
  }

  function bindReindex() {
    const btn = document.getElementById("reindexGo");
    if (!btn) return;
    btn.onclick = async function () {
      const out = document.getElementById("reindexOut");
      btn.disabled = true;
      out.innerHTML = '<p class="kb-muted">正在重建…</p>';
      try {
        const data = await api("/reindex", { method: "POST" });
        state.reindexHtml = renderReindexResult(data);
        out.innerHTML = state.reindexHtml;
        await paintIndexTasks();
      } catch (e) {
        state.reindexHtml = '<p class="kb-err">' + escapeHtml(e.message) + "</p>";
        out.innerHTML = state.reindexHtml;
      }
      btn.disabled = false;
    };
  }

  function sourceKey(row) { return row.path + '#' + row.chunk_id; }

  function sourceDetailHtml(r) {
    const consistent = r.index_consistent == null ? '索引状态未知' : r.index_consistent ? '索引一致' : '正文已变化';
    const content = window.KBMarkdown ? window.KBMarkdown.parse(r.content || '', {safeText:true}) :
      '<pre class="kb-pre">' + escapeHtml(r.content) + '</pre>';
    return '<header class="kb-source-head"><span class="kb-muted">切片正文 · 只读</span><h3>' +
      escapeHtml(r.heading && r.heading !== '缺失' ? r.heading : r.chunk_id) + '</h3><p class="kb-mono">' +
      escapeHtml(r.chunk_id) + '</p><div class="kb-source-badges">' + badge(consistent, r.index_consistent == null ? 'muted' : r.index_consistent ? 'ok' : 'warn') +
      badge(r.readable || '未知', r.readable === '正常' ? 'muted' : 'warn') + '</div><p class="kb-muted">' +
      escapeHtml(r.integrity_note || '当前仅展示这段切片，不是整份文档。') + '</p></header>' +
      '<article class="kb-source-content kb-config-answer">' + content + '</article><details class="kb-source-meta"><summary>来源与索引核对信息</summary>' +
      kv('来源路径',escapeHtml(r.path)) + kv('功能',escapeHtml(r.feature_id || '未提供')) +
      kv('当前正文 hash',escapeHtml(r.content_hash || '未知')) + kv('索引 hash',escapeHtml(r.indexed_hash || '未知 / 未索引')) +
      kv('索引代次',escapeHtml(r.index_generation || '未知')) + '<p class="kb-muted">正文 hash 不表示业务版本或生效日期。</p></details>' +
      '<details class="kb-source-meta"><summary>查看原始 Markdown</summary><pre class="kb-pre">' + escapeHtml(r.content) + '</pre></details>';
  }

  async function paintSources() {
    const box=document.getElementById('kbSources'); if (!box) return;
    const token={}; box.sourceLoadToken=token;
    const current=function () { return box.isConnected && box.sourceLoadToken===token; };
    let items=[], selected='', selectionToken=null;
    box.innerHTML='<div class="kb-source-layout"><section class="kb-card kb-source-sidebar" aria-label="知识切片列表">' +
      '<div class="kb-card-h"><span>知识切片</span><span id="kbSourceCount" class="kb-count"></span></div>' +
      '<div class="kb-source-search"><input class="kb-input" id="kbSourceSearch" aria-label="筛选已加载切片" placeholder="筛选已加载切片：标题 / 编号 / 功能"></div>' +
      '<div id="kbSourceRows" class="kb-source-rows"></div><div id="kbSourceMore" class="kb-source-more"></div></section>' +
      '<section id="kbSourceDetail" class="kb-card kb-source-reader" aria-label="切片正文" aria-live="polite">' + empty('从左侧选择切片，查看对应正文。') + '</section></div>';
    const rows=box.querySelector('#kbSourceRows'), more=box.querySelector('#kbSourceMore'), detail=box.querySelector('#kbSourceDetail');
    const search=box.querySelector('#kbSourceSearch');
    function paintRows() {
      const q=search.value.trim().toLowerCase();
      const filtered=items.filter(function (r) { return [r.heading,r.chunk_id,r.feature_id,r.path].join(' ').toLowerCase().includes(q); });
      box.querySelector('#kbSourceCount').textContent='已加载 ' + items.length;
      rows.innerHTML=filtered.map(function (r) {
        return '<button type="button" class="kb-source-pick" data-source="' + escapeHtml(sourceKey(r)) + '" aria-pressed="' + (selected===sourceKey(r)) + '">' +
          '<strong>' + escapeHtml(r.heading && r.heading !== '缺失' ? r.heading : r.chunk_id) + '</strong><span class="kb-mono">' +
          escapeHtml(r.chunk_id) + '</span><small>' + escapeHtml(r.feature_id || '功能未提供') + ' · ' + escapeHtml(r.readable || '未知') + '</small></button>';
      }).join('') || listState('empty',q ? '已加载切片中没有匹配项，可加载更多后再筛选。' : '暂无受控知识切片。');
      rows.querySelectorAll('[data-source]').forEach(function (btn) { btn.onclick=function () {
        const row=items.find(function (r) { return sourceKey(r)===btn.dataset.source; });
        if (row) selectSource(row, true);
      }; });
    }
    async function selectSource(row, reveal) {
      selected=sourceKey(row); const pick={}; selectionToken=pick;
      paintRows(); detail.innerHTML=listState('loading','正在读取切片正文…'); detail.scrollTop=0;
      if (reveal && window.innerWidth < 980) detail.scrollIntoView({block:'start',behavior:'smooth'});
      try {
        const r=await api('/admin/knowledge-sources/detail' + qs({path:row.path,chunk_id:row.chunk_id}));
        if (!current() || selectionToken!==pick) return;
        detail.innerHTML=sourceDetailHtml(r);
      } catch (e) {
        if (!current() || selectionToken!==pick) return;
        detail.innerHTML=listError(e) + '<button type="button" class="kb-btn" id="kbSourceRetry">重新读取正文</button>';
        detail.querySelector('#kbSourceRetry').onclick=function () { selectSource(row); };
      }
    }
    async function loadPage(cursor) {
      more.innerHTML=listState('loading');
      try {
        const data=await api('/admin/knowledge-sources' + qs({cursor:cursor || ''}));
        if (!current()) return;
        const known=new Set(items.map(sourceKey));
        (data.items || []).forEach(function (r) { if (!known.has(sourceKey(r))) { items.push(r); known.add(sourceKey(r)); } });
        paintRows();
        more.innerHTML=data.has_more ? '<button type="button" class="kb-btn" id="kbSourceNext">加载更多切片</button>' : '<p class="kb-muted">全部受控切片已加载。</p>';
        const next=more.querySelector('#kbSourceNext');
        if (next) next.onclick=function () { loadPage(data.next_cursor); };
        if (!selected && items.length) await selectSource(items[0]);
      } catch (e) {
        if (!current()) return;
        more.innerHTML=listError(e) + '<button type="button" class="kb-btn" id="kbSourcesRetry">重新加载列表</button>';
        more.querySelector('#kbSourcesRetry').onclick=function () { loadPage(cursor); };
      }
    }
    search.oninput=paintRows;
    await loadPage('');
  }

  async function paintIndexTasks(cursor) {
    const box=document.getElementById('kbIndexTasks'); if (!box) return;
    if (!cursor) box.innerHTML='<section class="kb-card"><div class="kb-card-h">索引任务历史<button class="kb-btn" type="button" id="kbTaskRefresh">刷新</button></div><div class="kb-table-wrap"><table class="kb-table"><thead><tr><th>任务 / 范围</th><th>类型</th><th>状态</th><th>扫描 / 变更 / 失败</th><th>时间</th></tr></thead><tbody id="kbTaskRows"></tbody></table></div><div id="kbTaskMore" class="kb-pad"></div><div id="kbTaskDetail" class="kb-pad" hidden></div></section>';
    box.querySelector('#kbTaskRefresh').onclick=function () { paintIndexTasks(); };
    try {
      const data=await api('/admin/index-tasks' + qs({cursor:cursor || ''}));
      const rows=box.querySelector('#kbTaskRows');
      rows.insertAdjacentHTML('beforeend',(data.items || []).map(function (r) { return '<tr><td><button type="button" class="kb-link" data-task="' + escapeHtml(r.id) + '">' + escapeHtml(r.id) + '</button><p class="kb-mono">' + escapeHtml(r.scope) + '</p></td><td>' + (r.group === 'memory' ? 'Memory 回填' : '知识重建') + '</td><td>' + badge(r.status,r.status === 'done' ? 'ok' : r.status === 'failed' ? 'danger' : 'warn') + '</td><td>' + r.scanned + ' / ' + r.changed + ' / ' + r.failed + '</td><td class="kb-mono">' + escapeHtml(fmtTime(r.created_at,data.tz)) + '</td></tr>'; }).join(''));
      box.querySelector('#kbTaskMore').innerHTML=data.has_more ? '<button type="button" class="kb-btn" id="kbTaskNext">加载更多任务</button>' : '<p class="kb-muted">' + ((data.items || []).length ? '任务记录已加载。' : '暂无任务。打开页面不会发起重建。') + '</p>';
      const next=box.querySelector('#kbTaskNext'); if (next) next.onclick=function () { next.disabled=true; paintIndexTasks(data.next_cursor); };
      rows.querySelectorAll('[data-task]').forEach(function (btn) { btn.onclick=async function () {
        const detail=box.querySelector('#kbTaskDetail'); detail.hidden=false; detail.innerHTML=listState('loading');
        try { const r=await api('/admin/index-tasks/' + encodeURIComponent(btn.dataset.task)); detail.innerHTML='<h3>任务 ' + escapeHtml(r.id) + '</h3>' + kv('完整性',escapeHtml(r.integrity)) + kv('父任务',escapeHtml(r.parent_id || '无')) + kv('错误',escapeHtml(r.error || '无')) + '<pre class="kb-pre">' + escapeHtml(JSON.stringify(r.detail || {},null,2)) + '</pre>' + (hasPerm('重建') && r.status !== 'running' && r.status !== 'done' ? '<button type="button" class="kb-btn" id="kbTaskRetry">重试此任务</button>' : ''); const retry=detail.querySelector('#kbTaskRetry'); if (retry) retry.onclick=async function () { retry.disabled=true; try { await api('/admin/index-tasks/' + encodeURIComponent(r.id) + '/retry',{method:'POST'}); await paintIndexTasks(); setMsg('重试已完成，保留原任务历史'); } catch (e) { setMsg(e.message,true); retry.disabled=false; } }; } catch (e) { detail.innerHTML=listError(e); }
      }; });
    } catch (e) { box.querySelector('#kbTaskMore').innerHTML=listError(e); }
  }

  async function paintMemory() {
    const box = document.getElementById("kbMemory");
    if (!box) return;
    box.innerHTML = '<section class="kb-card"><div class="kb-card-h">对话记忆覆盖</div><div class="kb-card-b">' +
      '<form id="kbMemCov"><input class="kb-input" name="conv_id" placeholder="会话编号"> ' +
      '<button class="kb-btn" type="submit">查看覆盖</button>' +
      (hasPerm("重建") ? ' <button class="kb-btn" type="button" id="kbMemFill">回填这个会话</button>' : "") +
      "</form><div id=\"kbMemOut\"></div></div></section>";
    const out = box.querySelector("#kbMemOut");
    box.querySelector("#kbMemCov").onsubmit = async function (ev) {
      ev.preventDefault();
      const id = new FormData(ev.target).get("conv_id");
      try {
        const cov = await api("/admin/memory-coverage?conv_id=" + encodeURIComponent(id));
        const holes = (cov.holes || []).map(function (h) { return h.join("–"); }).join("，");
        out.innerHTML = "<p>" + badge(cov.state_label || cov.state, cov.state === "normal" ? "ok" : "warn") +
          " " + escapeHtml(cov.quality || "") + "</p>" +
          "<p class=\"kb-muted\">" + escapeHtml(cov.quality_note || cov.note || "") + "</p>" +
          "<p>空洞：" + escapeHtml(holes || "无") + "</p>" +
          "<p>积压：" + escapeHtml(cov.backlog == null ? "未知" : String(cov.backlog)) + "</p>";
      } catch (e) {
        out.innerHTML = '<p class="kb-err">' + escapeHtml(e.message) + "</p>";
      }
    };
    const fill = box.querySelector("#kbMemFill");
    if (fill) {
      fill.onclick = async function () {
        const id = box.querySelector("input[name=conv_id]").value;
        try {
          const res = await api("/admin/memory-backfill", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ conv_id: id })
          });
          out.innerHTML = "<p>" + escapeHtml(res.note || "已提交") + "</p>";
        } catch (e) {
          out.innerHTML = '<p class="kb-err">' + escapeHtml(e.message) + "</p>";
        }
      };
    }
  }

  /* ---------- 操作记录：摘要列表与按需详情 ---------- */
  const AUDIT_ACTIONS = {
    login_success:'登录成功', login_fail:'登录失败', logout:'退出登录',
    create_account:'创建账号', enable_account:'启用账号', disable_account:'禁用账号', change_role:'修改账号角色',
    create_role:'创建角色', change_role_perms:'修改角色权限', unlock:'登录解锁',
    correction_edit:'保存词库草稿', correction_trial:'词库试跑', correction_publish:'发布纠错词库', correction_rollback:'回退纠错词库', correction_setting_save:'保存纠错设置', correction_setting_apply:'生效纠错设置',
    config_update:'保存配置草稿', config_publish:'发布配置', config_rollback:'回退配置',
    tls_upload:'保存证书', tls_enable:'启用 HTTPS', tls_disable:'关闭 HTTPS',
    sensitive_read:'查看受控内容', test_start:'开始隔离测试', test_cancel:'取消隔离测试', purge_conversation:'实际删除会话', issue_create:'创建问题', issue_update:'更新问题', issue_note:'追加问题记录'
  };

  function openDrawer(title, content) {
    const old = document.getElementById('kbDrawer');
    if (old) old.remove();
    const dialog = document.createElement('dialog');
    dialog.id = 'kbDrawer';
    dialog.className = 'kb-drawer';
    dialog.setAttribute('aria-labelledby', 'kbDrawerTitle');
    dialog.innerHTML = '<div class="kb-drawer-head"><h3 id="kbDrawerTitle">' + escapeHtml(title) +
      '</h3><button class="kb-btn" type="button" id="kbDrawerClose">关闭</button></div><div class="kb-drawer-body">' + content + '</div>';
    document.body.appendChild(dialog);
    dialog.querySelector('#kbDrawerClose').onclick = function () { dialog.close(); };
    dialog.addEventListener('close', function () { dialog.remove(); });
    dialog.showModal();
    return dialog;
  }

  function auditFields(value, prefix) {
    const rows = [];
    Object.keys(value || {}).forEach(function (key) {
      const item = value[key], label = prefix ? prefix + ' / ' + key : key;
      if (item && typeof item === 'object' && !Array.isArray(item)) rows.push(auditFields(item, label));
      else rows.push('<div><dt>' + escapeHtml(label) + '</dt><dd>' + escapeHtml(item == null ? '未记录' :
        Array.isArray(item) ? item.map(function (v) { return typeof v === 'object' ? JSON.stringify(v) : String(v); }).join('、') : String(item)) + '</dd></div>');
    });
    return rows.join('');
  }

  async function pageAudits() {
    const f = (state.audit && state.audit.filters) || {};
    const resultOpts = [["", "全部结果"], ["success", "成功"], ["failed", "失败"], ["accepted", "待核对"], ["legacy", "旧记录"]];
    const field = function (name, label, placeholder) { return '<label class="kb-field"><span>' + label + '</span><input name="' + name + '" value="' + escapeHtml(f[name] || '') + '" placeholder="' + placeholder + '"' + (name === 'action' ? ' list="auditActions"' : '') + '></label>'; };
    const advanced = ['object','object_type','op_id'].some(function (key) { return f[key]; });
    const tools = '<form id="auditFilter" class="kb-card kb-pad kb-audit-filter"><div class="kb-filter-row">' +
      field('actor','操作者','输入账号') + field('action','动作','选择或输入动作代码') + field('since','开始日期','YYYY-MM-DD') + field('until','截止日期','YYYY-MM-DD') +
      '<datalist id="auditActions">' + Object.keys(AUDIT_ACTIONS).map(function (key) { return '<option value="' + key + '">' + AUDIT_ACTIONS[key] + '</option>'; }).join('') + '</datalist>' +
      '<label class="kb-field"><span>结果</span><select name="result">' + resultOpts.map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === (f.result || '') ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></label><div class="kb-actions"><button class="kb-btn primary" type="submit">筛选</button><button class="kb-btn" type="button" id="auditReset">重置</button></div></div>' +
      '<details class="kb-filter-more"' + (advanced ? ' open' : '') + '><summary>按对象与操作号查找</summary><div class="kb-filter-row">' +
      field('object','对象标识','账号 / 会话 / 版本等标识') + field('object_type','对象类型','如 account、config') + field('op_id','操作号','输入关联操作号') + '</div></details></form>';
    els.main.innerHTML = pageHead('操作记录', '查询谁在何时对什么做了操作，展开查看结果与关联字段。', '<button type="button" class="kb-btn" id="auditRefresh">刷新记录</button>') +
      tools + '<div id="auditBody">' + listState('loading') + '</div>';
    const body = document.getElementById('auditBody');
    document.getElementById('auditFilter').onsubmit = function (ev) {
      ev.preventDefault();
      const data = new FormData(ev.target), filters = {};
      ['action','actor','result','object','object_type','op_id','since','until'].forEach(function (key) { filters[key] = String(data.get(key) || '').trim(); });
      state.audit = {filters:filters};
      pageAudits();
    };
    document.getElementById('auditReset').onclick = function () { state.audit = null; pageAudits(); };
    document.getElementById('auditRefresh').onclick = function () { state.audit = {filters:f}; pageAudits(); };
    if (!state.audit || !state.audit.items) {
      const requestState = {filters:f}; state.audit = requestState;
      try {
        const data = await api('/admin/audits' + qs(Object.assign({},f,{page_size:50})));
        if (!body.isConnected || state.audit !== requestState) return;
        state.audit = {filters:f,items:data.items || [],next:data.next_cursor,more:!!data.has_more,meta:data};
      } catch (e) { if (body.isConnected) body.innerHTML = listError(e); return; }
    }
    paintAudits();
  }

  function auditResult(r) {
    if (r.legacy) return badge('旧记录', 'muted');
    if (r.pending_check) return badge('待核对', 'warn');
    if (r.result === 'success') return badge('成功', 'ok');
    if (r.result === 'failed') return badge('失败', 'danger');
    return badge(r.result || '未知', 'muted');
  }

  function paintAudits() {
    const a = state.audit, box = document.getElementById('auditBody');
    if (!box || !a) return;
    const tz = (a.meta && a.meta.tz) || DEFAULT_TZ;
    const integ = (a.meta && a.meta.integrity) || {};
    const warn = (integ.read_audit_failures || integ.result_audit_failures || integ.blocked_high_risk)
      ? listState('partial', '审计完整性待核对：读取留痕失败 ' + (integ.read_audit_failures || 0) + ' 次，结果写入失败 ' +
        (integ.result_audit_failures || 0) + ' 次，因审计不可用拒绝 ' + (integ.blocked_high_risk || 0) + ' 次（本进程启动以来）。') : '';
    const rows = a.items.map(function (r, i) {
      return '<tr><td class="kb-audit-time">' + escapeHtml(fmtTime(r.created_at,tz)) + '</td><td>' + escapeHtml(r.actor_username || '未记录') +
        '</td><td><button class="kb-link" type="button" data-audit-detail="' + i + '">' + escapeHtml(AUDIT_ACTIONS[r.action] || r.action || '未知动作') +
        '</button></td><td><span class="kb-audit-object" title="' + escapeHtml(r.object || '') + '">' + escapeHtml(r.object || '—') +
        '</span><span class="kb-muted">' + escapeHtml(r.object_type || '') + '</span></td><td>' + auditResult(r) + '</td></tr>';
    }).join('');
    box.innerHTML = warn + '<section class="kb-card"><div class="kb-card-h"><span>操作列表</span><span class="kb-muted">已加载 ' + a.items.length +
      ' 条' + (a.more ? ' · 还有更多' : '') + '</span></div>' + tzNote(a.meta) + coverageNote(a.meta) +
      (rows ? '<div class="kb-table-wrap"><table class="kb-table kb-audit-table"><thead><tr><th>时间</th><th>操作者</th><th>动作 / 详情</th><th>对象</th><th>结果</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : listState('empty','没有符合条件的操作记录。')) +
      (a.more ? '<div class="kb-pad"><button type="button" class="kb-btn" id="auditMore">加载更多</button></div>' : '') + '</section>';
    box.querySelectorAll('[data-audit-detail]').forEach(function (btn) {
      btn.onclick = function () {
        const r = a.items[Number(btn.dataset.auditDetail)];
        const fields = [['时间',fmtTime(r.created_at,tz) + '（' + tz + '）'],['操作者',r.actor_username],['动作代码',r.action],['对象类型',r.object_type],['对象',r.object],['操作号',r.op_id],['错误码',r.error_code],['来源 IP',r.ip],['记录编号',r.id]];
        const detail = auditFields(r.detail || {}, '');
        openDrawer('操作详情', '<div class="kb-detail-status">' + auditResult(r) + '</div><dl class="kb-detail-fields">' + fields.map(function (f) {
          return '<div><dt>' + escapeHtml(f[0]) + '</dt><dd>' + escapeHtml(f[1] == null || f[1] === '' ? '未记录' : f[1]) + '</dd></div>';
        }).join('') + '</dl><h4>附加字段</h4>' + (detail ? '<dl class="kb-detail-fields">' + detail + '</dl>' : empty('没有附加字段。')) +
          '<details class="kb-slot"><summary>原始字段</summary><pre class="kb-pre">' + escapeHtml(JSON.stringify(r,null,2)) + '</pre></details>');
      };
    });
    const btn = document.getElementById('auditMore');
    if (btn) btn.onclick = async function () {
      btn.disabled = true;
      try {
        const data = await api('/admin/audits' + qs(Object.assign({},a.filters,{page_size:50,cursor:a.next})));
        if (!box.isConnected || state.audit !== a) return;
        a.items = a.items.concat(data.items || []); a.next = data.next_cursor; a.more = !!data.has_more;
        paintAudits();
      } catch (e) { if (btn.isConnected) { btn.disabled = false; btn.insertAdjacentHTML('afterend',listError(e)); } }
    };
  }

  /* ---------- 访问：账号 / 角色 / 解锁；证书单独 ---------- */
  async function pageAccess() {
    if (!(state.me && state.me.is_super)) {
      els.main.innerHTML = empty("没有权限");
      return;
    }
    const tabs = [
      { id: "accounts", label: "账号" },
      { id: "roles", label: "角色" },
      { id: "unlock", label: "登录解锁" },
      { id: "tls", label: "证书", quiet: true }
    ];
    els.main.innerHTML = pageHead("访问管理", "管理账号身份、角色权限与登录状态。") +
      '<div class="kb-tabs">' + tabs.map(function (t) {
        const cls = (t.id === state.accessTab ? "active" : "") + (t.quiet ? " quiet" : "");
        const before = t.quiet ? '<span class="spacer"></span><span class="kb-sys">系统</span>' : "";
        return before + '<button type="button" data-tab="' + t.id + '" class="' + cls + '">' + escapeHtml(t.label) + "</button>";
      }).join("") + '</div><div id="accessBody"><p class="kb-muted">加载中…</p></div>';
    els.main.querySelectorAll("[data-tab]").forEach(function (btn) {
      btn.onclick = function () {
        if (!allowRoleLeave()) return;
        state.accessTab = btn.getAttribute("data-tab");
        pageAccess();
      };
    });
    if (state.accessTab === "accounts") await paneAccounts();
    else if (state.accessTab === "roles") await paneRoles();
    else if (state.accessTab === "unlock") paneUnlock();
    else await paneTls();
    takeNotice();
  }

  async function paneAccounts() {
    const box = document.getElementById('accessBody');
    if (!box) return;
    const cache = state.accessAcc || {q:''};
    try {
      const packs = await Promise.all([api('/admin/roles'),api('/admin/accounts' + qs({q:cache.q,page_size:50}))]);
      if (!box.isConnected || state.accessTab !== 'accounts') return;
      const data = packs[1], roles = packs[0].items || [];
      state.accessAcc = {q:cache.q,items:data.items || [],next:data.next_cursor,more:!!data.has_more,total:data.total};
      box.innerHTML = '<section class="kb-card"><div class="kb-card-h"><div>账号列表 <span class="kb-muted" id="accTotal"></span></div><button class="kb-btn primary" id="accCreate" type="button">新建账号</button></div>' +
        '<form id="accFilter" class="kb-tools kb-pad"><label class="kb-field"><span>用户名</span><input name="q" placeholder="输入用户名筛选" value="' + escapeHtml(cache.q) + '"></label><button class="kb-btn" type="submit">筛选</button><button class="kb-btn" type="button" id="accReset">重置</button></form>' +
        '<div class="kb-table-wrap"><table class="kb-table kb-account-table"><thead><tr><th>账号</th><th>角色</th><th>状态</th><th>管理</th></tr></thead><tbody id="accRows"></tbody></table></div><div id="accMore"></div></section>';
      paintAccounts(roles);
      document.getElementById('accCreate').onclick = function () { openAccountEditor(null,roles); };
      document.getElementById('accFilter').onsubmit = function (ev) { ev.preventDefault(); state.accessAcc={q:ev.target.elements.q.value.trim()}; paneAccounts(); };
      document.getElementById('accReset').onclick = function () { state.accessAcc={q:''}; paneAccounts(); };
    } catch (e) { if (box.isConnected) box.innerHTML = listError(e); }
  }

  function paintAccounts(roles) {
    const acc = state.accessAcc, tbody = document.getElementById('accRows');
    if (!tbody) return;
    tbody.innerHTML = acc.items.map(function (a) {
      return '<tr><td><strong>' + escapeHtml(a.username) + '</strong></td><td>' + escapeHtml(a.role_name || '未分配') + '</td><td>' + badge(a.enabled ? '启用' : '禁用',a.enabled ? 'ok' : 'danger') +
        '</td><td><button class="kb-link" type="button" data-account-edit="' + escapeHtml(a.id) + '">查看 / 编辑</button></td></tr>';
    }).join('') || '<tr><td colspan="4">' + listState('empty',acc.q ? '没有匹配的账号。' : '暂无账号。') + '</td></tr>';
    document.getElementById('accTotal').textContent = acc.total == null ? '' : '共 ' + acc.total + ' 个';
    document.getElementById('accMore').innerHTML = acc.more ? '<div class="kb-pad"><button type="button" class="kb-btn" id="accMoreBtn">加载更多</button></div>' : '';
    tbody.querySelectorAll('[data-account-edit]').forEach(function (btn) {
      btn.onclick = function () { openAccountEditor(acc.items.find(function (a) { return a.id === btn.dataset.accountEdit; }), roles); };
    });
    const more = document.getElementById('accMoreBtn');
    if (more) more.onclick = async function () {
      more.disabled = true;
      try {
        const data = await api('/admin/accounts' + qs({q:acc.q,page_size:50,cursor:acc.next}));
        if (!tbody.isConnected || state.accessAcc !== acc) return;
        acc.items = acc.items.concat(data.items || []); acc.next=data.next_cursor; acc.more=!!data.has_more;
        paintAccounts(roles);
      } catch (e) { if (more.isConnected) { more.disabled=false; more.insertAdjacentHTML('afterend',listError(e)); } }
    };
  }

  function openAccountEditor(account, roles) {
    const options = roles.map(function (r) { return '<option value="' + escapeHtml(r.id) + '"' + (account && account.role_id === r.id ? ' selected' : '') + '>' + escapeHtml(r.name) + '</option>'; }).join('');
    const dialog = openDrawer(account ? '管理账号 · ' + account.username : '新建账号',
      '<form id="accountForm" class="kb-stack">' + (account ? '<div class="kb-detail-status">' + badge(account.enabled ? '账号已启用' : '账号已禁用',account.enabled ? 'ok':'danger') + '</div>' :
        '<label class="kb-field"><span>用户名</span><input name="username" autocomplete="off" required></label><label class="kb-field"><span>初始密码</span><input name="password" type="password" autocomplete="new-password" required></label>') +
      '<label class="kb-field"><span>角色</span><select name="role_id" required>' + (account ? '' : '<option value="" disabled selected>请选择角色</option>') + options + '</select></label>' +
      '<p class="kb-muted">' + (account ? '修改角色后，该账号的下一次请求按新权限校验。' : '账号继承所选角色的权限。') + '</p><p id="accountError" class="kb-err" hidden></p>' +
      '<div class="kb-actions"><button class="kb-btn primary" type="submit">' + (account ? '保存角色' : '创建账号') + '</button></div></form>' +
      (account ? '<section class="kb-access-state"><h4>账号状态</h4><p class="kb-muted">' + (account.enabled ? '禁用后，该账号不能继续使用当前登录会话。' : '启用后，该账号可以重新登录。') + '</p><button class="kb-btn' + (account.enabled ? ' danger' : '') + '" id="accountToggle" type="button">' + (account.enabled ? '禁用此账号' : '启用此账号') + '</button></section>' : ''));
    const form = dialog.querySelector('#accountForm'), error = dialog.querySelector('#accountError');
    const fail = function (e) { error.hidden=false; error.textContent=e.message; };
    form.onsubmit = async function (ev) {
      ev.preventDefault();
      const roleId = form.elements.role_id.value, submit = form.querySelector('[type=submit]');
      if (account) {
        if (roleId === account.role_id) { fail({message:'角色没有变化'}); return; }
        const role = roles.find(function (r) { return r.id === roleId; });
        if (!window.confirm('把「' + account.username + '」的角色从「' + account.role_name + '」改为「' + role.name + '」？新权限对下一次请求立即生效。')) return;
      }
      submit.disabled=true;
      try {
        await api('/admin/accounts' + (account ? '/' + encodeURIComponent(account.id) : ''), {method:account ? 'PATCH' : 'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(account ? {role_id:roleId} : {username:form.elements.username.value,password:form.elements.password.value,role_id:roleId})});
        dialog.close(); await paneAccounts(); setMsg(account ? '已修改账号角色' : '已创建账号');
      } catch (e) { fail(e); submit.disabled=false; }
    };
    const toggle = dialog.querySelector('#accountToggle');
    if (toggle) toggle.onclick = async function () {
      toggle.disabled=true;
      try {
        await api('/admin/accounts/' + encodeURIComponent(account.id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled:!account.enabled})});
        dialog.close(); await paneAccounts(); setMsg(account.enabled ? '已禁用账号' : '已启用账号');
      } catch (e) { fail(e); toggle.disabled=false; }
    };
  }

  function permissionGroups(permissions, selected, pending, readonly) {
    const groups = [
      ['工作台与问答',['进管理模块','知识问答','问答明细','对话审计','反馈汇总','问题处理']],
      ['统计与观察',['数据概览','功能热度','健康','操作审计']],
      ['配置与 Prompt',['配置查看','配置编辑','Prompt查看','Prompt编辑','Prompt调试','配置发布']],
      ['知识维护',['知识源查看','重建']],
      ['其他',[]]
    ];
    permissions.forEach(function (p) { if (!groups.some(function (g) { return g[1].indexOf(p) >= 0; })) groups[groups.length-1][1].push(p); });
    return '<div class="kb-permission-groups">' + groups.map(function (g) {
      const items = g[1].filter(function (p) { return permissions.indexOf(p) >= 0; });
      if (!items.length) return '';
      return '<fieldset><legend>' + g[0] + '</legend><div>' + items.map(function (p) {
        return '<label class="kb-check"><input type="checkbox" value="' + escapeHtml(p) + '"' + (selected.indexOf(p) >= 0 ? ' checked' : '') + (readonly ? ' disabled' : '') + '><span>' + escapeHtml(p) +
          (pending.indexOf(p) >= 0 ? ' <small class="kb-muted">未接入</small>' : '') + '</span></label>';
      }).join('') + '</div></fieldset>';
    }).join('') + '</div>';
  }

  function allowRoleLeave() {
    if (state.roleDirty && !window.confirm('角色权限还没保存，离开后这次修改会丢掉。')) return false;
    state.roleDirty = false;
    return true;
  }

  async function paneRoles() {
    const box = document.getElementById('accessBody');
    if (!box) return;
    const data = await api('/admin/roles');
    if (!box.isConnected || state.accessTab !== 'roles') return;
    const pending = data.pending || [], roles = data.items || [], permissions = data.checkboxes || [];
    box.innerHTML = '<div id="roleMigration"></div><div class="kb-role-layout"><section class="kb-card"><div class="kb-card-h"><span>角色 <span class="kb-muted">' + roles.length + '</span></span><button class="kb-btn" id="roleCreate" type="button">新建角色</button></div>' +
      '<div class="kb-role-list">' + roles.map(function (r) {
        return '<button class="kb-qa-row" type="button" data-role-pick="' + escapeHtml(r.id) + '"><span class="kb-qa-line"><strong>' + escapeHtml(r.name) + '</strong>' +
          badge(r.is_super ? '超管' : r.is_preset ? '系统' : '自定义','muted') + '</span><span class="kb-muted">' + (r.account_count || 0) + ' 个账号 · ' +
          (r.is_super ? '全部权限' : (r.permissions || []).length + ' 项权限') + '</span></button>';
      }).join('') + '</div></section><div id="roleEdit"></div></div>';
    function selectRole(role) {
      if (!allowRoleLeave()) return;
      state.roleId = role.id;
      box.querySelectorAll('[data-role-pick]').forEach(function (btn) { btn.classList.toggle('kb-pick', btn.dataset.rolePick === role.id); });
      if (role.is_super) {
        document.getElementById('roleEdit').innerHTML = '<section class="kb-card kb-pad"><div class="kb-section-head"><h3>' + escapeHtml(role.name) + '</h3>' + badge('内置全权限','muted') +
          '</div><p class="kb-muted">关联 ' + (role.account_count || 0) + ' 个账号。内置超管权限不可编辑。</p>' + permissionGroups(permissions,permissions,pending,true) + '</section>';
      } else openRoleEditor(role,permissions,pending);
      if (window.innerWidth <= 980) document.getElementById('roleEdit').scrollIntoView({block:'start'});
    }
    box.querySelectorAll('[data-role-pick]').forEach(function (btn) { btn.onclick = function () { selectRole(roles.find(function (r) { return r.id === btn.dataset.rolePick; })); }; });
    const selected = roles.find(function (r) { return r.id === state.roleId; }) || roles[0];
    if (selected) selectRole(selected);
    document.getElementById('roleCreate').onclick = function () {
      if (!allowRoleLeave()) return;
      if (selected) selectRole(roles.find(function (r) { return r.id === state.roleId; }) || selected);
      const dialog = openDrawer('新建角色','<form id="createRole" class="kb-stack"><label class="kb-field"><span>角色名称</span><input name="name" required></label>' +
        permissionGroups(permissions,[],pending,false) + '<p id="createRoleError" class="kb-err" hidden></p><div class="kb-actions"><button class="kb-btn primary" type="submit">创建角色</button></div></form>');
      dialog.querySelector('#createRole').onsubmit = async function (ev) {
        ev.preventDefault();
        const form = ev.target, button = form.querySelector('[type=submit]'); button.disabled=true;
        try {
          const row = await api('/admin/roles',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:form.elements.name.value,permissions:Array.from(form.querySelectorAll('input[type=checkbox]:checked')).map(function (n) { return n.value; })})});
          state.roleId=row.id; dialog.close(); await paneRoles(); setMsg('已创建角色');
        } catch (e) { button.disabled=false; const error=form.querySelector('#createRoleError'); error.hidden=false; error.textContent=e.message; }
      };
    };
    const report = document.getElementById('roleMigration');
    try {
      const migration = await api('/admin/perm-migration');
      if (report.isConnected) report.innerHTML = migrationReport(migration);
    } catch (e) { if (report.isConnected) report.innerHTML = listError(e); }
  }

  /* 编辑自定义角色：先预览前后差异与影响账号数，再二次确认提交。 */
  function openRoleEditor(role, checkboxes, pending) {
    const box = document.getElementById("roleEdit");
    const before = (role.permissions || []).slice().sort();
    state.roleDirty = false;
    box.innerHTML = '<form id="roleEditForm" class="kb-card kb-pad"><div class="kb-section-head"><h3>' + escapeHtml(role.name) + '</h3>' + badge(role.is_preset ? '系统角色' : '自定义角色','muted') + '</div>' +
      '<p class="kb-muted">关联 ' + (role.account_count || 0) + ' 个账号。先预览权限差异，再确认修改。</p>' +
      ((role.retired_permissions || []).length ? '<p class="kb-warn">已停用权限：' + escapeHtml(role.retired_permissions.join('、')) + '</p>' : '') +
      permissionGroups(checkboxes,before,pending,false) + '<div id="roleDiff"></div><div class="kb-actions"><button class="kb-btn" type="button" id="rolePreview">预览变更</button>' +
      '<button class="kb-btn primary" type="submit" id="roleSave" disabled>确认修改</button><button class="kb-btn" type="button" id="roleCancel">撤销修改</button></div></form>';
    const form = document.getElementById("roleEditForm");
    let pendingPerms = null;
    function picked() {
      return Array.prototype.slice.call(form.querySelectorAll("input[type=checkbox]:checked")).map(function (n) { return n.value; }).sort();
    }
    form.addEventListener("change", function () {
      pendingPerms = null;
      state.roleDirty = JSON.stringify(picked()) !== JSON.stringify(before);
      document.getElementById("roleSave").disabled = true;
      document.getElementById("roleDiff").innerHTML = "";
    });
    document.getElementById("rolePreview").onclick = function () {
      const after = picked();
      const added = after.filter(function (p) { return before.indexOf(p) < 0; });
      const removed = before.filter(function (p) { return after.indexOf(p) < 0; });
      if (!added.length && !removed.length) {
        document.getElementById("roleDiff").innerHTML = listState("empty", "没有变化。");
        return;
      }
      pendingPerms = after;
      document.getElementById("roleDiff").innerHTML = '<div class="kb-block">' +
        (added.length ? "<p>新增：" + escapeHtml(added.join("、")) + "</p>" : "") +
        (removed.length ? "<p>移除：" + escapeHtml(removed.join("、")) + "</p>" : "") +
        '<p class="kb-muted">影响 ' + escapeHtml(String(role.account_count || 0)) + " 个账号；保存后这些账号的下一次请求立即按新权限校验。</p></div>";
      document.getElementById("roleSave").disabled = false;
    };
    document.getElementById("roleCancel").onclick = function () { openRoleEditor(role, checkboxes, pending); };
    form.onsubmit = async function (ev) {
      ev.preventDefault();
      if (!pendingPerms) return;
      if (!window.confirm("确认修改角色「" + role.name + "」的权限？影响 " + (role.account_count || 0) + " 个账号。")) return;
      const btn = document.getElementById("roleSave");
      btn.disabled = true;
      try {
        await api("/admin/roles/" + encodeURIComponent(role.id) + "/permissions", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ permissions: pendingPerms })
        });
        if (form.isConnected) {
          state.roleDirty = false;
          pageAccess();
        }
        setMsg("已修改角色权限");
      } catch (e) {
        btn.disabled = false;
        setMsg(e.message, true);
      }
    };
  }

  /* 权限拆分迁移：旧「配置」不再生效，新权限不自动附加，由超管逐个分配。 */
  function migrationReport(data) {
    const items = (data && data.items) || [];
    if (!items.length) return "";
    const rows = items.map(function (r) {
      return "<tr><td>" + escapeHtml(r.role_name) + "</td><td>" + escapeHtml((r.retired || []).join("、")) +
        "</td><td>" + escapeHtml((r.was || []).join("；")) + "</td><td>" + escapeHtml((r.now || []).join("；")) +
        "</td><td>" + escapeHtml(String(r.account_count || 0)) + "</td></tr>";
    }).join("");
    return '<section class="kb-card kb-pad" style="margin-bottom:12px"><strong>权限变更影响</strong>' +
      '<p class="kb-muted">以下角色持有已停用的旧权限，原能力已失效；新权限不会自动附加，请在角色中重新勾选。</p>' +
      '<div class="kb-table-wrap"><table class="kb-table"><thead><tr><th>角色</th><th>停用权限</th><th>原能力</th><th>现在</th><th>账号数</th></tr></thead><tbody>' +
      rows + "</tbody></table></div></section>";
  }

  function paneUnlock() {
    document.getElementById("accessBody").innerHTML =
      '<form id="unlockForm" class="kb-card kb-pad" style="max-width:420px"><strong>解锁</strong>' +
        '<p class="kb-muted">只解除登录失败锁定，不影响问答会话的执行或保存状态。</p>' +
        '<label class="kb-field"><span>用户名</span><input name="username" required></label>' +
        '<div id="lockState"></div>' +
        '<div class="kb-actions"><button class="kb-btn" type="button" id="lockCheck">查看锁定状态</button>' +
        '<button class="kb-btn primary" type="submit">清除失败次数</button></div></form>';
    document.getElementById("lockCheck").onclick = async function () {
      const form = document.getElementById("unlockForm");
      const out = document.getElementById("lockState");
      const name = form.username.value.trim();
      if (!name) {
        setMsg("请先输入用户名", true);
        return;
      }
      out.innerHTML = listState("loading");
      try {
        const st = await api("/admin/login-lock" + qs({ username: name }));
        out.innerHTML = '<div class="kb-kv"><b>账号</b><span>' + escapeHtml(st.exists ? "存在" : "不存在") + "</span></div>" +
          '<div class="kb-kv"><b>状态</b><span>' + (st.locked ? badge("已锁定", "danger") : badge("未锁定", "ok")) + "</span></div>" +
          (st.locked_until ? '<div class="kb-kv"><b>锁定至</b><span>' + escapeHtml(fmtTime(st.locked_until, DEFAULT_TZ) + "（" + DEFAULT_TZ + "）") + "</span></div>" : "") +
          '<div class="kb-kv"><b>连续失败</b><span>' + escapeHtml(String(st.fail_count || 0)) + " 次</span></div>";
      } catch (e) {
        out.innerHTML = listError(e);
      }
    };
    document.getElementById("unlockForm").onsubmit = async function (ev) {
      ev.preventDefault();
      try {
        await api("/admin/unlock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: ev.target.username.value })
        });
        setMsg("已解锁，可立即登录");
      } catch (e) {
        setMsg(e.message, true);
      }
    };
  }

  /* ---------- 证书：上传只保存，启用失败如实显示；私钥不回显 ---------- */
  async function paneTls() {
    const box = document.getElementById("accessBody");
    const st = await api("/admin/tls");
    if (!box || !box.isConnected || state.accessTab !== "tls") return;
    const extra = [];
    if (st.pending) extra.push(badge("已保存，待启用", "warn"));
    if (st.last_enable_error) {
      extra.push('<span class="kb-err">最近一次启用失败：' + escapeHtml(st.last_enable_error) +
        (st.last_enable_error_at ? "（" + escapeHtml(st.last_enable_error_at) + " UTC）" : "") + "</span>");
    }
    box.innerHTML =
      '<section class="kb-card kb-pad" style="max-width:720px"><strong>证书</strong><p class="kb-muted">当前：' +
      (st.enabled ? "已启用（本机非 80/443 不强制跳转）" : "HTTP") + "；已保存证书 " + (st.has_cert ? "是" : "否") + "</p>" +
      (extra.length ? "<p>" + extra.join(" ") + "</p>" : "") +
      (st.port_note ? '<p class="kb-muted">' + escapeHtml(st.port_note) + "</p>" : "") +
      '<form id="tlsForm"><label class="kb-field"><span>证书 PEM</span><textarea name="cert_pem" rows="8"></textarea></label>' +
      '<label class="kb-field"><span>私钥 PEM</span><textarea name="key_pem" rows="8"></textarea></label>' +
      '<button class="kb-btn" type="submit">只保存</button></form>' +
      '<div class="kb-actions"><button class="kb-btn primary" type="button" id="tlsEnable">启用 HTTPS</button>' +
      '<button class="kb-btn danger" type="button" id="tlsDisable">关闭回 HTTP</button></div></section>';
    document.getElementById("tlsForm").onsubmit = async function (ev) {
      ev.preventDefault();
      try {
        await api("/admin/tls", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cert_pem: ev.target.cert_pem.value, key_pem: ev.target.key_pem.value })
        });
        setMsg("已保存，尚未启用");
      } catch (e) {
        setMsg(e.message, true);
      }
    };
    document.getElementById("tlsEnable").onclick = async function () {
      try {
        await api("/admin/tls/enable", { method: "POST" });
        state.notice = { text: "已启用", err: false };
        pageAccess();
      } catch (e) {
        /* 启用失败：重画状态，页面显示仍为 HTTP 与失败原因 */
        state.notice = { text: "启用失败，对外仍为 HTTP：" + e.message, err: true };
        pageAccess();
      }
    };
    document.getElementById("tlsDisable").onclick = async function () {
      try {
        await api("/admin/tls/disable", { method: "POST" });
        state.notice = { text: "已关闭，对外仍为 HTTP", err: false };
        pageAccess();
      } catch (e) {
        setMsg(e.message, true);
      }
    };
  }

  /* ---------- 问题（A17）：只改人工记录，不改赞踩、不改回答 ---------- */
  function bindFeedbackIssue(btn, d) {
    btn.onclick = async function () {
      btn.disabled = true;
      try {
        const row = await api("/admin/issues", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: ("反馈 " + String(d.exec_id || "")).slice(0, 80),
            source_type: "feedback",
            source_id: d.exec_id || "",
            conv_id: d.conv_id || "",
            category: "other"
          })
        });
        state.issueId = row.id;
        gotoArea("issues");
      } catch (e) {
        btn.disabled = false;
        setMsg(e.message, true);
      }
    };
  }

  const ISSUE_CATS = [
    ["route", "路由"], ["context", "语境"], ["retrieve", "检索"], ["source", "来源"],
    ["generate", "生成/检查"], ["save", "保存"], ["perm", "权限"], ["ux", "体验"], ["other", "其他/未确定"]
  ];

  async function pageIssues() {
    els.main.innerHTML=pageHead('问题跟踪','记录人工复查、处理进展与复测结论。发布不会自动关闭问题。','<button type="button" class="kb-btn primary" id="kbIssueNewOpen">+ 新建问题</button>');
    const box=document.createElement('div'); box.className='kb-issue-workspace'; els.main.appendChild(box);
    const opts=ISSUE_CATS.map(function (c) { return '<option value="' + c[0] + '">' + escapeHtml(c[1]) + '</option>'; }).join('');
    box.innerHTML='<div class="kb-split kb-issue-split"><section class="kb-card kb-pane"><div class="kb-card-h"><span>问题列表</span><select class="kb-select" id="kbIssueFilter" aria-label="问题状态"><option value="">全部状态</option><option value="open">未处理</option><option value="doing">处理中</option><option value="closed">已关闭</option></select></div><div class="kb-card-b" id="kbIssueRows"></div></section><section class="kb-card" id="kbIssueDetail">' + empty('选择问题，查看处理记录。') + '</section></div>';
    const list=box.querySelector('#kbIssueRows'); let next='';
    async function load(cursor) {
      if (!cursor) list.innerHTML=listState('loading');
      try {
        const data=await api('/admin/issues' + qs({status:box.querySelector('#kbIssueFilter').value,cursor:cursor || ''}));
        if (!cursor) list.innerHTML=''; else { const old=list.querySelector('[data-issue-more]'); if (old) old.remove(); }
        list.insertAdjacentHTML('beforeend',(data.items || []).map(function (r) { return '<button type="button" class="kb-qa-row" data-issue="' + escapeHtml(r.id) + '"><span class="kb-qa-line"><span class="kb-ellipsis">' + escapeHtml(r.title) + '</span>' + badge(r.status_label,r.status === 'closed' ? 'muted' : 'ok') + '</span><span class="kb-muted">' + escapeHtml(r.category_label) + (r.source_deleted ? ' · 来源已删除' : '') + '</span></button>'; }).join('') || empty('没有匹配的问题记录。'));
        next=data.next_cursor;
        if (data.has_more) list.insertAdjacentHTML('beforeend','<div class="kb-pad" data-issue-more><button class="kb-btn" type="button" id="kbIssueMore">加载更多</button></div>');
        const more=box.querySelector('#kbIssueMore'); if (more) more.onclick=function () { more.disabled=true; load(next); };
      } catch (e) { if (!cursor) list.innerHTML=listError(e); else list.insertAdjacentHTML('beforeend',listError(e)); }
    }
    list.onclick=function (ev) { const btn=ev.target.closest('[data-issue]'); if (!btn) return; state.issueId=btn.dataset.issue; list.querySelectorAll('.kb-pick').forEach(function (n) { n.classList.remove('kb-pick'); }); btn.classList.add('kb-pick'); paintIssue(box.querySelector('#kbIssueDetail'),state.issueId); };
    box.querySelector('#kbIssueFilter').onchange=function () { load(); };
    document.getElementById('kbIssueNewOpen').onclick = function () {
      const drawer = openDrawer('新建问题','<p class="kb-muted">记录需要人工跟踪的现象与分类，建立后继续补充处理记录。</p><form id="kbIssueNew" class="kb-issue-create"><label class="kb-field"><span>问题标题</span><input name="title" maxlength="80" placeholder="用一句话描述需要跟踪的问题" required></label><label class="kb-field"><span>分类</span><select name="category">' + opts + '</select></label><button class="kb-btn primary" type="submit">新建</button><p id="kbIssueNewError" class="kb-err" role="status"></p></form>');
      const create = drawer.querySelector('#kbIssueNew');
      create.onsubmit = async function (ev) {
        ev.preventDefault(); const submit = create.querySelector('[type=submit]'); if (submit.disabled) return; submit.disabled = true;
        const data = new FormData(create);
        try {
          const row = await api('/admin/issues',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:data.get('title'),category:data.get('category')})});
          drawer.close();
          if (!box.isConnected || state.area !== 'issues') return;
          state.issueId = row.id; await load(); paintIssue(box.querySelector('#kbIssueDetail'),row.id);
        } catch (e) { drawer.querySelector('#kbIssueNewError').textContent = e.message; submit.disabled = false; }
      };
    };

    await load(); if (state.issueId) paintIssue(box.querySelector('#kbIssueDetail'),state.issueId);
  }

  async function paintIssue(box, id, selection) {
    if (!box || !box.isConnected || state.area !== 'issues' || state.issueId !== id) return;
    // Internal refreshes retain the selection so parallel accepted writes can finish.
    // A new user selection invalidates them, even when it selects the same id again.
    if (!selection) box.issueSelection = selection = {};
    const isSelected = function () {
      return box.isConnected && state.area === 'issues' && state.issueId === id && box.issueSelection === selection;
    };
    if (!isSelected()) return;
    const request = box.issueRequest = (box.issueRequest || 0) + 1;
    const isCurrent = function () {
      return isSelected() && box.issueRequest === request;
    };
    box.innerHTML = listState('loading');
    let d;
    try {
      d = await api("/admin/issues/" + encodeURIComponent(id));
    } catch (e) {
      if (!isCurrent()) return;
      box.innerHTML = '<p class="kb-err" style="padding:16px">' + escapeHtml(e.message) + "</p>";
      return;
    }
    if (!isCurrent()) return;
    const notes = (d.notes || []).map(function (n) {
      return '<div class="kb-issue-note"><p>' + escapeHtml(n.body) + '</p><span class="kb-muted">' + escapeHtml(n.created_at || "") + "</span></div>";
    }).join("") || '<p class="kb-muted">还没有处理记录</p>';
    box.innerHTML = '<div class="kb-pad">' +
      "<h3>" + escapeHtml(d.title) + "</h3>" +
      '<div class="kb-actions">' + badge(d.status_label, d.status === "closed" ? "muted" : "ok") + " " +
      (d.source_note ? badge(d.source_note, "warn") : "") + '</div><div class="kb-issue-facts">' +
      kv("分类", escapeHtml(d.category_label)) +
      kv("处理人", escapeHtml(d.assignee_username || d.assignee_id || "—")) +
      kv("来源", escapeHtml((d.source_type || "—") + (d.source_id ? " " + d.source_id : ""))) +
      kv("现象", escapeHtml(d.symptom || "—")) +
      (d.close_reason_label ? kv("关闭结论", escapeHtml(d.close_reason_label + "：" + (d.close_basis || ""))) : "") +
      '</div><section class="kb-issue-section"><h4>处理记录</h4><div class="kb-issue-notes">' + notes + '</div>' +
      '<form id="kbIssueNote" class="kb-filter-row"><label class="kb-field"><span>追加记录</span><input name="text" maxlength="500" placeholder="补充处理进展"></label>' +
      '<button class="kb-btn" type="submit">追加</button></form></section>' +
      '<form id="kbIssueClose" class="kb-issue-section"><h4>更新状态</h4><div class="kb-form-grid"><label class="kb-field"><span>处理状态</span><select name="status">' +
      '<option value="doing">处理中</option><option value="open">未处理</option><option value="closed">已关闭</option></select> ' +
      '</label><label class="kb-field"><span>关闭结论（关闭时使用）</span><select name="close_reason"><option value="not_defect">复核非缺陷</option><option value="external">资料待补/外部处理</option>' +
      '<option value="unrepro">无法复现</option><option value="verified">已验证修复</option></select> ' +
      '</label></div><label class="kb-field"><span>处理依据 / 重开原因</span><input name="basis" placeholder="填写关闭依据或重新打开的原因"></label>' +
      '<div class="kb-issue-save"><label class="kb-check"><input type="checkbox" name="retested">已复测</label>' +
      '<button class="kb-btn primary" type="submit">保存状态</button></div></form></div>';
    const closeForm = box.querySelector("#kbIssueClose");
    closeForm.elements.status.value = d.status;
    closeForm.elements.close_reason.value = d.close_reason || 'not_defect';
    closeForm.elements.basis.value = d.close_basis || '';
    if (d.status === 'closed') {
      let closing = true, closeBasis = d.close_basis || '', reopenReason = '';
      closeForm.elements.status.onchange = function () {
        const nextClosing = closeForm.elements.status.value === 'closed';
        if (closing === nextClosing) return;
        if (closing) {
          closeBasis = closeForm.elements.basis.value;
          closeForm.elements.basis.value = reopenReason;
        } else {
          reopenReason = closeForm.elements.basis.value;
          closeForm.elements.basis.value = closeBasis;
        }
        closing = nextClosing;
      };
    }
    box.querySelector("#kbIssueNote").onsubmit = async function (ev) {
      ev.preventDefault();
      if (!isCurrent()) return;
      try {
        await api("/admin/issues/" + encodeURIComponent(id) + "/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: new FormData(ev.target).get("text") })
        });
        if (isSelected()) await paintIssue(box, id, selection);
      } catch (e) {
        if (isSelected()) setMsg(e.message, true);
      }
    };
    closeForm.onsubmit = async function (ev) {
      ev.preventDefault();
      if (!isCurrent()) return;
      const fd = new FormData(ev.target);
      const status = fd.get("status");
      const payload = { status: status };
      if (status === "closed") {
        payload.close_reason = fd.get("close_reason");
        payload.close_basis = fd.get("basis");
        payload.retested = !!fd.get("retested");
      } else if (d.status === "closed") {
        payload.reopen_reason = fd.get("basis");
      }
      try {
        await api("/admin/issues/" + encodeURIComponent(id), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (isSelected()) await paintIssue(box, id, selection);
      } catch (e) {
        if (isSelected()) setMsg(e.message, true);
      }
    };
  }

  window.addEventListener("beforeunload", function (e) {
    if (!state.configDirty && !state.roleDirty && !state.lexDirty) return;
    e.preventDefault();
    e.returnValue = "";
  });

  window.addEventListener('resize',function () {
    document.querySelectorAll('.kb-prompt-review').forEach(alignPromptDiff);
  });

  els.nav.addEventListener("click", function (ev) {
    const btn = ev.target.closest("[data-area]");
    if (!btn) return;
    const id = btn.getAttribute("data-area");
    if (id === state.area) return;
    if (gotoArea(id)) state.overviewReturn = null;
  });

  els.healthBtn.addEventListener("click", function () {
    els.healthPop.hidden = !els.healthPop.hidden;
  });

  document.addEventListener("click", function (ev) {
    if (els.healthPop.hidden) return;
    if (els.healthPop.contains(ev.target) || els.healthBtn.contains(ev.target)) return;
    els.healthPop.hidden = true;
  });

  async function boot() {
    try {
      state.me = await api("/auth/me");
    } catch (e) {
      if (e.status === 401) {
        return;
      }
      if (e.status === 403) {
        els.main.innerHTML = '<p class="kb-err">没有权限</p>';
        return;
      }
      els.main.innerHTML = '<p class="kb-err">登录状态暂时无法确认，请稍后重试。</p>' +
        '<button class="kb-btn" id="adminAuthRetry" type="button">重试</button>';
      document.getElementById("adminAuthRetry").addEventListener("click", boot);
      return;
    }
    if (!hasPerm("进管理模块")) {
      els.main.innerHTML = '<p class="kb-err">没有权限</p>';
      return;
    }
    els.user.textContent = state.me.username || "";
    showRequestedArea();
    loadHealth().catch(function () { /* 健康灯失败不挡住工作区 */ });
  }

  function showRequestedArea() {
    const linkedLexicon = wantsLexicon();
    if (linkedLexicon) state.area = 'lexicon';
    const denied = linkedLexicon && !areaVisible('lexicon');
    renderNav(denied);
    if (denied) {
      els.main.classList.remove('is-fit');
      els.main.innerHTML = pageHead('纠错词库', '') + '<p class="kb-err">查看纠错词库需要「配置查看」权限。</p>';
    } else showArea();
  }

  let permissionRead=0;
  async function checkReturnedPermissions() {
    if(document.hidden || !state.me)return;
    const serial=++permissionRead;
    try{
      const live=await api('/auth/me');
      if(serial!==permissionRead)return;
      const before=state.me;
      if(live.id===before.id && live.is_super===before.is_super &&
         JSON.stringify((live.permissions||[]).slice().sort())===JSON.stringify((before.permissions||[]).slice().sort()))return;
      state.me=live;
      state.lexDirty=false;
      state.inputAudit=null;state.qaItems=[];state.qaList=null;state.qaId='';state.qaQ='';
      state.convList=null;state.convDetail=null;state.fbList=null;state.audit=null;state.debugSource=null;
      document.getElementById('kbDrawer')?.remove();els.main.replaceChildren();
      if(!hasPerm('进管理模块')){els.nav.replaceChildren();els.main.textContent='没有权限';return;}
      showRequestedArea();
    }catch(error){if(error.status===401 || error.status===403)els.main.replaceChildren();}
  }
  window.addEventListener('focus',checkReturnedPermissions);
  document.addEventListener('visibilitychange',checkReturnedPermissions);

  boot();
})();
