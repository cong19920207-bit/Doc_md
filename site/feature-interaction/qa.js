/**
 * 正式知识问答工作区：多会话、流式回答、出处跳转、配置/重建/明细/热度。
 * 回答过程来自服务端实际事件；空状态允许建议 chips（C22）。
 */
(function () {
  const API = "/api/kb";
  const CONV_KEY = "hayyo-kb-qa-conversations-v1";
  const STAGE_LABEL = {
    route: "理解问题中…",
    task_prep: "梳理任务中…",
    recall: "查找此前对话中…",
    conversation: "整理此前对话…",
    check: "核对原文中…",
    repair: "按原文修正中…",
    reconnect: "连接中断，正在查询结果…",
    smalltalk: "回复中…",
    clarify: "整理澄清问题…",
    rewrite: "改写中…",
    retrieve: "检索中…",
    rerank: "重排中…",
    generate: "生成中…"
  };
  const UNWRITTEN_HINT = "本轮日志未写入，反馈不会进明细";
  const CHIP_FIXED = [
    {
      label: "链接支付权益",
      title: "币商用链接支付帮朋友充金币：付款人能拿 VIP 积分和拉新返利吗？收货人呢？这笔算不算收货人的首充？会不会进充值任务进度？",
      query: "币商用链接支付帮朋友充金币：付款人能拿 VIP 积分和拉新返利吗？收货人呢？这笔算不算收货人的首充？会不会进充值任务进度？"
    },
    {
      label: "币商转账规则",
      title: "币商给用户转了 20000 金币。这笔会进 Billionaires 充值榜吗？算不算用户首充？会不会给用户加 VIP 财富值？",
      query: "币商给用户转了 20000 金币。这笔会进 Billionaires 充值榜吗？算不算用户首充？会不会给用户加 VIP 财富值？"
    },
    {
      label: "游戏使用限制",
      title: "非 VIP 在语聊房 Game Center 点 Bounty Racing 会怎样？如果这个房间同时开着 Ludo，我关掉数值游戏弹窗后，休闲游戏还在吗？Lord of Olympus 有 VIP 限制吗？",
      query: "非 VIP 在语聊房 Game Center 点 Bounty Racing 会怎样？如果这个房间同时开着 Ludo，我关掉数值游戏弹窗后，休闲游戏还在吗？Lord of Olympus 有 VIP 限制吗？"
    },
    {
      label: "VIP 保级规则",
      title: "VIP 保级扣的是财富值还是金币？200 金币等于多少财富值？退款怎么扣？",
      query: "VIP 保级扣的是财富值还是金币？200 金币等于多少财富值？退款怎么扣？"
    }
  ];

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function truncate18(text) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    if (!t) return "新对话";
    return t.length > 18 ? t.slice(0, 18) : t;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(text) {
    const old = document.querySelector(".toast");
    if (old) old.remove();
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1800);
  }

  function emptyConv() {
    return {
      id: uid("c"),
      title: "新对话",
      titleLocked: false,
      messages: [],
      lastChunks: [],
      citationsOpen: {},
      updatedAt: Date.now()
    };
  }

  function sanitizeConv(raw) {
    const c = emptyConv();
    if (!raw || typeof raw !== "object") return c;
    c.id = String(raw.id || c.id);
    c.title = String(raw.title || "新对话");
    c.titleLocked = Boolean(raw.titleLocked);
    c.messages = Array.isArray(raw.messages)
      ? raw.messages.filter(function (m) { return m && m.role && !m.pending; })
      : [];
    c.lastChunks = Array.isArray(raw.lastChunks) ? raw.lastChunks : [];
    c.citationsOpen = raw.citationsOpen && typeof raw.citationsOpen === "object" ? raw.citationsOpen : {};
    c.updatedAt = Number(raw.updatedAt) || Date.now();
    c.saveBlockedExecId = raw.saveBlockedExecId ? String(raw.saveBlockedExecId) : null;
    return c;
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(CONV_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const list = (parsed.conversations || []).map(sanitizeConv);
      if (!list.length) return null;
      let activeId = parsed.activeId;
      if (!list.some(function (c) { return c.id === activeId; })) activeId = list[0].id;
      return { conversations: list, activeId: activeId };
    } catch (e) {
      return null;
    }
  }

  // 启动先不读 localStorage：已登录必须以云端为准，避免把本机旧对话画给当前账号
  const state = {
    conversations: [emptyConv()],
    activeId: null,
    sessionEpoch: 0,
    listEpoch: 0,
    listRequest: 0,
    navigation: 0,
    convNextOffset: null,
    persistError: false,
    health: null,
    overlay: null,
    me: null
  };
  if (!state.activeId) state.activeId = state.conversations[0].id;

  // 运行/草稿属于会话；它们不进入兼容 payload，也不因导航而终止。
  const conversationUi = new Map();
  function uiFor(id) {
    if (!conversationUi.has(id)) conversationUi.set(id, {
      draft: "", failedDraft: "", banner: "", pendingRequest: null, run: null,
      mutationEpoch: 0, mutating: false, retrying: false,
      writeTail: Promise.resolve(), writeUnknown: false
    });
    return conversationUi.get(id);
  }
  function isBusy(id) {
    const ui = conversationUi.get(id == null ? state.activeId : id);
    return Boolean(ui && ui.run);
  }
  function hasRunning() {
    return Array.from(conversationUi.values()).some(function (ui) { return ui.run || ui.mutating || ui.retrying; });
  }
  function source(conv) {
    return { conv: conv, convId: conv.id, accountId: state.me && state.me.id,
      sessionEpoch: state.sessionEpoch, mutationEpoch: uiFor(conv.id).mutationEpoch };
  }
  function sourcePresent(ctx) {
    return ctx.sessionEpoch === state.sessionEpoch && ctx.accountId === (state.me && state.me.id) &&
      state.conversations.indexOf(ctx.conv) >= 0;
  }
  function sourceValid(ctx) {
    return sourcePresent(ctx) && uiFor(ctx.convId).mutationEpoch === ctx.mutationEpoch;
  }
  function isCurrentRun(run) {
    return sourceValid(run) && uiFor(run.convId).run === run;
  }
  function invalidateSession() {
    state.entryAccount = null;
    state.sessionEpoch += 1;
    state.listEpoch += 1;
    conversationUi.clear();
    if (els.input) els.input.value = "";
  }
  function touch(conv) {
    uiFor(conv.id).mutationEpoch += 1;
    conv.historyRequest = (conv.historyRequest || 0) + 1;
    state.listEpoch += 1;
  }
  function startRun(conv, execId, targetId, opType, requestId) {
    touch(conv);
    const run = Object.assign(source(conv), { execId: execId, targetId: targetId,
      opType: opType, clientRequestId: requestId, phase: "running", terminal: false });
    uiFor(conv.id).run = run;
    return run;
  }
  function finishRun(run) {
    if (!isCurrentRun(run) || run.phase === "unknown") return;
    if (run.finalize && !run.finalized) { run.finalized = true; run.finalize(); }
    uiFor(run.convId).run = null;
    run.conv.updatedAt = Date.now();
    persist(run.conv);
    renderConversation(run.convId);
    renderList();
  }
  function renderConversation(id) {
    if (state.activeId === id) render();
  }
  function rememberDraft() {
    if (els.input && active()) uiFor(state.activeId).draft = els.input.value;
  }
  function selectConversation(conv) {
    state.activeId = conv.id;
    if (state.me) {
      try { localStorage.setItem('hayyo-qa-last.'+state.me.id,conv.id); } catch (_) {}
    }
    if (els.input) els.input.value = uiFor(conv.id).draft;
    render();
  }
  function restoreDraft(conv, text) {
    const ui = uiFor(conv.id);
    if (!ui.draft) ui.draft = text || "";
    else if (ui.draft !== text) ui.failedDraft = text || "";
    if (state.activeId === conv.id && els.input) {
      els.input.value = ui.draft;
      autosizeInput();
    }
  }
  function notifyConversation(conv, text) {
    uiFor(conv.id).banner = text;
    if (state.activeId === conv.id) { setBanner(text, conv); toast(text); }
  }

  const els = {
    list: document.getElementById("qaConvList"),
    messages: document.getElementById("qaMessages"),
    correctionDock: document.getElementById("qaCorrectionDock"),
    composerBox: document.getElementById("qaComposerBox"),
    welcome: document.getElementById("qaWelcome"),
    suggestions: document.getElementById("qaSuggestions"),
    conversationHead: document.getElementById("qaConversationHead"),
    conversationTitle: document.getElementById("qaConversationTitle"),
    input: document.getElementById("qaInput"),
    send: document.getElementById("qaSend"),
    stage: document.getElementById("qaStage"),
    banner: document.getElementById("qaBanner"),
    health: document.getElementById("qaHealth"),
    overlay: document.getElementById("qaOverlay"),
    workspace: document.getElementById("qaWorkspace"),
    citePane: document.getElementById("qaCitePane"),
    citePaneBody: document.getElementById("qaCitePaneBody"),
    citePaneTitle: document.getElementById("qaCitePaneTitle"),
    newBtn: document.querySelector("[data-qa-new]"),
    clearBtn: document.querySelector("[data-qa-clear]"),
    account: document.getElementById("qaAccount"),
    accountBtn: document.getElementById("qaAccountBtn"),
    accountName: document.getElementById("qaAccountName"),
    accountMenu: document.getElementById("qaAccountMenu")
  };

  // A cached shell may still load the newer script during a static-asset refresh.
  if (!els.correctionDock && els.input) {
    els.composerBox = els.input.closest('.qa-composer-box');
    if (els.composerBox) {
      els.composerBox.id = 'qaComposerBox';
      els.correctionDock = document.createElement('div');
      els.correctionDock.id = 'qaCorrectionDock';
      els.correctionDock.className = 'qa-correction-dock';
      els.correctionDock.hidden = true;
      els.composerBox.before(els.correctionDock);
    }
  }

  const heatChipCache = { items: null, loading: false };

  function hasPerm(name) {
    if (!state.me) return false;
    if (state.me.is_super) return true;
    return (state.me.permissions || []).indexOf(name) >= 0;
  }

  function setAccountOpen(open) {
    if (!els.account) return;
    var shown = Boolean(open) && Boolean(state.me);
    els.account.classList.toggle("open", shown);
    if (els.accountBtn) {
      els.accountBtn.setAttribute("aria-expanded", shown ? "true" : "false");
    }
  }

  function renderAccount() {
    if (!els.account || !els.accountBtn || !els.accountMenu) return;
    els.account.hidden = !state.me;
    if (!state.me) {
      setAccountOpen(false);
      return;
    }
    if (els.accountName) els.accountName.textContent = state.me.username || "账号";
    var entry = els.accountMenu.querySelector("#qaAdminEntry");
    if (hasPerm("进管理模块")) {
      if (!entry) {
        entry = document.createElement("a");
        entry.id = "qaAdminEntry";
        entry.href = "/kb-admin/";
        entry.textContent = "进管理模块";
        els.accountMenu.appendChild(entry);
      }
    } else if (entry) {
      entry.remove();
    }
  }

  function goLogin() {
    var next = window.location.pathname + window.location.search + window.location.hash;
    window.location.replace("/login/?next=" + encodeURIComponent(next || "/feature-interaction/"));
  }

  async function sessionFetch(url, options) {
    const epoch = state.sessionEpoch;
    const res = await fetch(url, options);
    if (res.status === 401 && epoch === state.sessionEpoch) {
      invalidateSession();
      state.me = null;
      goLogin();
    }
    return res;
  }

  function syncLoginWall() {
    if (!state.me) {
      refreshMe();
      return;
    }
    renderAccount();
  }

  function applyLocalStore() {
    const stored = loadStore();
    if (!stored) return;
    state.conversations = stored.conversations;
    state.activeId = stored.activeId;
  }

  async function refreshMe() {
    const epoch = state.sessionEpoch;
    try {
      const res = await sessionFetch(API + "/auth/me", { credentials: "same-origin" });
      if (res.status === 401) return;
      if (!res.ok) throw new Error("identity unavailable");
      const me = await res.json();
      if (epoch !== state.sessionEpoch) return;
      if (state.me && state.me.id !== me.id) invalidateSession();
      state.me = me;
    } catch (e) {
      toast("登录状态暂时无法确认，请稍后重试");
      return;
    }
    renderAccount();
    if (!hasRunning()) await loadCloud();
    else await loadAnswerHistory(active());
    render();
  }

  function active() {
    return state.conversations.find(function (c) { return c.id === state.activeId; }) || state.conversations[0];
  }

  async function saveCloud(conv) {
    if (!state.me || !conv || !conv.id) return;
    const ui = uiFor(conv.id);
    if (ui.mutating) return;
    const ctx = source(conv);
    const body = JSON.stringify({
      title: conv.title, titleLocked: conv.titleLocked,
      messages: (conv.messages || []).filter(function (m) { return !m.pending; }),
      lastChunks: conv.lastChunks || [], citationsOpen: conv.citationsOpen || {}
    }, (key, value) => key === "correctionNotice" ? undefined : value);
    ui.writeTail = ui.writeTail.then(async function () {
      if (!sourceValid(ctx) || ui.mutating) return;
      try {
        const res = await sessionFetch(API + "/conversations/" + encodeURIComponent(conv.id), {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: body
        });
        // 网络结果未知时，不能让随后清空越过仍可能在途的旧写入。
        if (!res.ok && res.status >= 500) ui.writeUnknown = true;
      } catch (e) { ui.writeUnknown = true; }
    });
    return ui.writeTail;
  }

  async function loadAnswerHistory(conv) {
    if (!conv || !state.me || isBusy(conv.id) || conv.saveBlockedExecId || uiFor(conv.id).mutating || uiFor(conv.id).retrying) return;
    const ctx = source(conv);
    const requestNo = (conv.historyRequest || 0) + 1;
    conv.historyRequest = requestNo;
    try {
      const res = await sessionFetch(API + "/conversations/" + encodeURIComponent(conv.id) + "/answer-history", {
        credentials: "same-origin"
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!sourceValid(ctx) || isBusy(conv.id) || conv.saveBlockedExecId ||
          uiFor(conv.id).mutating || uiFor(conv.id).retrying || conv.historyRequest !== requestNo) return;
      if (data.authoritative && Array.isArray(data.messages)) {
        conv.messages = data.messages;
        const last = conv.messages.slice().reverse().find(function (m) { return m.role !== "user"; });
        conv.lastChunks = last && last.citations || [];
      }
    } catch (err) {
      // 已有展示缓存保留；读取失败不伪造空历史。
    }
  }

  async function loadCloud() {
    if (!state.me) return;
    const epoch = state.sessionEpoch, local = state.listEpoch, requestNo = ++state.listRequest;
    try {
      const res = await sessionFetch(API + "/conversations", { credentials: "same-origin" });
      if (!res.ok) return;
      const data = await res.json();
      if (epoch !== state.sessionEpoch || local !== state.listEpoch || requestNo !== state.listRequest || hasRunning()) return;
      state.convNextOffset = data.next_offset == null ? null : data.next_offset;
      let items = (data.items || []).map(sanitizeConv);
      if (!items.length) {
        const created = await sessionFetch(API + "/conversations", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "新对话" })
        });
        if (created.ok) items = [sanitizeConv(await created.json())];
      }
      if (!items.length) return;
      if (epoch !== state.sessionEpoch || local !== state.listEpoch || hasRunning()) return;
      // 复用会话对象及本地未保存结果，异步回调不能写入脱离列表的副本。
      items = items.map(function (item) {
        const existing = state.conversations.find(function (c) { return c.id === item.id; });
        if (!existing) return item;
        if (!existing.saveBlockedExecId) Object.assign(existing, item);
        return existing;
      });
      rememberDraft();
      state.conversations = items;
      state.listEpoch += 1;
      const nav=state.navigation;
      const entering=state.entryAccount!==state.me.id;
      if (entering) {
        state.entryAccount=state.me.id;
        let priorId,upgrade;
        try {priorId=localStorage.getItem('hayyo-qa-last.'+state.me.id);} catch (_) {}
        try {
          const token=document.cookie.split('; ').find(v=>v.startsWith('kb_qa_upgrade='));
          if (token) {
            const hint=JSON.parse(decodeURIComponent(token.slice(token.indexOf('=')+1)));
            document.cookie='kb_qa_upgrade=; Max-Age=0; Path=/; SameSite=Strict';
            if (hint.account===state.me.id) {upgrade=hint;priorId=hint.conversation;}
          }
        } catch (_) {}
        let target=items.find(c=>c.id===priorId);
        if (priorId && !target && state.convNextOffset!=null) {
          try {
            target=sanitizeConv(await inputApi('/conversations/'+encodeURIComponent(priorId)));
            if (!items.some(c=>c.id===target.id)) items.push(target);
          } catch (_) {}
        }
        if (state.navigation!==nav || epoch!==state.sessionEpoch) return;
        target=target || items[0];
        selectConversation(target);
        if (upgrade && target.id===upgrade.conversation) uiFor(target.id).upgradeInput=upgrade.input;
        const navigationType=window.performance?.getEntriesByType?.('navigation')?.[0]?.type;
        if (!upgrade && hasPerm('知识问答') && navigationType!=='reload') {
          let landing;
          try {landing=await inputApi('/conversations/'+encodeURIComponent(target.id)+'/return-state');} catch (_) {}
          if (state.navigation!==nav || epoch!==state.sessionEpoch) return;
          if (landing?.new_conversation && await createConversation()) {
            if (landing.waiting_input_id) uiFor(state.activeId).previousCard={
              input_id:landing.waiting_input_id,conversation_id:target.id
            };
          }
        }
      } else if (!items.some(c=>c.id===state.activeId)) {
        selectConversation(items[0]);
      }
      const selected=active();
      await loadAnswerHistory(selected);
      await restoreInput(selected);
    } catch (e) {}
  }

  // 会话列表按页加载，不设数量上限
  async function loadMoreConvs() {
    if (!state.me || state.convNextOffset == null) return;
    const epoch = state.sessionEpoch, local = state.listEpoch, requestNo = state.listRequest;
    try {
      const res = await sessionFetch(API + "/conversations?offset=" + encodeURIComponent(state.convNextOffset), {
        credentials: "same-origin"
      });
      if (!res.ok) return;
      const data = await res.json();
      const known = {};
      if (epoch !== state.sessionEpoch || local !== state.listEpoch || requestNo !== state.listRequest) return;
      state.conversations.forEach(function (c) { known[c.id] = true; });
      (data.items || []).map(sanitizeConv).forEach(function (c) {
        if (!known[c.id]) state.conversations.push(c);
      });
      state.convNextOffset = data.next_offset == null ? null : data.next_offset;
      renderList();
    } catch (e) {}
  }

  function persist(conv) {
    if (state.me) {
      if (conv) saveCloud(conv);
      return true;
    }
    const payload = {
      activeId: state.activeId,
      conversations: state.conversations.map(function (c) {
        return {
          id: c.id,
          title: c.title,
          titleLocked: c.titleLocked,
          messages: (c.messages || []).filter(function (m) { return !m.pending; }),
          lastChunks: c.lastChunks,
          citationsOpen: c.citationsOpen,
          updatedAt: c.updatedAt
        };
      })
    };
    try {
      localStorage.setItem(CONV_KEY, JSON.stringify(payload, (key, value) => key === "correctionNotice" ? undefined : value));
      state.persistError = false;
      return true;
    } catch (e) {
      state.persistError = true;
      toast("对话未保存");
      return false;
    }
  }

  function setBanner(text, conv) {
    conv = conv || active();
    if (conv) uiFor(conv.id).banner = text;
    if (conv && state.activeId !== conv.id) return;
    if (!els.banner) return;
    if (!text) {
      els.banner.hidden = true;
      els.banner.textContent = "";
      return;
    }
    els.banner.hidden = false;
    els.banner.textContent = text;
  }

  function collectionLabel(c) {
    return c === "hayyo-admin" ? "后台库" : "客户端库";
  }

  function citeButton(c) {
    const feature = ((window.FEATURE_DATA && window.FEATURE_DATA.features) || []).find(function (f) { return f.id === c.feature_id; });
    const excerpt = c.excerpt || c.content || c.text || "";
    const col = '<span class="qa-tag' + (c.collection === "hayyo-admin" ? " admin" : "") + '">' +
      escapeHtml(collectionLabel(c.collection)) + "</span>";
    return (
      '<button class="qa-chunk" type="button" data-cite-path="' + escapeHtml(c.path || "") +
        '" data-cite-anchor="' + escapeHtml(c.anchor || "") +
        '" data-cite-heading="' + escapeHtml(c.heading || "") +
        '" data-cite-chunk="' + escapeHtml(c.chunk_id || "") +
        '" data-cite-hash="' + escapeHtml(c.content_hash || "") + '">' +
        col +
        (feature ? '<span class="qa-cite-feature">' + escapeHtml(feature.name) + '</span>' : '') +
        '<span class="name">' + escapeHtml(c.heading || c.chunk_id || "") + "</span>" +
        (excerpt ? '<span class="qa-cite-excerpt">' + escapeHtml(String(excerpt).slice(0, 180)) + (String(excerpt).length > 180 ? '…' : '') + '</span>' : '') +
        '<span class="meta">' + escapeHtml(c.path || "") + " · #" + escapeHtml(c.anchor || "") + "</span>" +
        '<span class="qa-cite-open">查看原文 <span aria-hidden="true">↗</span></span>' +
      "</button>"
    );
  }

  function hasAnswerBody(m) {
    return Boolean(m && !m.pending && m.text && (m.role === "assistant" || m.refused));
  }

  // 操作条用内联 SVG，不引入图标库
  function iconSvg(kind) {
    return window.HayyoIcons.svg(kind, 'qa-ico');
  }

  function iconBtn(opts) {
    return (
      '<button class="kb-btn qa-icon-btn' + (opts.on ? " is-on" : "") +
        '" type="button" title="' + escapeHtml(opts.label) +
        '" aria-label="' + escapeHtml(opts.label) + '"' +
        (opts.on ? ' aria-pressed="true"' : "") +
        (opts.attrs || "") + ">" +
        iconSvg(opts.kind) +
        (opts.badge || "") +
      "</button>"
    );
  }

  function openCiteMsgId(conv) {
    const map = (conv && conv.citationsOpen) || {};
    const ids = Object.keys(map).filter(function (k) { return map[k]; });
    return ids.length ? ids[0] : "";
  }

  // 同一时间只打开一条回答的出处面板
  function setCiteOpen(conv, msgId, open) {
    if (!conv) return;
    if (!conv.citationsOpen || typeof conv.citationsOpen !== "object") conv.citationsOpen = {};
    if (!open) {
      if (msgId) delete conv.citationsOpen[msgId];
      return;
    }
    conv.citationsOpen = {};
    if (msgId) conv.citationsOpen[msgId] = true;
  }

  function actionBarHtml(m) {
    if (!m || m.pending || m.role === "user") return "";
    const id = escapeHtml(m.id);
    const keys = [];
    const cites = m.citations || [];
    const citeOpen = Boolean(active().citationsOpen && active().citationsOpen[m.id]);
    if (cites.length) {
      keys.push('<button class="kb-btn qa-cite-toggle' + (citeOpen ? ' is-on' : '') +
        '" type="button" data-toggle-cite="' + id + '" aria-controls="qaCitePane" aria-expanded="' + citeOpen +
        '">' + iconSvg("cite") + '<span>查看出处 · ' + cites.length + '</span></button>');
    }
    if (hasAnswerBody(m)) {
      keys.push(iconBtn({ kind: "copy", label: "复制回答", attrs: ' data-copy="' + id + '"' }));
      // 未保存的回复不开放赞踩（服务端同样拒收）
      if (!m.unsaved) {
        keys.push(iconBtn({
          kind: "up",
          label: "赞",
          on: m.feedback === "赞",
          attrs: ' data-qa-fb="up" data-msg="' + id + '"'
        }));
        keys.push(iconBtn({
          kind: "down",
          label: "踩",
          on: m.feedback === "踩",
          attrs: ' data-qa-fb="down" data-msg="' + id + '"'
        }));
      }
      keys.push(iconBtn({ kind: "regen", label: "刷新", attrs: ' data-qa-regen="' + id + '"' }));
    } else {
      keys.push(iconBtn({ kind: "regen", label: "刷新", attrs: ' data-qa-regen="' + id + '"' }));
    }
    if (m.unsaved && active().saveBlockedExecId === m.round_id) {
      keys.push('<button class="kb-btn qa-retry-save" type="button" data-qa-retry-save="' + id + '">重试保存</button>');
    }
    if (Array.isArray(m.versions) && m.versions.length > 1) {
      keys.push(
        '<span class="qa-ver">' +
          '<button class="kb-btn qa-icon-btn" type="button" title="上一版本" aria-label="上一版本" data-ver-step="-1" data-msg="' + id + '"' +
            (m.viewIndex <= 0 ? " disabled" : "") + ">‹</button>" +
          '<span class="qa-ver-no">' + (m.viewIndex + 1) + "/" + m.versions.length + "</span>" +
          '<button class="kb-btn qa-icon-btn" type="button" title="下一版本" aria-label="下一版本" data-ver-step="1" data-msg="' + id + '"' +
            (m.viewIndex >= m.versions.length - 1 ? " disabled" : "") + ">›</button>" +
        "</span>"
      );
    }
    return '<div class="qa-actions">' + keys.join("") + "</div>";
  }

  // STEP-Q20：历史引用（此前对话·时间·版本）。点开时按当前可见性复核，复核得到的原文只放在内存里，不写进缓存
  const histOpen = {};

  function historyRefsHtml(m) {
    const refs = m.historyRefs || [];
    if (!refs.length) return "";
    return '<div class="qa-hist">' + refs.map(function (r) {
      const label = "此前对话 · " + (r.role === "user" ? "提问" : "回答") +
        (r.version_no ? " 第 " + r.version_no + " 版" : "") + (r.time ? " · " + r.time : "");
      const key=[r.conversation_id,r.message_id,r.input_revision_id||"",r.text_source||"raw"].join("/");
      const open=histOpen[key];
      return (
        '<button class="qa-hist-ref" type="button" data-hist-conv="' + escapeHtml(r.conversation_id || "") +
          '" data-hist-source="'+escapeHtml(r.text_source||"raw")+'" data-hist-revision="'+escapeHtml(r.input_revision_id||"")+'" data-hist-msg="' + escapeHtml(r.message_id || "") + '">' + escapeHtml(label) + "</button>" +
        (open ? '<div class="qa-hist-text">' + escapeHtml(open) + "</div>" : "")
      );
    }).join("") + "</div>";
  }

  async function checkHistoryRef(convId, msgId, sourceKind, revision) {
    const key=[convId,msgId,revision||"",sourceKind||"raw"].join("/");
    const ctx=source(active());
    if (!convId || !msgId) return;
    if (histOpen[key]) {
      delete histOpen[key];
      render();
      return;
    }
    let res = null;
    let data = {};
    try {
      res = await sessionFetch(API + "/conversations/" + encodeURIComponent(convId) + "/messages/" +
        encodeURIComponent(msgId) + (revision ? "?text_source="+encodeURIComponent(sourceKind)+"&input_revision_id="+encodeURIComponent(revision) : ""), { credentials: "same-origin" });
      data = await res.json().catch(function () { return {}; });
    } catch (err) {
      toast("此前内容暂时无法读取");
      return;
    }
    if (!res.ok || !data.message) {
      toast(data.message && typeof data.message === "string" ? data.message : "此前内容已不可查看");
      return;
    }
    if (!sourceValid(ctx)) return;
    histOpen[key] = data.message.content || "";
    render();
  }

  function processIsOpen(m) {
    return typeof m.processOpen === "boolean" ? m.processOpen :
      Boolean(m.pending && !m.text && !m.processAutoFolded);
  }

  function processHtml(m) {
    const p = m.process;
    if (!p || !Array.isArray(p.steps) || !p.steps.length) return "";
    const open = processIsOpen(m);
    const last = p.steps[p.steps.length - 1];
    const summary = m.stage === "reconnect" ? STAGE_LABEL.reconnect :
      (p.state === "running" && m.pending ? (STAGE_LABEL[m.stage] || last.title + "中…") : (p.summary || "过程记录"));
    const statusLabel = { running: "进行中", done: "已完成", warning: "需注意", error: "未完成" };
    const contentId = "qa-process-" + m.id;
    const steps = p.steps.map(function (step) {
      const status = statusLabel[step.state] || "已记录";
      const mark = step.state === "done" ? "✓" : (step.state === "running" ? "" : "!");
      return '<li class="qa-process-step is-' + escapeHtml(step.state) + '">' +
        '<span class="qa-process-mark" aria-label="' + status + '">' + mark + '</span>' +
        '<div class="qa-process-step-body"><div class="qa-process-step-title">' + escapeHtml(step.title) +
        '<span>' + status + '</span></div><ul class="qa-process-lines">' +
        (step.details || []).map(function (line) { return '<li>' + escapeHtml(line) + '</li>'; }).join("") +
        '</ul>' + ((step.sources || []).length ? '<div class="qa-process-sources">' +
          step.sources.map(citeButton).join("") + '</div>' : '') + '</div></li>';
    }).join("");
    return '<section class="qa-process" aria-label="回答过程">' +
      '<button type="button" class="qa-process-toggle" data-toggle-process="' + escapeHtml(m.id) +
      '" aria-expanded="' + open + '" aria-controls="' + escapeHtml(contentId) + '">' +
      '<span class="qa-process-chevron" aria-hidden="true">›</span><span class="qa-process-label">回答过程</span>' +
      '<span class="qa-process-summary">' + escapeHtml(summary) + '</span>' +
      (p.document_count ? '<span class="qa-process-count">参考 ' + p.document_count + ' 份文档</span>' : '') +
      '</button><div id="' + escapeHtml(contentId) + '"' + (open ? '' : ' hidden') +
      '><ol class="qa-process-steps">' + steps + '</ol></div></section>';
  }

  function userMessageHtml(contentHtml) {
    return '<div class="qa-row user"><div class="qa-avatar">我</div><div class="qa-bubble">' +
      '<div class="qa-body">' + contentHtml + '</div></div></div>';
  }

  function messageHtml(m) {
    if (m.role === "user") return userMessageHtml(escapeHtml(m.text));
    const flags = [];
    if (m.refused) flags.push('<span class="qa-tag warn">文档未写</span>');
    if (m.unsaved && !m.pending) flags.push('<span class="qa-tag warn">未保存</span>');
    if (m.saveLost) flags.push('<span class="qa-tag warn">保存失败，内容无法恢复</span>');
    // STEP-Q10（UD-01）：流式正文先标草稿，检查通过转正式；修正稿替换后标注
    if (m.draft) flags.push('<span class="qa-tag">草稿·核对中</span>');
    if (m.corrected && !m.draft) flags.push('<span class="qa-tag">已按原文修正</span>');
    let body;
    if (m.process && m.process.steps && m.process.steps.length) {
      body = processHtml(m) + (m.text ? answerBodyHtml(m) : "");
    } else if (m.pending && !m.text) {
      body = '<div class="qa-stage">' + escapeHtml(STAGE_LABEL[m.stage] || "处理中…") + "</div>";
    } else if (m.pending && m.text) {
      body = '<div class="qa-stage">' + escapeHtml(STAGE_LABEL[m.stage] || "生成中…") +
        '</div>' + answerBodyHtml(m);
    } else {
      body = answerBodyHtml(m);
    }
    const cls = ["qa-bubble"];
    if (m.role === "system") cls.push("system");
    if (m.refused) cls.push("refuse");
    return (
      '<div class="qa-row">' +
        '<div class="qa-avatar">' + (m.role === "system" ? "!" : "答") + "</div>" +
        '<div class="' + cls.join(" ") + '">' +
          (m.role === "assistant" ? '<div class="qa-answer-byline">' + window.HayyoIcons.svg("core") + 'Hayyo <span>知识问答</span></div>' : '') +
          (flags.length ? '<div class="qa-flags">' + flags.join("") + "</div>" : "") +
          body +
          (m.correctionNotice ? '<p class="qa-input-notice">' + escapeHtml(m.correctionNotice) + '</p>' : '') +
          historyRefsHtml(m) +
          actionBarHtml(m) +
        "</div>" +
      "</div>"
    );
  }

  function answerBodyHtml(m) {
    const formatted = m.role === "assistant" && window.KBMarkdown;
    return '<div class="qa-body' + (formatted ? ' qa-markdown' : '') + '">' +
      (formatted ? window.KBMarkdown.parse(m.text || "", { safeText: true }) : escapeHtml(m.text || "")) + '</div>';
  }

  function chipButton(title, query, label) {
    return (
      '<button class="qa-chip' + (label ? ' qa-question-card' : '') + '" type="button" data-qa-chip="' + escapeHtml(query) + '">' +
        (label ? '<strong>' + escapeHtml(label) + '</strong><span>' + escapeHtml(title) + '</span>' : escapeHtml(title)) +
      "</button>"
    );
  }

  function emptyHtml() {
    const fixed = CHIP_FIXED.map(function (c) { return chipButton(c.title, c.query, c.label); }).join("");
    const heat = (heatChipCache.items || []).map(function (c) { return chipButton(c.title, c.query); }).join("");
    return (
        '<div class="qa-chips">' +
          '<div class="qa-chips-heading"><h3>从这些场景开始</h3><span>点击提问</span></div>' +
          '<div class="qa-chips-fixed">' + fixed + "</div>" +
          (heat ? '<div class="qa-chips-heat"><span class="qa-chips-label">最近常问</span>' + heat + "</div>" : "") +
      "</div>"
    );
  }

  async function refreshHeatChips() {
    if (!state.me || !hasPerm("知识问答")) {
      heatChipCache.items = [];
      heatChipCache.loading = false;
      return;
    }
    if (heatChipCache.loading) return;
    heatChipCache.loading = true;
    try {
      const res = await sessionFetch(API + "/heatmap", { credentials: "same-origin" });
      if (!res.ok) {
        heatChipCache.items = [];
      } else {
        const data = await res.json();
        const items = (data.items || []).slice(0, 4);
        heatChipCache.items = items.map(function (it) {
          const name = it.display_name || it.feature_id || "";
          const q = name + " 有哪些现行规则？";
          return { title: q, query: q };
        });
      }
    } catch (e) {
      heatChipCache.items = [];
    }
    heatChipCache.loading = false;
    const conv = active();
    if (els.suggestions && conv && !conv.messages.length) {
      renderMessages();
    }
  }

  function renderHealth() {
    if (!els.health) return;
    const h = state.health;
    const ok = h && h.qdrant_ready && h.config_ready;
    els.health.className = "health-dot" + (ok ? "" : " bad");
    let msg = "检查中…";
    if (h) {
      const keys = [];
      if (h.key_dashscope === "未配置") keys.push("DashScope");
      if (h.key_deepseek === "未配置") keys.push("DeepSeek");
      if (!h.qdrant_ready) msg = "索引未就绪";
      else if (keys.length) msg = "缺 Key：" + keys.join("/");
      else if (!h.index_ready) msg = "索引未就绪";
      else msg = "知识库就绪";
    }
    els.health.innerHTML = "<i></i><span>" + escapeHtml(msg) + "</span>";
  }

  function renderList() {
    if (!els.list) return;
    const list = state.conversations.slice().sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    let lastGroup = "";
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    els.list.innerHTML = list.map(function (c) {
      const run = uiFor(c.id).run;
      const runLabel = run ? (run.phase === "unknown" ? "结果待确认" : (run.phase === "polling" ? "查询中" : "生成中")) : "";
      const group = c.updatedAt >= today.getTime() ? "今天" : "更早";
      const heading = group !== lastGroup ? '<h3 class="qa-conv-group">' + group + '</h3>' : '';
      lastGroup = group;
      return (
        heading +
        '<div class="qa-conv-item' + (c.id === state.activeId ? " active" : "") + '" data-conv="' + escapeHtml(c.id) + '">' +
          '<button class="qa-conv-select" type="button" aria-current="' + (c.id === state.activeId ? 'true' : 'false') + '" title="' + escapeHtml(c.title) + '"><span class="qa-conv-symbol" aria-hidden="true">' + window.HayyoIcons.svg("thread") + '</span><span class="qa-conv-title">' + escapeHtml(c.title) + '</span></button>' +
          (runLabel ? '<span class="qa-conv-status" role="status">' + runLabel + '</span>' : '') +
          '<button class="qa-conv-del" type="button"' + (run || uiFor(c.id).mutating ? ' disabled' : '') + ' aria-label="删除对话：' + escapeHtml(c.title) + '" data-del="' + escapeHtml(c.id) + '">删除</button>' +
        "</div>"
      );
    }).join("") + (state.convNextOffset != null
      ? '<button class="qa-conv-more" type="button" data-conv-more>加载更多</button>'
      : "");
  }

  function cardUrl(card, action) {
    return '/conversations/'+encodeURIComponent(card.conversation_id)+'/inputs/'+encodeURIComponent(card.input_id)+(action?'/'+action:'');
  }
  async function inputApi(path, body) {
    const options={credentials:'same-origin'};
    if(body!==undefined) Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const res=await sessionFetch(API+path,options);
    const data=await res.json();
    if(!res.ok) {const err=new Error(data.message || '暂时无法读取，请重试');err.status=res.status;err.card=data.card;throw err;}
    return data;
  }
  function showInput(conv,card) {
    const ui=uiFor(conv.id);
    if (!ui.card || ui.card.input_id!==card.input_id) {
      ui.cardEdit={index:0,furthest:0,pane:'choose',choices:{},manual:null,mode:'confirm',collapsed:false};
    }
    ui.card=card;
    renderConversation(conv.id);
  }
  async function restoreInput(conv) {
    if (!state.me || !hasPerm('知识问答')) return;
    const ctx = source(conv), ui = uiFor(conv.id), prior = ui.card;
    if (ui.sending || ui.submitting || isBusy(conv.id)) return;
    try {
      const hint=ui.upgradeInput;
      const card = hint ? await inputApi(cardUrl({conversation_id:conv.id,input_id:hint})) :
        (await inputApi('/conversations/' + encodeURIComponent(conv.id) + '/current-input')).card;
      ui.upgradeInput=null;
      if (!sourceValid(ctx) || ui.card !== prior || ui.sending || ui.submitting) return;
      if (!card) {
        ui.card = null;
      } else if (card.state === 'accepted') {
        ui.card = null;
        if (!conv.messages.some(m => m.role !== 'user' && (m.round_id === card.exec_id ||
            (m.versions || []).some(v => v.round_id === card.exec_id)))) {
          followAccepted(conv, card);
        }
      } else {
        showInput(conv, card);
      }
      renderConversation(conv.id);
    } catch (error) {
      if (sourceValid(ctx) && (error.status === 403 || error.status === 404)) {
        ui.card = null;
        renderConversation(conv.id);
      }
    }
  }

  async function followAccepted(conv, card) {
    if (!card.exec_id || isBusy(conv.id)) return;
    const ui = uiFor(conv.id);
    ui.card = null;
    if (!conv.titleLocked) {
      conv.title = truncate18(card.raw_text);
      conv.titleLocked = true;
    }
    if (!conv.messages.some(m => m.id === card.user_msg_id)) {
      conv.messages.push({id:card.user_msg_id, role:'user', text:card.raw_text});
    }
    const target = 'answer-' + card.exec_id;
    const run = startRun(conv, card.exec_id, target, 'send', null);
    conv.messages.push({id:target, role:'assistant', pending:true, text:'', citations:[],
      round_id:card.exec_id, query:card.revision.effective_text, correctionNotice:card.correction_notice, feedback:'', logWritten:true});
    setBanner('', conv);
    renderConversation(conv.id);
    renderList();
    try {
      await completeAssistantRound(conv,target,{round_id:card.exec_id,query:card.revision.effective_text},
        {run,subscribed:true,userMsgId:card.user_msg_id,draft:card.raw_text});
    } finally {
      finishRun(run);
    }
  }

  async function admitCard(conv, card, retry) {
    const ctx = source(conv), ui = uiFor(conv.id);
    if (ui.admitting) return;
    ui.admitting = true;
    renderConversation(conv.id);
    try {
      const body = {input_revision_id:card.revision.input_revision_id};
      if (retry) Object.assign(body,{manual_retry:true,action_id:uid('retry')});
      await inputApi(cardUrl(card,'accept'), body);
      const accepted = await inputApi(cardUrl(card));
      if (sourceValid(ctx)) {
        if (retry) conv.saveBlockedExecId = null;
        return followAccepted(conv,accepted);
      }
    } catch (error) {
      if (sourceValid(ctx)) {
        if (error.status === 403 || error.status === 404) ui.card = null;
        notifyConversation(conv,error.message);
      }
    } finally {
      ui.admitting = false;
      if (sourceValid(ctx)) renderConversation(conv.id);
    }
  }

  let mountedInputPanel = null;

  async function decideInputCard(conv, card, mode) {
    const ui = uiFor(conv.id), ctx = source(conv);
    if (ui.submitting || ui.card?.input_id !== card.input_id || ui.card.state !== 'waiting') return;
    const edit = ui.cardEdit;
    const payload = {action_id:uid('action'), mode, choices:edit.choices, text:mode === 'edit' ? edit.manual : null};
    ui.submitting = true;
    renderConversation(conv.id);
    try {
      const updated = await inputApi(cardUrl(card,'decision'), payload);
      if (!sourceValid(ctx)) return;
      showInput(conv, updated);
      if (updated.state === 'finalized') admitCard(conv, updated, false);
      else if (updated.state === 'accepted') followAccepted(conv, updated);
    } catch (error) {
      if (sourceValid(ctx)) {
        if (error.status === 403 || error.status === 404) ui.card = null;
        notifyConversation(conv, error.message);
      }
    } finally {
      ui.submitting = false;
      if (sourceValid(ctx)) renderConversation(conv.id);
    }
  }

  async function abandonFinalizedCard(conv, card) {
    const ui = uiFor(conv.id), ctx = source(conv);
    if (ui.submitting || ui.admitting || ui.card?.input_id !== card.input_id || ui.card.state !== 'finalized') return;
    if (!window.confirm('确认放弃本题，改问新题？')) return;
    ui.submitting = true;
    renderConversation(conv.id);
    try {
      const result = await inputApi(cardUrl(card,'abandon'), {action_id:uid('abandon')});
      if (!sourceValid(ctx)) return;
      if (result.state === 'accepted') followAccepted(conv,result);
      else {
        showInput(conv,result);
        if (state.activeId === conv.id) els.input.focus();
      }
    } catch (error) { if (sourceValid(ctx)) notifyConversation(conv,error.message); }
    finally {
      ui.submitting = false;
      if (sourceValid(ctx)) renderConversation(conv.id);
    }
  }

  function renderInputEcho(conv, card, span) {
    if (card.user_msg_id && conv.messages.some(m => m.role === 'user' && m.id === card.user_msg_id)) return;
    const raw = Array.from(card.raw_text);
    const original = span ? escapeHtml(raw.slice(0, span.start_cp).join('')) +
      '<mark class="qa-original-focus">' + escapeHtml(raw.slice(span.start_cp, span.end_cp).join('')) + '</mark>' +
      escapeHtml(raw.slice(span.end_cp).join('')) : escapeHtml(card.raw_text);
    els.messages.insertAdjacentHTML('beforeend', userMessageHtml(original));
  }

  function recordCardDisplay(conv, card) {
    if (card.displayed || document.hidden) return;
    const ui = uiFor(conv.id), ctx = source(conv);
    requestAnimationFrame(async () => {
      if (ui.displaying === card.input_id || ui.card?.input_id !== card.input_id || ui.card.state !== 'waiting' ||
          ui.card.displayed || ui.cardEdit.collapsed || state.activeId !== conv.id ||
          !els.correctionDock.offsetHeight || document.hidden) return;
      ui.displaying = card.input_id;
      try {
        const seen = await inputApi(cardUrl(card, 'display'), {action_id:'display-' + card.input_id});
        if (sourceValid(ctx) && ui.card?.input_id === card.input_id && ui.card.state === 'waiting') {
          ui.card.displayed = seen.displayed;
          if (seen.state !== 'waiting') showInput(conv, seen);
        }
      } catch (error) {
        if (sourceValid(ctx) && ui.card?.input_id === card.input_id && (error.status === 403 || error.status === 404)) {
          ui.card = null;
          renderConversation(conv.id);
        }
      } finally {
        if (ui.displaying === card.input_id) ui.displaying = null;
      }
    });
  }

  // The transcript is redrawn independently. Keep the live composer controls, selection and caret
  // mounted while the same frozen input and local editing step are still visible.
  function renderInputCard(conv) {
    const ui = uiFor(conv.id), card = ui.card, edit = ui.cardEdit;
    const dock = els.correctionDock;
    const waiting = card?.state === 'waiting';
    const inDock = waiting || card?.state === 'received' || card?.state === 'finalized' && !ui.admitting;
    const collapsed = waiting && edit.collapsed;
    const targets = waiting ? card.spans.filter(s => s.action === 'suggest') : [];
    const span = waiting && edit.pane !== 'preview' ? targets[edit.index] : null;
    if (card) renderInputEcho(conv, card, span);

    const composerHadFocus = document.activeElement === els.input || document.activeElement === els.send;
    const dockHadFocus = Boolean(document.activeElement && dock.contains(document.activeElement));
    dock.hidden = !inDock;
    els.composerBox.hidden = inDock && !collapsed;
    if (!inDock) {
      if (mountedInputPanel) {
        dock.replaceChildren();
        mountedInputPanel = null;
        if (dockHadFocus && !isBusy(conv.id) && !ui.admitting) els.input.focus({preventScroll:true});
      }
      if (card) {
        const label = {cancelled:'本题已取消',expired:'确认已过期',abandoned:'本题已放弃，问答未启动',accepted:'已受理',finalized:'正在提交问句…'}[card.state];
        const status = document.createElement('div');
        status.className = 'qa-input-status';
        status.setAttribute('role','status');
        if (!ui.admitting) status.dataset.inputId = card.input_id;
        status.textContent = label || card.state;
        if (card.revision && !ui.admitting) {
          const final = document.createElement('span');
          final.dataset.inputFinal = '';
          final.textContent = card.revision.effective_text;
          status.append(final);
        }
        els.messages.append(status);
      }
      return;
    }
    if (waiting && !collapsed) recordCardDisplay(conv, card);
    const busy = Boolean(ui.submitting || ui.admitting);
    if (mountedInputPanel?.id === card.input_id && mountedInputPanel.state === card.state &&
        mountedInputPanel.edit === edit && mountedInputPanel.busy === busy) return;
    const firstOpen = mountedInputPanel?.id !== card.input_id;
    mountedInputPanel = {id:card.input_id, state:card.state, edit, busy};
    const box = document.createElement('section');
    box.className = 'qa-input-card';
    box.dataset.inputId = card.input_id;
    function changeStep(changes) {
      ui.cardEdit = {...edit, ...changes};
      renderConversation(conv.id);
      if (state.activeId !== conv.id) return;
      if (ui.cardEdit.collapsed) els.input.focus({preventScroll:true});
      else {
        const target = dock.querySelector('[data-card-focus]');
        target?.focus({preventScroll:true});
      }
    }
    function button(parent, label, action, style = '') {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'qa-card-btn ' + style;
      b.textContent = label;
      b.disabled = busy;
      b.onclick = action;
      parent.append(b);
      return b;
    }
    if (collapsed) {
      box.classList.add('is-collapsed');
      box.setAttribute('aria-label','待确认的问句');
      const resume = button(box, '继续处理', () => changeStep({collapsed:false}), 'qa-card-resume');
      resume.innerHTML = '<span class="qa-card-label">' + iconSvg('qa') + '待确认用词</span><span>继续处理 ' + iconSvg('chevron') + '</span>';
      resume.setAttribute('aria-label','继续处理待确认问句');
      resume.setAttribute('aria-expanded','false');
      dock.replaceChildren(box);
      return;
    }

    const header = document.createElement('header'), actions = document.createElement('div');
    header.className = 'qa-card-head';
    actions.className = 'qa-card-tools';
    const label = document.createElement('span');
    label.className = 'qa-card-label';
    label.innerHTML = waiting ? '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M17 9.5a7 7 0 0 1-10.4 6.1L3 16.5l.9-3.4A7 7 0 1 1 17 9.5Z"/><path stroke-linecap="round" d="M8.4 7.4a1.8 1.8 0 1 1 3.2 1.3c-.6.6-1.6.9-1.6 2M10 12.8v.3"/></svg>问题' : iconSvg('qa') + '问句状态';
    header.append(label, actions);
    const content = document.createElement('div');
    content.className = 'qa-card-content';
    const title = document.createElement('h3');
    title.id = 'qa-input-card-title';
    title.tabIndex = -1;
    box.setAttribute('aria-labelledby', title.id);
    content.append(title);
    if (waiting && card.model_unavailable) {
      const note = document.createElement('p');
      note.className = 'qa-input-notice';
      note.textContent = '本次只做了词库检查';
      content.append(note);
    }
    const footer = document.createElement('footer');
    footer.className = 'qa-card-footer';
    box.append(header, content, footer);

    function primary(label, action) {
      const b = button(footer, label, action, 'primary');
      const key = document.createElement('kbd');
      key.setAttribute('aria-hidden','true');
      key.textContent = '↵';
      b.append(key);
      b.dataset.cardPrimary = '';
      return b;
    }
    if (waiting) {
      const reselect = edit.pane === 'reselect';
      const go = index => changeStep({index, furthest:Math.max(index,edit.furthest), pane:'choose', mode:'confirm'});
      if (span && targets.length > 1) {
        const pager = document.createElement('div');
        pager.className = 'qa-card-pager';
        const position = document.createElement('span');
        position.textContent = (edit.index + 1) + '/' + targets.length;
        position.setAttribute('aria-label','第 ' + (edit.index + 1) + ' 处，共 ' + targets.length + ' 处');
        pager.append(position);
        if (!reselect) {
          const back = button(pager, '‹', () => go(edit.index - 1));
          back.setAttribute('aria-label','上一处');
          back.disabled = busy || edit.index === 0;
          pager.prepend(back);
          const forward = button(pager, '›', () => go(edit.index + 1));
          forward.setAttribute('aria-label','查看下一处');
          forward.disabled = busy || edit.index >= edit.furthest;
        }
        actions.append(pager);
      }
      const collapse = button(actions,'收起', () => changeStep({collapsed:true}), 'qa-card-collapse');
      collapse.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="m4.5 4.5 7 7m0-7-7 7"/></svg>';
      collapse.setAttribute('aria-label','收起确认卡');
      collapse.setAttribute('aria-expanded','true');
      collapse.title = '收起确认卡（Esc）';

      const more = document.createElement('details');
      more.className = 'qa-card-more';
      const trigger = document.createElement('summary');
      trigger.setAttribute('aria-label','更多操作');
      trigger.title = '更多操作';
      trigger.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
      const menu = document.createElement('div');
      more.append(trigger, menu);
      actions.insertBefore(more,collapse);
      more.onfocusout = event => { if (!more.contains(event.relatedTarget)) more.open = false; };
      function sentence(interactive) {
        const fragment = document.createDocumentFragment();
        if (edit.mode === 'edit') {
          fragment.append(edit.manual ?? '');
          return fragment;
        }
        const raw = Array.from(card.raw_text);
        let pos = 0, index = 0;
        for (const part of card.spans) {
          fragment.append(raw.slice(pos,part.start_cp).join(''));
          const target = part.action === 'auto' ? part.candidates[0] : part.candidates.find(c => c.term_id === edit.choices[part.ordinal]);
          const value = target?.text ?? part.original;
          if (interactive && part.action === 'suggest') {
            const at = index++;
            const word = button(fragment,value,() => changeStep({index:at,pane:'reselect'}),'qa-preview-word');
            word.setAttribute('aria-label','重选第 ' + (at + 1) + ' 处「' + value + '」');
            word.classList.toggle('qa-card-change',value !== part.original);
          } else if (interactive && value !== part.original) {
            const change = document.createElement('strong');
            change.className = 'qa-card-change';
            change.textContent = value;
            fragment.append(change);
          } else fragment.append(value);
          pos = part.end_cp;
        }
        fragment.append(raw.slice(pos).join(''));
        return fragment;
      }
      const editSentence = () => changeStep({pane:'manual', manual:edit.manual ?? sentence(false).textContent});
      const preview = mode => changeStep({pane:'preview', mode});
      if (edit.pane === 'preview') button(menu,'自行修改整句', editSentence);
      button(menu,'取消本题', () => decideInputCard(conv,card,'cancel'));

      if (span) {
        title.textContent = '你说的「' + span.original + '」是指哪个词？';
        if (targets.filter(s => s.original === span.original).length > 1) {
          const raw = Array.from(card.raw_text), left = Math.max(0, span.start_cp - 9), right = Math.min(raw.length, span.end_cp + 9);
          const excerpt = document.createElement('p');
          excerpt.className = 'qa-card-context';
          excerpt.innerHTML = (left ? '…' : '') + escapeHtml(raw.slice(left,span.start_cp).join('')) +
            '<mark>' + escapeHtml(span.original) + '</mark>' + escapeHtml(raw.slice(span.end_cp,right).join('')) + (right < raw.length ? '…' : '');
          content.append(excerpt);
        }
        const group = document.createElement('div');
        group.className = 'qa-card-options';
        group.setAttribute('role','group');
        group.setAttribute('aria-labelledby',title.id);
        content.append(group);
        const options = span.candidates.map(c => ({id:c.term_id, text:c.label || c.text,
          changes:c.label ? [] : c.changes || []}));
        options.push({id:'keep', text:'保留原文', changes:[]});
        const confirmed = edit.choices[span.ordinal];
        const rows = options.map((option,index) => {
          const row = button(group, option.text, () => {
            edit.choices[span.ordinal] = option.id;
            if (!reselect && edit.index + 1 < targets.length) go(edit.index + 1);
            else preview('confirm');
          }, 'qa-card-option');
          const current = option.id === confirmed;
          if (current) row.setAttribute('aria-current','true');
          if (edit.pane !== 'manual' && (current || confirmed == null && index === 0)) row.dataset.cardFocus = '';
          row.setAttribute('aria-label',option.text);
          if (index < 9) {
            row.setAttribute('aria-keyshortcuts',String(index + 1));
            row.title = '按 ' + (index + 1) + ' 选择';
          }
          row.innerHTML = '<span class="qa-card-number" aria-hidden="true">' + (index + 1) + '</span><span>' +
            '</span><span class="qa-card-indicator" aria-hidden="true">' + iconSvg(current ? 'check' : 'chevron') + '</span>';
          const label = row.children[1], chars = Array.from(option.text);
          let cursor = 0;
          for (const [start, end] of option.changes) {
            label.append(chars.slice(cursor, start).join(''));
            const mark = document.createElement('strong');
            mark.className = 'qa-card-change';
            mark.textContent = chars.slice(start, end).join('');
            label.append(mark);
            cursor = end;
          }
          label.append(chars.slice(cursor).join(''));
          return row;
        });
        if (edit.pane === 'manual') {
          footer.classList.add('qa-card-reply');
          const fieldLabel = document.createElement('label');
          fieldLabel.className = 'qa-card-manual';
          const field = document.createElement('textarea');
          field.rows = 2;
          field.setAttribute('aria-label','编辑完整问句');
          field.dataset.cardFocus = '';
          field.value = edit.manual ?? card.raw_text;
          fieldLabel.append(field);
          footer.append(fieldLabel);
          button(footer,'返回选词', () => go(edit.index));
          const next = primary('预览手改问句', () => preview('edit'));
          next.disabled = busy || !field.value.trim();
          field.oninput = () => { edit.manual = field.value; next.disabled = !field.value.trim(); };
        } else if (reselect) {
          button(footer,'返回预览', () => preview('confirm'));
        } else {
          const custom = button(footer, '自行修改整句', editSentence, 'qa-card-custom');
          custom.innerHTML = '<span class="qa-card-pencil" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m15.5 4.5 4 4M4 20l4.5-1 12-12a2.8 2.8 0 0 0-4-4l-12 12z"/></svg></span><span>改写整句…</span>';
          custom.setAttribute('aria-label','自行修改整句');
        }
        group.onkeydown = event => {
          if (busy || event.isComposing || event.keyCode === 229 || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
          const index = rows.indexOf(event.target);
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const next = rows[(index + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length];
            next.focus({preventScroll:true});
            next.scrollIntoView({block:'nearest',inline:'nearest'});
          } else if (/^[1-9]$/.test(event.key) || event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) (event.key === 'Enter' ? rows[index] : rows[Number(event.key) - 1])?.click();
          }
        };
      } else {
        title.textContent = '确认完整问句';
        title.dataset.cardFocus = '';
        const text = document.createElement('p');
        text.dataset.inputPreview = '';
        text.append(sentence(true));
        content.append(text);
        if (edit.mode === 'edit') button(footer,'返回选词', () => go(edit.index));
        else {
          const hint = document.createElement('span');
          hint.className = 'qa-preview-hint';
          hint.textContent = '点句中带下划线的词可重选';
          footer.append(hint);
        }
        primary('确认整句并继续', () => decideInputCard(conv,card,edit.mode));
      }
      box.onkeydown = event => {
        if (busy || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) return;
        if (span && edit.pane === 'choose' && event.target.matches('.qa-card-option') &&
            (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
          const index = edit.index + (event.key === 'ArrowLeft' ? -1 : 1);
          event.preventDefault();
          if (index >= 0 && index <= edit.furthest) go(index);
        } else if (event.key === 'Escape') {
          event.preventDefault();
          if (more.open) { more.open = false; trigger.focus(); }
          else changeStep({collapsed:true});
        } else if (event.key === 'Enter' && !event.shiftKey && (event.target === title || event.target.matches('textarea'))) {
          event.preventDefault();
          if (!event.repeat) box.querySelector('[data-card-primary]')?.click();
        }
      };
    } else {
      title.textContent = card.state === 'finalized' ? '已定稿，待受理' : '问句已登记';
      if (card.revision) {
        const text = document.createElement('p');
        text.dataset.inputFinal = '';
        text.textContent = card.revision.effective_text;
        content.append(text);
      }
      if (card.correction_notice) {
        const note = document.createElement('p');
        note.className = 'qa-input-notice';
        note.textContent = card.correction_notice;
        content.append(note);
      }
      if (card.state === 'finalized') {
        button(footer,'放弃本题，改问新题', () => abandonFinalizedCard(conv,card));
        button(footer,'重试本题', () => admitCard(conv,card,true), 'primary');
      } else button(footer,'重试登记', () => send(card.raw_text), 'primary');
    }
    dock.replaceChildren(box);
    if (waiting && firstOpen && composerHadFocus) box.querySelector('[data-card-focus]')?.focus({preventScroll:true});
  }

  function renderMessages() {
    if (!els.messages) return;
    const conv = active();
    const isEmpty = !conv.messages.length && !uiFor(conv.id).card && !conv.saveBlockedExecId &&
      !(uiFor(conv.id).run && uiFor(conv.id).run.phase === "unknown");
    els.workspace.classList.toggle("is-empty", isEmpty);
    els.messages.hidden = isEmpty;
    if (els.welcome) els.welcome.hidden = !isEmpty;
    if (els.suggestions) els.suggestions.hidden = !isEmpty || Boolean(els.input && els.input.value);
    if (els.conversationHead) els.conversationHead.hidden = isEmpty;
    if (els.conversationTitle) els.conversationTitle.textContent = conv.title;
    if (els.input) els.input.placeholder = isEmpty ? "描述你想核对的问题…" : "继续追问这条规则…";
    const stick = els.messages.scrollHeight - els.messages.scrollTop - els.messages.clientHeight < 90;
    if (isEmpty) {
      els.messages.innerHTML = "";
      if (els.suggestions) els.suggestions.innerHTML = emptyHtml();
      if (heatChipCache.items === null) refreshHeatChips();
    } else {
      els.messages.innerHTML = conv.messages.map(messageHtml).join("");
    }
    const previous=uiFor(conv.id).previousCard;
    if (previous && isEmpty && els.suggestions) {
      const resume=document.createElement('button');
      resume.type='button';resume.className='kb-btn';resume.textContent='继续上次问题';
      resume.onclick=async()=>{
        const ctx=source(conv);
        try {
          const card=await inputApi(cardUrl(previous));
          if (!sourceValid(ctx) || state.activeId!==conv.id) return;
          const original=state.conversations.find(c=>c.id===previous.conversation_id);
          if (!original) return;
          rememberDraft();state.navigation+=1;selectConversation(original);
          await loadAnswerHistory(original);
          if (card.state==='accepted') await restoreInput(original);
          else showInput(original,card);
        } catch(error) {if (sourceValid(ctx)) notifyConversation(conv,error.message);}
      };
      els.suggestions.append(resume);
    }
    // 阻塞来自其他设备、本机没有那条未保存回复时，也要给出重试入口
    const blockedHere = conv.saveBlockedExecId && conv.messages.some(function (m) {
      return m.unsaved && m.round_id === conv.saveBlockedExecId;
    });
    if (conv.saveBlockedExecId && !blockedHere) {
      els.messages.insertAdjacentHTML("beforeend",
        '<div class="qa-row"><div class="qa-avatar">!</div><div class="qa-bubble system">' +
          '<div class="qa-body">上一条回答未保存，重试保存后可继续提问。</div>' +
          '<div class="qa-actions"><button class="kb-btn qa-retry-save" type="button" data-qa-retry-save="">重试保存</button></div>' +
        "</div></div>");
    }
    renderInputCard(conv);
    if (['waiting','finalized','received'].includes(uiFor(conv.id).card?.state)) {
      els.messages.querySelectorAll('[data-qa-regen]').forEach(b=>{b.disabled=true;b.title='请先处理当前问题';});
    }
    if (stick) els.messages.scrollTop = els.messages.scrollHeight;
    const ui = uiFor(conv.id);
    if (ui.run && ui.run.phase === "unknown") {
      els.messages.insertAdjacentHTML("beforeend", '<div class="qa-recovery">本轮结果暂未确认。' +
        '<button type="button" class="kb-btn" data-qa-recheck>重查状态</button></div>');
    }
    if (ui.failedDraft) {
      els.messages.insertAdjacentHTML("beforeend", '<div class="qa-recovery">此前未提交的原文已保留。' +
        '<button type="button" class="kb-btn" data-qa-restore-draft>恢复原文</button></div>');
    }
  }

  // 出处卡片渲染到右侧面板，不再插进气泡
  function renderCitePane() {
    const pane = els.citePane;
    const body = els.citePaneBody;
    const title = els.citePaneTitle;
    const workspace = els.workspace;
    if (!pane || !body) return;
    const conv = active();
    const openId = openCiteMsgId(conv);
    const msg = openId ? conv.messages.find(function (m) { return m.id === openId; }) : null;
    const cites = (msg && msg.citations) || [];
    if (!openId || !msg || (!cites.length && !msg.pending)) {
      pane.hidden = true;
      if (workspace) workspace.classList.remove("cite-open");
      body.innerHTML = "";
      if (title) title.textContent = "本轮出处";
      return;
    }
    pane.hidden = false;
    if (workspace) workspace.classList.add("cite-open");
    if (title) title.textContent = cites.length ? ("本轮出处 · " + cites.length) : "本轮出处";
    body.innerHTML = cites.length
      ? cites.map(citeButton).join("")
      : '<p class="qa-cite-pane-hint">生成中…</p>';
  }

  // 阶段文案只显示在待生成气泡内，顶栏槽位不再重复写出
  function renderStage() {
    if (!els.stage) return;
    els.stage.hidden = true;
    els.stage.textContent = "";
  }

  function renderLock() {
    // 保存阻塞只锁当前会话的输入；新建、切换其他会话不受影响
    const blocked = Boolean(active().saveBlockedExecId);
    const ui = uiFor(state.activeId);
    const busy = isBusy() || ui.mutating || ui.retrying;
    if (els.input) els.input.disabled = busy || blocked;
    if (els.send) els.send.disabled = busy || blocked || Boolean(ui.admitting);
    if (els.newBtn) els.newBtn.disabled = false;
    if (els.clearBtn) els.clearBtn.disabled = busy;
  }

  function autosizeInput() {
    const el = els.input;
    if (!el || els.composerBox?.hidden) return;
    const main = els.workspace && els.workspace.querySelector(".qa-main");
    const atBottom = main && main.scrollHeight - main.scrollTop - main.clientHeight < 2;
    el.style.height = "auto";
    const next = Math.max(el.scrollHeight, 44);
    el.style.height = next + "px";
    if (els.suggestions) els.suggestions.hidden = !els.messages.hidden || Boolean(el.value);
    // 超长输入由外层滚动承载；增长时保持底部，不打断用户向上查看。
    if (atBottom && !els.messages.hidden && main.scrollHeight > main.clientHeight) {
      main.scrollTop = main.scrollHeight;
    }
  }

  function render() {
    renderList();
    renderMessages();
    renderCitePane();
    renderStage();
    renderLock();
    renderHealth();
    setBanner(uiFor(state.activeId).banner, active());
    autosizeInput();
  }

  async function refreshHealth() {
    try {
      const res = await fetch(API + "/health");
      state.health = await res.json();
    } catch (e) {
      state.health = { qdrant_ready: false, config_ready: false, index_ready: false };
    }
    renderHealth();
    return state.health;
  }

  function lockGuard(actionName, convId) {
    const ui = uiFor(convId == null ? state.activeId : convId);
    if (!isBusy(convId) && !ui.mutating) return false;
    toast("生成中，不能" + actionName);
    return true;
  }

  async function createConversation() {
    rememberDraft();
    const navigation = ++state.navigation, epoch = state.sessionEpoch;
    state.listEpoch += 1;
    if (state.me) {
      try {
        const res = await sessionFetch(API + "/conversations", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "新对话" })
        });
        if (!res.ok) return false;
        const conv = sanitizeConv(await res.json());
        if (epoch !== state.sessionEpoch) return false;
        state.listEpoch += 1;
        state.conversations.unshift(conv);
        if (navigation === state.navigation) selectConversation(conv);
        else renderList();
        return true;
      } catch (e) {
        return false;
      }
    }
    const conv = emptyConv();
    state.conversations.unshift(conv);
    selectConversation(conv);
    persist(conv);
    return true;
  }

  function switchConversation(id) {
    const conv = state.conversations.find(function (c) { return c.id === id; });
    if (!conv) return false;
    rememberDraft();
    state.navigation += 1;
    selectConversation(conv);
    loadAnswerHistory(conv).then(()=>restoreInput(conv)).then(function () { if (state.activeId === id) render(); });
    return true;
  }

  async function deleteConversation(id) {
    if (lockGuard("删除对话", id)) return false;
    const conv = state.conversations.find(function (c) { return c.id === id; });
    if (!conv) return false;
    const ctx = await beginMutation(conv);
    if (!ctx) return false;
    if (state.me) {
      try {
        const res = await sessionFetch(API + "/conversations/" + encodeURIComponent(id), {
          method: "DELETE",
          credentials: "same-origin"
        });
        if (!res.ok) throw new Error("delete failed");
      } catch (e) {
        uiFor(id).mutating = false;
        if (sourceValid(ctx)) { notifyConversation(conv, "删除未生效，请重试"); renderConversation(id); }
        return false;
      }
    }
    if (!sourceValid(ctx)) return false;
    uiFor(id).mutating = false;
    conversationUi.delete(id);
    state.listEpoch += 1;
    const remain = state.conversations.filter(function (c) { return c.id !== id; });
    if (!remain.length) {
      if (state.me) {
        state.conversations = [];
        return createConversation();
      }
      const conv = emptyConv();
      state.conversations = [conv];
      selectConversation(conv);
      persist(conv);
      return true;
    }
    state.conversations = remain;
    if (state.activeId === id) {
      remain.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
      selectConversation(remain[0]);
    }
    render();
    return true;
  }

  async function clearCurrent() {
    if (lockGuard("清空当前")) return false;
    const conv = active();
    const ctx = await beginMutation(conv);
    if (!ctx) return false;
    if (state.me) {
      // 服务端记下清空边界后才清本地；失败时不假装已切断语境
      try {
        const res = await sessionFetch(API + "/conversations/" + encodeURIComponent(conv.id) + "/clear", {
          method: "POST",
          credentials: "same-origin"
        });
        if (!sourceValid(ctx)) return false;
        if (!res.ok) {
          uiFor(conv.id).mutating = false;
          notifyConversation(conv, "清空未生效，请重试");
          renderConversation(conv.id);
          return false;
        }
      } catch (e) {
        if (sourceValid(ctx)) {
          uiFor(conv.id).mutating = false;
          notifyConversation(conv, "清空未生效，请重试");
          renderConversation(conv.id);
        }
        return false;
      }
    }
    if (!sourceValid(ctx)) return false;
    conv.historyRequest = (conv.historyRequest || 0) + 1;
    conv.messages = [];
    conv.lastChunks = [];
    conv.citationsOpen = {};
    conv.title = "新对话";
    conv.titleLocked = false;
    conv.updatedAt = Date.now();
    const ui = uiFor(conv.id);
    ui.mutating = false;
    ui.draft = "";
    ui.failedDraft = "";
    ui.card = null;
    ui.pendingRequest = null;
    ui.banner = "";
    conv.saveBlockedExecId = null;
    if (state.activeId === conv.id && els.input) els.input.value = "";
    heatChipCache.items = null;
    persist(conv);
    renderConversation(conv.id);
    return true;
  }

  async function beginMutation(conv) {
    const ui = uiFor(conv.id);
    if (isBusy(conv.id) || ui.mutating) return null;
    ui.mutating = true;
    touch(conv); // 废弃未发旧快照及旧历史；等待已发写入后再发送 clear/delete。
    const ctx = source(conv);
    renderConversation(conv.id);
    await ui.writeTail;
    if (!sourceValid(ctx)) return null;
    if (ui.writeUnknown) {
      ui.mutating = false;
      notifyConversation(conv, "上次保存结果暂未确认，本次操作未执行，请稍后重新打开会话重试");
      renderConversation(conv.id);
      return null;
    }
    return ctx;
  }

  async function readSSE(res, onEvent) {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buf += dec.decode(chunk.value, { stream: true });
      const parts = buf.split("\n\n");
      buf = parts.pop();
      parts.forEach(function (block) {
        let event = "message";
        const dataLines = [];
        block.split("\n").forEach(function (line) {
          if (line.indexOf("event:") === 0) event = line.slice(6).trim();
          else if (line.indexOf("data:") === 0) dataLines.push(line.slice(5).trim());
        });
        if (!dataLines.length) return;
        try {
          onEvent(event, JSON.parse(dataLines.join("\n")));
        } catch (e) { /* 忽略半包 */ }
      });
    }
  }

  function adjacentUserQuery(conv, msgId) {
    const idx = conv.messages.findIndex(function (m) { return m.id === msgId; });
    if (idx < 0) return "";
    for (let i = idx - 1; i >= 0; i -= 1) {
      if (conv.messages[i].role === "user") return conv.messages[i].text || "";
    }
    return "";
  }

  async function completeAssistantRound(conv, targetId, body, opt) {
    opt = opt || {};
    const mode = opt.mode || "send";
    const freezeSnap = Boolean(opt.freezeSnap);
    const run = opt.run;
    let logWritten = true;
    // 本次执行的结果摘要，供刷新判断是否采用新版本
    const outcome = { adopted: null, saveBlocked: false, rejected: false, errorType: "" };
    run.outcome = outcome;

    function meta(patch) {
      const base = {
        round_id: body.round_id,
        logWritten: logWritten
      };
      if (!freezeSnap) {
        base.query = body.query;
        base.historySnapshot = body.history;
        base.lastChunksSnapshot = body.last_chunks;
      }
      return Object.assign(base, patch || {});
    }

    function patchTarget(patch) {
      if (!isCurrentRun(run)) return;
      const m = conv.messages.find(function (x) { return x.id === targetId; });
      if (m) {
        if (patch.text) m.processAutoFolded = true;
        Object.assign(m, meta(patch));
      }
    }

    try {
      let res = opt.subscribed ? await sessionFetch(API + "/rounds/" + encodeURIComponent(body.round_id) + "/stream",
        {credentials:"same-origin"}) : await sessionFetch(API + "/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify(body)
      });
      if (!isCurrentRun(run)) return outcome;
      if (mode==='regen') {
        if (!res.ok) {
          const error=await res.json().catch(()=>({}));
          outcome.rejected=true;
          notifyConversation(conv,error.message || '重新生成未受理');
          return outcome;
        }
        if ((res.headers.get('content-type') || '').includes('application/json')) {
          const admitted=await res.json();
          body.round_id=run.execId=admitted.exec_id;
          opt.subscribed=true;
          res=await sessionFetch(API+'/rounds/'+encodeURIComponent(admitted.exec_id)+'/stream',{credentials:'same-origin'});
        } else if (res.headers.get('X-KB-Execution')) {
          body.round_id=run.execId=res.headers.get('X-KB-Execution');
        }
      }
      if (opt.subscribed && (!res.ok || !(res.headers.get('content-type') || '').includes('text/event-stream'))) {
        await settleFromServer(conv,targetId,body.round_id,patchTarget,outcome,run);
        return outcome;
      }
      if (!res.ok || !res.body) {
        logWritten = false;
        patchTarget({
          pending: false,
          role: "system",
          kind: "ask_fail",
          text: "提问失败（" + res.status + "）。",
          citations: [],
          refused: false
        });
        return outcome;
      }
      let acc = "";
      let lastCgen = [];
      let terminalSeen = false;
      await readSSE(res, function (event, data) {
        if (!isCurrentRun(run) || terminalSeen) return;
        // 只认本次执行的事件；迟到的其他执行结果不写进这条消息
        if (data && data.exec_id && data.exec_id !== body.round_id) return;
        if (data && data.conversation_id && data.conversation_id !== conv.id) return;
        if (event === "done" || event === "error") {
          terminalSeen = true;
          if ('correction_notice' in data) patchTarget({correctionNotice:data.correction_notice});
          if (data.adopted != null) outcome.adopted = Boolean(data.adopted);
          outcome.errorType = event === "error" ? (data.type || "") : "";
          if (data.save_blocked) {
            outcome.saveBlocked = true;
            conv.saveBlockedExecId = data.exec_id || body.round_id;
          }
          if (data.logical_round_id) {
            patchTarget({
              logical_round_id: data.logical_round_id,
              assistant_msg_id: data.assistant_msg_id || null,
              unsaved: Boolean(data.save_blocked)
            });
          }
        }
        if (data && data.process && data.process.exec_id === body.round_id) {
          patchTarget({ process: data.process });
        }
        if (event === "process") {
          renderConversation(conv.id);
        } else if (event === "stage") {
          patchTarget({ stage: data.stage || "" });
          renderConversation(conv.id);
        } else if (event === "token") {
          acc += data.text || "";
          patchTarget({ text: acc, stage: "generate", draft: true });
          renderConversation(conv.id);
        } else if (event === "check") {
          // 检查通过：草稿转正式；不通过或修正：用服务端给出的正文替换草稿
          if (data.check_status === "pass" && !data.replaced) {
            patchTarget({ draft: false });
          } else {
            patchTarget({
              draft: false,
              corrected: data.check_status === "pass",
              text: data.text || ""
            });
          }
          renderConversation(conv.id);
        } else if (event === "log" && data.written === false) {
          logWritten = false;
          setBanner("本轮日志未写入", conv);
          patchTarget({});
        } else if (event === "rerank") {
          lastCgen = data.c_gen || [];
        } else if (event === "citations") {
          lastCgen = data.items || lastCgen;
        } else if (event === "refuse") {
          patchTarget({
            pending: false,
            role: "system",
            refused: true,
            stage: "",
            text: data.text || "文档未写。",
            citations: data.c_gen || []
          });
          if (mode === "send") conv.lastChunks = [];
          renderConversation(conv.id);
        } else if (event === "done") {
          if (data.log_written === false) {
            logWritten = false;
            setBanner("本轮日志未写入", conv);
          }
          if (data.status === "interrupted") {
            if (mode === "regen") {
              patchTarget({
                pending: false,
                role: "system",
                kind: "interrupted",
                stage: "",
                text: "提问失败",
                citations: [],
                refused: false
              });
            } else {
              conv.messages = conv.messages.filter(function (m) { return m.id !== targetId; });
            }
            return;
          }
          if (data.status === "empty") {
            // STEP-Q19：检查未通过时 done 带失败说明，替换掉草稿
            const patch = { pending: false, stage: "", draft: false };
            if (data.text) Object.assign(patch, { role: "system", refused: true, text: data.text });
            patchTarget(patch);
            return;
          }
          if (data.status === "success" || data.status === "refuse") {
            const cgen = data.c_gen || lastCgen;
            patchTarget({
              pending: false,
              role: "assistant",
              stage: "",
              draft: false,
              text: data.text || acc,
              citations: cgen,
              historyRefs: data.history_refs || [],
              refused: Boolean(data.refused) || data.status === "refuse"
            });
            if (mode === "send") {
              setCiteOpen(conv, targetId, false);
              conv.lastChunks = cgen;
            } else if (mode === "regen" && opt.isLast && data.status === "success") {
              conv.lastChunks = cgen;
            }
          }
        } else if (event === "accepted") {
          // 服务端已保存 User，本段草稿的请求号不再复用
          const ui = uiFor(conv.id);
          if (mode === "send" && ui.pendingRequest && ui.pendingRequest.id === body.client_request_id) ui.pendingRequest = null;
          patchTarget({ logical_round_id: data.logical_round_id || null });
        } else if (event === "error" && mode === "send" &&
          (data.type === "user_save_fail" || data.type === "conversation_busy" || data.type === "save_blocked" || data.type === "duplicate_request")) {
          // 提问未落库 / 会话忙碌 / 保存阻塞：撤掉本地这一对消息，原文放回输入框，不排队
          outcome.rejected = true;
          if (data.type === "save_blocked") conv.saveBlockedExecId = data.blocked_exec_id || conv.saveBlockedExecId;
          conv.messages = conv.messages.filter(function (m) {
            return m.id !== targetId && m.id !== opt.userMsgId;
          });
          if (data.type !== "duplicate_request") restoreDraft(conv, opt.draft);
          notifyConversation(conv, data.message || "提问未保存，请重试");
          renderConversation(conv.id);
          const existingId = data.running_exec_id || (data.existing && data.existing.exec_id);
          if (existingId) observeExecution(conv, existingId);
        } else if (event === "error" && mode === "regen" &&
          (data.type === "conversation_busy" || data.type === "save_blocked" || data.type === "duplicate_request")) {
          // 刷新未被受理：由 regen 恢复原版本
          outcome.rejected = true;
          if (data.type === "save_blocked") conv.saveBlockedExecId = data.blocked_exec_id || conv.saveBlockedExecId;
          if (data.message) notifyConversation(conv, data.message);
          if (run.finalize && !run.finalized) { run.finalized = true; run.finalize(); }
          const existingId = data.running_exec_id || (data.existing && data.existing.exec_id);
          if (existingId) observeExecution(conv, existingId);
        } else if (event === "error") {
          const cites = data.c_gen || [];
          if (data.log_written === false) {
            logWritten = false;
            setBanner("本轮日志未写入", conv);
          }
          let text = data.message || "提问失败";
          let kind = data.type || "ask_fail";
          if (data.type === "rewrite_fail") {
            text = data.message || "改写失败，本轮未检索、未生成。可重试。";
          } else if (data.type === "gen_fail" || data.type === "rerank_fail" || data.type === "retrieve_fail") {
            text = data.message || "生成失败。半段正文已丢弃，不展示完整回答。";
          }
          patchTarget({
            pending: false,
            role: "system",
            kind: kind,
            stage: "",
            draft: false,
            text: text,
            citations: cites,
            refused: false
          });
          if (cites.length) setCiteOpen(conv, targetId, true);
          if (mode === "send" && cites.length) conv.lastChunks = cites;
          renderConversation(conv.id);
        }
      });
      // STEP-Q10（AT-16）：EOF 未收到终态不等于成功或中断，以服务端状态为准
      if (!terminalSeen) {
        if (isCurrentRun(run)) await settleFromServer(conv, targetId, body.round_id, patchTarget, outcome, run);
      }
    } catch (e) {
      // 连接中途断开：服务端仍在处理，查询原执行状态，不重发
      if (!isCurrentRun(run)) return outcome;
      const settled = await settleFromServer(conv, targetId, body.round_id, patchTarget, outcome, run);
      if (!settled) {
        logWritten = false;
        patchTarget({
          pending: false,
          role: "system",
          kind: "ask_fail",
          stage: "",
          draft: false,
          text: "提问失败，请检查 kb-api。",
          citations: [],
          refused: false
        });
      }
    }
    return outcome;
  }

  // STEP-Q10：轮询本人执行的状态接口直到终态；只读，不会触发新的生成
  const STATUS_POLL_MS = 1500;
  const STATUS_POLL_MAX = 240;

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function settleFromServer(conv, targetId, execId, patchTarget, outcome, run) {
    if (!execId) return false;
    if (!isCurrentRun(run)) return false;
    run.phase = "polling";
    run.patchTarget = patchTarget;
    run.outcome = outcome;
    patchTarget({ stage: "reconnect" });
    renderConversation(conv.id);
    renderList();
    for (let i = 0; i < STATUS_POLL_MAX; i += 1) {
      let res = null;
      let data = null;
      try {
        res = await sessionFetch(API + "/rounds/" + encodeURIComponent(execId) + "/status", { credentials: "same-origin" });
        data = await res.json().catch(function () { return null; });
      } catch (err) {
        data = null;
      }
      if (!isCurrentRun(run)) return false;
      if (data && ((data.exec_id && data.exec_id !== execId) || (data.conversation_id && data.conversation_id !== conv.id))) data = null;
      if (data && data.ok && data.process && (!data.process.exec_id || data.process.exec_id === execId)) {
        patchTarget({ process: data.process }); renderConversation(conv.id);
      }
      if (data && data.ok && data.terminal) {
        run.terminal = true;
        applyServerStatus(conv, targetId, data, patchTarget, outcome);
        renderConversation(conv.id);
        return true;
      }
      if (res && res.status === 404) break;
      await sleep(STATUS_POLL_MS);
    }
    if (!isCurrentRun(run)) return false;
    run.phase = "unknown";
    patchTarget({
      pending: run.opType === "refresh",
      role: "system",
      kind: "status_timeout",
      stage: "",
      draft: false,
      text: "暂时无法确认本轮结果，请重查状态。",
      citations: [],
      refused: false
    });
    renderConversation(conv.id);
    renderList();
    return true;
  }

  async function observeExecution(conv, execId) {
    const run = startRun(conv, execId, null, "observe", null);
    const outcome = {};
    await settleFromServer(conv, null, execId, function () {}, outcome, run);
    if (!isCurrentRun(run)) return;
    finishRun(run);
    if (!isBusy(conv.id)) { await loadAnswerHistory(conv); renderConversation(conv.id); }
  }

  async function recheckStatus(convId) {
    const ui = uiFor(convId), run = ui.run;
    if (!run || run.phase !== "unknown") return;
    await settleFromServer(run.conv, run.targetId, run.execId, run.patchTarget, run.outcome, run);
    if (!isCurrentRun(run)) return;
    finishRun(run);
    if (!isBusy(convId)) { await loadAnswerHistory(run.conv); renderConversation(convId); }
  }

  function applyServerStatus(conv, targetId, data, patchTarget, outcome) {
    const st = data.statuses || {};
    if (data.adopted != null) outcome.adopted = Boolean(data.adopted);
    outcome.errorType = st.exec_state === "completed" ? "" : (data.error_type || "");
    if (data.save_blocked) {
      outcome.saveBlocked = true;
      conv.saveBlockedExecId = data.exec_id;
    }
    const failed = st.exec_state !== "completed" || data.completeness === "error_notice";
    const text = data.text || (data.error_type === "exec_timeout" ? "处理超时，本轮未完成。" :
      st.exec_state === "interrupted" ? "服务中断，本轮未完成。可重试。" : "提问失败");
    patchTarget({
      pending: false,
      role: failed ? "system" : "assistant",
      kind: failed ? (data.error_type || "ask_fail") : undefined,
      stage: "",
      draft: false,
      text: text,
      citations: data.c_gen || [],
      refused: !failed && (data.status === "refuse" || data.status === "empty"),
      logical_round_id: data.logical_round_id || null,
      assistant_msg_id: data.assistant_msg_id || null,
      process: data.process || null,
      unsaved: Boolean(data.save_blocked),
      correctionNotice: data.correction_notice || null
    });
    const run = uiFor(conv.id).run;
    if (run && run.opType !== "observe" && !failed && (run.opType === "send" || run.isLast)) {
      conv.lastChunks = data.c_gen || [];
    }
  }

  // 保存阻塞期间该会话不接受新发送与刷新；其他会话照常
  function saveBlockGuard(conv) {
    if (!conv || !conv.saveBlockedExecId) return false;
    toast("上一条回答未保存，请先重试保存");
    return true;
  }

  async function send(presetQuery) {
    const conv = active();
    const text = String(presetQuery == null ? (els.input && els.input.value || "") : presetQuery);
    const epoch = state.sessionEpoch;
    if (!state.me) {
      await refreshMe();
      if (!state.me || epoch !== state.sessionEpoch || state.conversations.indexOf(conv) < 0) return;
    }
    if (!text.trim() || isBusy(conv.id) || uiFor(conv.id).mutating || uiFor(conv.id).retrying) return;
    if (saveBlockGuard(conv)) return;
    const ui=uiFor(conv.id),ctx=source(conv);
    if(ui.sending || ui.submitting) return;
    let replaceWaiting;
    if (ui.card && ui.card.state==='finalized') {toast('请先重试或放弃已定稿的问题');return;}
    if (ui.card && ui.card.state==='waiting') {
      if (!window.confirm('结束待确认问题并发送新问题？')) return;
      replaceWaiting=ui.card.input_id;
    }
    if (ui.card && ui.card.state==='received' && ui.card.raw_text===text) {
      ui.pendingRequest={id:ui.card.client_request_id,text};
    }
    if(!ui.pendingRequest || ui.pendingRequest.text!==text) ui.pendingRequest={id:uid('q'),text};
    ui.sending=true;
    try {
      const card=await inputApi('/inputs',{conversation_id:conv.id,client_request_id:ui.pendingRequest.id,query:text,replace_waiting:replaceWaiting});
      if(!sourceValid(ctx)) return;
      ui.pendingRequest=null;ui.draft='';
      if(state.activeId===conv.id && els.input && (presetQuery!=null || els.input.value===text)) {
        els.input.value='';autosizeInput();
      }
      showInput(conv,card);
      if (card.state==='finalized') admitCard(conv,card,false);
      else if (card.state==='accepted') followAccepted(conv,card);
    } catch(error) {if(sourceValid(ctx)) {if(error.card) showInput(conv,error.card); notifyConversation(conv,error.message);}}
    finally {ui.sending=false;}
  }

  async function regen(id) {
    const conv = active(), epoch = state.sessionEpoch;
    if (!state.me) {
      await refreshMe();
      if (!state.me || epoch !== state.sessionEpoch || state.conversations.indexOf(conv) < 0) return;
    }
    if (isBusy(conv.id) || uiFor(conv.id).mutating || uiFor(conv.id).retrying) {
      toast("生成中…");
      return;
    }
    if (saveBlockGuard(conv)) return;
    if (uiFor(conv.id).card && ['waiting','finalized','received'].includes(uiFor(conv.id).card.state)) {toast("请先处理当前问题");return;}
    const m = conv.messages.find(function (x) { return x.id === id; });
    if (!m || m.pending || m.role === "user") return;
    const hasSnap = Boolean(m.query) && Array.isArray(m.historySnapshot) && Array.isArray(m.lastChunksSnapshot);
    const query = hasSnap ? m.query : (m.query || adjacentUserQuery(conv, id));
    const historySnapshot = hasSnap ? m.historySnapshot : [];
    const lastChunksSnapshot = hasSnap ? m.lastChunksSnapshot : [];
    const isLast = Boolean(conv.messages.length && conv.messages[conv.messages.length - 1].id === id);
    const roundId = uid("r");
    // 带逻辑回合的消息走服务端版本：新版本采用后才替换；本地旧消息没有逻辑回合时沿用原位替换
    const versioned = Boolean(m.logical_round_id);
    let prev = null;
    if (versioned) {
      ensureVersions(m);
      syncVersion(m);
      prev = m.versions[m.viewIndex];
    }
    const requestId = uid("rf");
    const run = startRun(conv, roundId, id, "refresh", requestId);
    run.isLast = isLast;
    run.finalize = function () {
      const now = conv.messages.find(function (x) { return x.id === id; });
      const outcome = run.outcome;
      if (!now) return;
      now.pending = false;
      now.stage = "";
      if (!versioned) {
        now.round_id = run.execId;
      } else if (outcome && !outcome.rejected && (outcome.adopted || outcome.saveBlocked)) {
        now.round_id = run.execId;
        now.versions.push(pickVersion(now));
        now.viewIndex = now.versions.length - 1;
      } else {
        applyVersion(now, prev);
        if (!(outcome && outcome.rejected)) notifyConversation(conv, "刷新失败，已保留原回答");
      }
    };
    setBanner("", conv);
    m.pending = true;
    m.process = null;
    delete m.processOpen;
    m.processAutoFolded = false;
    m.correctionNotice=null;
    m.stage = "rewrite";
    m.text = "";
    m.citations = [];
    m.feedback = "";
    m.refused = false;
    persist(conv);
    renderConversation(conv.id);
    renderList();

    const body = {
      conversation_id: conv.id,
      round_id: roundId,
      op_type: "refresh",
      input_protocol: 1,
      client_request_id: requestId,
      query: query,
      history: historySnapshot,
      last_chunks: lastChunksSnapshot,
      user_id: null,
      owner_id: null,
      tenant_id: null,
      role: null
    };
    if (versioned) body.logical_round_id = m.logical_round_id;
    try {
      await completeAssistantRound(conv, id, body, {
        mode: "regen",
        run: run,
        freezeSnap: true,
        isLast: isLast
      });
    } finally {
      finishRun(run);
    }
  }

  // ---------- 回答版本（STEP-Q08）：本地展示缓存，默认版本以服务端为准 ----------

  const VERSION_KEYS = ["round_id", "text", "citations", "refused", "role", "kind", "feedback", "logWritten", "unsaved", "saveLost", "process", "processOpen", "processAutoFolded", "assistant_msg_id", "historyRefs", "corrected", "correctionNotice"];

  function pickVersion(m) {
    const v = {};
    VERSION_KEYS.forEach(function (k) { v[k] = m[k]; });
    return v;
  }

  function applyVersion(m, v) {
    if (!m || !v) return;
    VERSION_KEYS.forEach(function (k) { m[k] = v[k]; });
  }

  function ensureVersions(m) {
    if (!Array.isArray(m.versions) || !m.versions.length) {
      m.versions = [pickVersion(m)];
      m.viewIndex = 0;
    }
    if (typeof m.viewIndex !== "number" || m.viewIndex < 0 || m.viewIndex >= m.versions.length) {
      m.viewIndex = m.versions.length - 1;
    }
  }

  // 把当前显示内容（含刚改的赞踩）写回正在查看的版本
  function syncVersion(m) {
    if (!m || !Array.isArray(m.versions) || !m.versions.length) return;
    m.versions[m.viewIndex] = pickVersion(m);
  }

  // 切换查看不改变服务端默认版本
  function stepVersion(id, delta) {
    const run = uiFor(state.activeId).run;
    if (run && run.targetId === id) return;
    const m = active().messages.find(function (x) { return x.id === id; });
    if (!m || m.pending || !Array.isArray(m.versions) || m.versions.length < 2) return;
    syncVersion(m);
    const next = Math.min(Math.max(m.viewIndex + delta, 0), m.versions.length - 1);
    if (next === m.viewIndex) return;
    m.viewIndex = next;
    applyVersion(m, m.versions[next]);
    persist(active());
    render();
  }

  // ---------- 保存阻塞（STEP-Q09） ----------

  function markExecSaved(conv, execId, lost) {
    conv.messages.forEach(function (m) {
      const touch = function (v) {
        if (v && v.round_id === execId) {
          v.unsaved = false;
          if (lost) v.saveLost = true;
        }
      };
      touch(m);
      (m.versions || []).forEach(touch);
    });
  }

  async function retrySave() {
    const conv = active();
    const execId = conv && conv.saveBlockedExecId;
    const ui = uiFor(conv.id);
    if (!execId || isBusy(conv.id) || ui.mutating || ui.retrying) return;
    ui.retrying = true;
    const ctx = source(conv);
    renderConversation(conv.id);
    try {
      const res = await sessionFetch(API + "/conversations/" + encodeURIComponent(conv.id) + "/retry-save", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exec_id: execId })
      });
      const data = await res.json().catch(function () { return {}; });
      if (!sourceValid(ctx) || conv.saveBlockedExecId !== execId) return;
      if (data.ok) {
        markExecSaved(conv, execId, false);
        conv.saveBlockedExecId = null;
        notifyConversation(conv, "已保存");
      } else if (data.code === "save_source_lost") {
        markExecSaved(conv, execId, true);
        conv.saveBlockedExecId = null;
        notifyConversation(conv, data.message || "保存失败，内容无法恢复");
      } else {
        notifyConversation(conv, data.message || "仍未保存，请稍后再试");
      }
    } catch (e) {
      if (sourceValid(ctx)) notifyConversation(conv, "仍未保存，请稍后再试");
    } finally {
      ui.retrying = false;
      if (sourceValid(ctx)) { persist(conv); renderConversation(conv.id); }
    }
  }

  async function setFeedback(id, key) {
    const conv = active();
    const m = conv.messages.find(function (x) { return x.id === id; });
    if (!hasAnswerBody(m) || m.unsaved) return;
    const label = key === "up" ? "赞" : "踩";
    const before = m.feedback;
    const ctx = source(conv), execId = m.round_id;
    // 后续发送/刷新不使旧版本反馈失效；清空、隐藏、换账号或消息替换仍使它失效。
    const feedbackValid = function () {
      return sourcePresent(ctx) && conv.messages.indexOf(m) >= 0 &&
        (m.round_id === execId || (m.versions || []).some(function (v) { return v.round_id === execId; }));
    };
    m.feedback = m.feedback === label ? "" : label;
    // 赞踩记在正在查看的版本上，新版本不继承旧版反馈
    syncVersion(m);
    persist(conv);
    render();
    if (!m.round_id || !m.logWritten) {
      toast(UNWRITTEN_HINT);
      return;
    }
    const db = m.feedback === "赞" ? "up" : (m.feedback === "踩" ? "down" : null);
    try {
      const res = await sessionFetch(API + "/rounds/" + encodeURIComponent(execId) + "/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback: db })
      });
      if (!feedbackValid()) return;
      if (res.status === 409) {
        const data = await res.json().catch(function () { return {}; });
        if (data.code === "feedback_not_allowed") {
          if (!feedbackValid()) return;
          const version = (m.versions || []).find(function (v) { return v.round_id === execId; });
          if (version) version.feedback = before;
          // 刷新首个事件前 round_id 仍是旧执行，但 pending 正文不能写回旧版本。
          if (!m.pending && m.round_id === execId) { m.feedback = before; syncVersion(m); }
          persist(conv);
          renderConversation(conv.id);
          notifyConversation(conv, data.message || "该回复不支持赞踩");
          return;
        }
      }
      if (!res.ok) notifyConversation(conv, UNWRITTEN_HINT);
    } catch (e) {
      if (feedbackValid()) notifyConversation(conv, UNWRITTEN_HINT);
    }
  }

  function openCitation(path, anchor, heading) {
    if (!path) return;
    if (window.GraphApp && window.GraphApp.setView) {
      window.GraphApp.setView("kb", { preserveSelection: true });
    }
    if (window.KB && window.KB.openDocument) {
      window.KB.openDocument(path, {
        hash: anchor ? "#" + String(anchor).replace(/^#/, "") : "",
        headingText: heading || ""
      });
    }
  }

  // STEP-Q18：点引用先按 path + chunk_id + hash 复核当前可读性；来源已变更或不可读时不打开，避免新正文冒充旧出处
  async function checkCitation(path, anchor, heading, chunkId, hash) {
    if (!path) return;
    if (!chunkId) {
      openCitation(path, anchor, heading);
      return;
    }
    const qs = "path=" + encodeURIComponent(path) + "&chunk_id=" + encodeURIComponent(chunkId) +
      "&content_hash=" + encodeURIComponent(hash || "");
    let res = null;
    let data = {};
    try {
      res = await sessionFetch(API + "/chunk?" + qs, { credentials: "same-origin" });
      data = await res.json().catch(function () { return {}; });
    } catch (err) {
      toast("来源暂时无法读取");
      return;
    }
    if (!res.ok) {
      // 正在跑的旧接口没有 /chunk，404 只有 detail、没有业务 code。这时按改前方式打开文档。
      // 新接口带 source_not_found / source_changed / source_unavailable 时仍只提示、不打开。
      if (!data.code) {
        openCitation(path, anchor, heading);
        return;
      }
      toast(data.message || "来源已不存在或不可读");
      return;
    }
    openCitation(path, anchor, heading);
  }

  function copyText(text) {
    const ok = function () { toast("已复制回答"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok).catch(function () {
        window.prompt("复制以下文本", text);
      });
    } else {
      window.prompt("复制以下文本", text);
    }
  }

  function closeOverlay() {
    state.overlay = null;
    if (els.overlay) {
      els.overlay.hidden = true;
      els.overlay.innerHTML = "";
    }
  }

  function openOverlay(html) {
    if (!els.overlay) return;
    els.overlay.hidden = false;
    els.overlay.innerHTML = '<div class="qa-overlay-card">' + html + "</div>";
  }

  async function openConfig() {
    const res = await sessionFetch(API + "/config");
    const cfg = await res.json();
    const ro = cfg.readonly || {};
    const wr = cfg.writable || {};
    const keyStatus = ro["Key 状态"] || {};
    const roRows = [
      ["embedding 型号", ro["embedding 型号"]],
      ["embedding 维度", ro["embedding 维度"]],
      ["重排型号", ro["重排型号"]],
      ["改写/回答型号", ro["改写/回答型号"]],
      ["thinking=关闭", ro["thinking=关闭"]],
      ["Key 状态", "DashScope " + (keyStatus.DashScope || "") + " / DeepSeek " + (keyStatus.DeepSeek || "")],
      ["collection 名称", (ro["collection 名称"] || []).join(" / ")],
      ["切块口径", ro["切块口径"]]
    ].map(function (r) {
      return '<div class="cfg-row"><span>' + escapeHtml(r[0]) + "</span><b>" + escapeHtml(String(r[1] || "")) + "</b></div>";
    }).join("");
    openOverlay(
      '<div class="cfg-head"><h2>问答配置</h2><button class="kb-btn" type="button" data-close-overlay>关闭</button></div>' +
      '<div class="cfg-grid">' +
        '<div class="cfg-card"><h3>只读</h3>' + roRows + "</div>" +
        '<div class="cfg-card"><h3>可改（只对后续轮生效）</h3>' +
          '<label>召回 K</label><input id="cfgK" type="number" min="1" value="' + escapeHtml(wr.recall_k) + '">' +
          '<label>重排 n</label><input id="cfgN" type="number" min="1" value="' + escapeHtml(wr.rerank_n) + '">' +
          '<label>历史轮数</label><input id="cfgH" type="number" min="0" value="' + escapeHtml(wr.history_turns) + '">' +
          '<label>temperature</label><input id="cfgT" type="number" step="0.1" value="' + escapeHtml(wr.temperature) + '">' +
        "</div>" +
        '<div class="cfg-card wide"><label>系统 Prompt</label><textarea id="cfgSys">' + escapeHtml(wr.system_prompt || "") + "</textarea>" +
          '<label>改写 Prompt</label><textarea id="cfgRw">' + escapeHtml(wr.rewrite_prompt || "") + "</textarea>" +
          '<div class="cfg-actions"><button class="kb-btn" type="button" data-save-cfg>保存</button></div>' +
        "</div>" +
      "</div>"
    );
  }

  async function saveConfig() {
    const body = {
      recall_k: Number(document.getElementById("cfgK").value),
      rerank_n: Number(document.getElementById("cfgN").value),
      history_turns: Number(document.getElementById("cfgH").value),
      temperature: Number(document.getElementById("cfgT").value),
      system_prompt: document.getElementById("cfgSys").value,
      rewrite_prompt: document.getElementById("cfgRw").value
    };
    await sessionFetch(API + "/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    toast("已保存，下一轮生效");
    closeOverlay();
  }

  async function openReindex() {
    openOverlay('<div class="cfg-head"><h2>重建索引</h2><button class="kb-btn" type="button" data-close-overlay>关闭</button></div><p>正在重建…</p>');
    const res = await sessionFetch(API + "/reindex", { method: "POST" });
    const data = await res.json();
    await refreshHealth();
    if (!data.ok) {
      openOverlay(
        '<div class="cfg-head"><h2>重建索引</h2><button class="kb-btn" type="button" data-close-overlay>关闭</button></div>' +
        "<p>" + escapeHtml(data.message || "重建失败") + "</p>"
      );
      return;
    }
    const rows = (data.changed || []).concat(data.failed || []);
    const table = rows.length
      ? "<table class=\"reindex-table\"><thead><tr><th>path</th><th>chunk_id</th><th>action</th><th>旧 hash</th><th>新 hash</th><th>失败</th></tr></thead><tbody>" +
        rows.map(function (r) {
          return "<tr><td>" + escapeHtml(r.path) + "</td><td>" + escapeHtml(r.chunk_id) + "</td><td>" +
            escapeHtml(r.action) + "</td><td>" + escapeHtml(r.old_hash || "") + "</td><td>" +
            escapeHtml(r.new_hash || "") + "</td><td>" + escapeHtml(r.reason || "") + "</td></tr>";
        }).join("") + "</tbody></table>"
      : "<p>无变更。</p>";
    openOverlay(
      '<div class="cfg-head"><h2>重建索引</h2><button class="kb-btn" type="button" data-close-overlay>关闭</button></div>' +
      "<p>扫描 " + escapeHtml(String(data.scanned || 0)) + " 块，库内 " + escapeHtml(String(data.chunk_count || 0)) + " 点。</p>" + table
    );
  }

  function feedbackUiFromRow(row) {
    if (row.feedback === "up") return "赞";
    if (row.feedback === "down") return "踩";
    return "未评价";
  }

  function roundProjection(row) {
    const lanes = row.lanes || [];
    const cgen = row.c_gen || [];
    return {
      original_query: row.original_query || "",
      rewrite_query: row.rewrite_query || "",
      named_feature_ids: row.named_feature_ids || [],
      lanes: lanes,
      c_gen: cgen.map(function (b) {
        return {
          path: b.path,
          chunk_id: b.chunk_id,
          anchor: b.anchor,
          feature_id: b.feature_id,
          collection: b.collection,
          excerpt: b.excerpt || ""
        };
      }),
      answer: row.answer || "",
      status: row.status,
      feedback: feedbackUiFromRow(row)
    };
  }

  async function openRounds(detailId) {
    if (detailId) {
      const res = await sessionFetch(API + "/rounds/" + encodeURIComponent(detailId));
      if (!res.ok) {
        toast("未找到该轮");
        return;
      }
      const row = await res.json();
      const proj = roundProjection(row);
      const cites = (proj.c_gen || []).map(citeButton).join("");
      openOverlay(
        '<div class="cfg-head"><h2>问答明细</h2><div><button class="kb-btn" type="button" data-open-rounds>返回列表</button> ' +
        '<button class="kb-btn" type="button" data-close-overlay>关闭</button></div></div>' +
        "<p>status = " + escapeHtml(proj.status) + "</p>" +
        "<p><b>原句</b></p><div class=\"qa-detail-pre\">" + escapeHtml(proj.original_query) + "</div>" +
        "<p><b>改写句</b></p><div class=\"qa-detail-pre\">" + escapeHtml(proj.rewrite_query) + "</div>" +
        "<p><b>named_feature_ids</b> " + escapeHtml(JSON.stringify(proj.named_feature_ids)) + "</p>" +
        "<p><b>分路</b> " + escapeHtml(JSON.stringify(proj.lanes)) + "</p>" +
        "<p><b>进生成块摘录</b></p>" + (cites || "<p>无</p>") +
        "<p><b>回答或错误态</b></p><div class=\"qa-detail-pre\">" + escapeHtml(proj.answer || proj.status) + "</div>" +
        "<p><b>反馈</b> " + escapeHtml(proj.feedback) + "</p>"
      );
      return;
    }
    const res = await sessionFetch(API + "/rounds?limit=200");
    const data = await res.json();
    const items = data.items || [];
    const rows = items.map(function (r) {
      return "<tr><td>" + escapeHtml(r.created_at || "") + "</td><td>" + escapeHtml(r.status || "") +
        "</td><td>" + escapeHtml(r.original_query || "") + "</td><td>" + escapeHtml(feedbackUiFromRow(r)) +
        "</td><td>" +
        '<button class="kb-btn" type="button" data-round="' + escapeHtml(r.round_id) + '">打开</button></td></tr>';
    }).join("");
    openOverlay(
      '<div class="cfg-head"><h2>问答明细</h2><button class="kb-btn" type="button" data-close-overlay>关闭</button></div>' +
      (rows
        ? "<table class=\"qa-table\"><thead><tr><th>时间</th><th>结果</th><th>原句</th><th>反馈</th><th></th></tr></thead><tbody>" + rows + "</tbody></table>"
        : "<p>暂无已写入的轮次。</p>")
    );
  }

  async function openHeatmap() {
    const res = await sessionFetch(API + "/heatmap");
    const data = await res.json();
    const items = data.items || [];
    const rows = items.map(function (r) {
      return "<tr><td>" + escapeHtml(r.feature_id) + "</td><td>" + escapeHtml(String(r.count)) + "</td></tr>";
    }).join("");
    const un = Number(data.unclassified || 0);
    openOverlay(
      '<div class="cfg-head"><h2>功能热度</h2><button class="kb-btn" type="button" data-close-overlay>关闭</button></div>' +
      "<table class=\"qa-table\"><thead><tr><th>feature_id</th><th>count</th></tr></thead><tbody>" + rows +
      (un > 0 ? "<tr><td>未归类</td><td>" + escapeHtml(String(un)) + "</td></tr>" : "") +
      "</tbody></table>"
    );
  }

  async function logoutAccount() {
    try {
      const res = await fetch(API + "/auth/logout", { method: "POST", credentials: "same-origin" });
      const data = await res.json().catch(function () { return {}; });
      if (!res.ok || data.ok !== true) {
        toast(data.message || "退出未确认，请稍后重试");
        return;
      }
    } catch (e) {
      toast("退出未确认，请检查连接后重试");
      return;
    }
    state.me = null;
    invalidateSession();
    goLogin();
  }

  function openPasswordForm() {
    openOverlay(
      '<div class="cfg-head"><h2>修改密码</h2><button class="kb-btn" type="button" data-close-overlay>关闭</button></div>' +
      '<label>原密码 <input id="qaOldPass" type="password"></label>' +
      '<label>新密码 <input id="qaNewPass" type="password"></label>' +
      '<p id="qaPassErr" class="qa-login-err" hidden></p>' +
      '<button class="kb-btn" type="button" data-save-password>保存</button>'
    );
  }

  async function savePassword() {
    const oldEl = document.getElementById("qaOldPass");
    const newEl = document.getElementById("qaNewPass");
    const err = document.getElementById("qaPassErr");
    try {
      const res = await sessionFetch(API + "/auth/password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          old_password: oldEl ? oldEl.value : "",
          new_password: newEl ? newEl.value : ""
        })
      });
      const data = await res.json().catch(function () { return {}; });
      if (!res.ok) {
        if (err) { err.hidden = false; err.textContent = data.message || "改密失败"; }
        return;
      }
      closeOverlay();
      state.me = null;
      goLogin();
    } catch (e) {
      if (err) { err.hidden = false; err.textContent = "改密失败"; }
    }
  }

  document.addEventListener("click", function (ev) {
    if (els.account && els.accountBtn && ev.target.closest("#qaAccountBtn")) {
      setAccountOpen(!els.account.classList.contains("open"));
      return;
    }
    if (els.account && els.account.classList.contains("open")) {
      if (!els.account.contains(ev.target)) {
        setAccountOpen(false);
      } else if (els.accountMenu && els.accountMenu.contains(ev.target)) {
        setAccountOpen(false);
      }
    }
    if (ev.target.closest("[data-qa-logout]")) { logoutAccount(); return; }
    if (ev.target.closest("[data-qa-password]")) { openPasswordForm(); return; }
    if (ev.target.closest("[data-save-password]")) { savePassword(); return; }
    const newBtn = ev.target.closest("[data-qa-new]");
    if (newBtn) { createConversation(); return; }
    const clearBtn = ev.target.closest("[data-qa-clear]");
    if (clearBtn) { clearCurrent(); return; }
    const del = ev.target.closest("[data-del]");
    if (del) { ev.stopPropagation(); deleteConversation(del.getAttribute("data-del")); return; }
    if (ev.target.closest("[data-conv-more]")) { loadMoreConvs(); return; }
    const item = ev.target.closest("[data-conv]");
    if (item && els.list && els.list.contains(item)) { switchConversation(item.getAttribute("data-conv")); return; }
    if (ev.target.closest("[data-qa-config]")) { openConfig(); return; }
    if (ev.target.closest("[data-qa-reindex]")) { openReindex(); return; }
    if (ev.target.closest("[data-qa-rounds]")) { openRounds(); return; }
    if (ev.target.closest("[data-qa-heatmap]")) { openHeatmap(); return; }
    if (ev.target.closest("[data-close-overlay]")) { closeOverlay(); return; }
    if (ev.target.closest("[data-open-rounds]")) { openRounds(); return; }
    const save = ev.target.closest("[data-save-cfg]");
    if (save) { saveConfig(); return; }
    const roundBtn = ev.target.closest("[data-round]");
    if (roundBtn) { openRounds(roundBtn.getAttribute("data-round")); return; }
    if (ev.target.closest("[data-close-cite]")) {
      const conv = active();
      setCiteOpen(conv, openCiteMsgId(conv), false);
      persist(conv);
      render();
      return;
    }
    const processToggle = ev.target.closest("[data-toggle-process]");
    if (processToggle) {
      const m = active().messages.find(function (item) { return item.id === processToggle.getAttribute("data-toggle-process"); });
      if (m) {
        const scrollTop = els.messages.scrollTop;
        m.processOpen = !processIsOpen(m);
        renderMessages();
        els.messages.scrollTop = scrollTop;
        const button = Array.from(els.messages.querySelectorAll("[data-toggle-process]")).find(function (item) {
          return item.getAttribute("data-toggle-process") === m.id;
        });
        if (button) button.focus({ preventScroll: true });
      }
      return;
    }
    const toggle = ev.target.closest("[data-toggle-cite]");
    if (toggle) {
      const id = toggle.getAttribute("data-toggle-cite");
      const conv = active();
      setCiteOpen(conv, id, !Boolean(conv.citationsOpen && conv.citationsOpen[id]));
      persist(conv);
      render();
      return;
    }
    const copy = ev.target.closest("[data-copy]");
    if (copy) {
      const id = copy.getAttribute("data-copy");
      const msg = active().messages.find(function (x) { return x.id === id; });
      if (msg) copyText(msg.text || "");
      return;
    }
    const fb = ev.target.closest("[data-qa-fb]");
    if (fb) {
      setFeedback(fb.getAttribute("data-msg"), fb.getAttribute("data-qa-fb"));
      return;
    }
    const verBtn = ev.target.closest("[data-ver-step]");
    if (verBtn) {
      stepVersion(verBtn.getAttribute("data-msg"), Number(verBtn.getAttribute("data-ver-step")) || 0);
      return;
    }
    if (ev.target.closest("[data-qa-retry-save]")) { retrySave(); return; }
    if (ev.target.closest("[data-qa-recheck]")) { recheckStatus(state.activeId); return; }
    if (ev.target.closest("[data-qa-restore-draft]")) {
      const ui = uiFor(state.activeId), before = els.input.value;
      ui.draft = ui.failedDraft; ui.failedDraft = before;
      els.input.value = ui.draft;
      autosizeInput(); renderConversation(state.activeId);
      return;
    }
    const regenBtn = ev.target.closest("[data-qa-regen]");
    if (regenBtn) {
      regen(regenBtn.getAttribute("data-qa-regen"));
      return;
    }
    const chip = ev.target.closest("[data-qa-chip]");
    if (chip) {
      send(chip.getAttribute("data-qa-chip") || "");
      return;
    }
    const hist = ev.target.closest("[data-hist-msg]");
    if (hist) {
      checkHistoryRef(hist.getAttribute("data-hist-conv"), hist.getAttribute("data-hist-msg"),hist.getAttribute("data-hist-source"),hist.getAttribute("data-hist-revision"));
      return;
    }
    const cite = ev.target.closest("[data-cite-path]");
    if (cite) {
      checkCitation(
        cite.getAttribute("data-cite-path"),
        cite.getAttribute("data-cite-anchor"),
        cite.getAttribute("data-cite-heading"),
        cite.getAttribute("data-cite-chunk"),
        cite.getAttribute("data-cite-hash")
      );
    }
  });

  if (els.overlay) {
    els.overlay.addEventListener("click", function (ev) {
      if (ev.target === els.overlay) closeOverlay();
    });
  }
  if (els.send) els.send.addEventListener("click", function () { send(); });
  if (els.input) {
    els.input.addEventListener("input", function () { rememberDraft(); autosizeInput(); });
    els.input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing && ev.keyCode !== 229) {
        ev.preventDefault();
        send();
      }
    });
    autosizeInput();
  }
  window.addEventListener("resize", autosizeInput);
  document.addEventListener('visibilitychange', () => {
    const conv = active(), card = conv && uiFor(conv.id).card;
    if (!document.hidden && card?.state === 'waiting') recordCardDisplay(conv, card);
  });

  refreshHealth();
  refreshMe();

  window.HayyoQA = {
    onEnter: function () { refreshHealth(); refreshMe(); },
    closeOverlay: closeOverlay,
    getActiveId: function () { return state.activeId; },
    getConversations: function () { return state.conversations.slice(); },
    isBusy: isBusy,
    truncate18: truncate18
  };
})();
