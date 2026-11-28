const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the shipped handlers with controlled DOM/network. Layout is a browser check.
function harness(response = {}, loadMarkdown = false) {
  const elements = new Map(), requests = [], confirmations = [];
  let selected = [], consent = false, drawerHtml = '';
  const el = id => {
    if (!elements.has(id)) elements.set(id, {
      innerHTML:'', textContent:'', value:'', hidden:false, disabled:false, isConnected:false, attrs:{},
      children:[], prepend(node){this.children.unshift(node);},
      setAttribute(k,v){this.attrs[k]=v;}, focus(){this.focused=true;},
      elements:{role_id:{value:''}}, events:{},
      addEventListener(name, fn){this.events[name]=fn;},
      querySelectorAll(){return selected.map(value=>({value}));},
      querySelector(){return el('submit');}, close(){},
      classList:{add(){},remove(){},toggle(){}}
    });
    return elements.get(id);
  };
  const win = {addEventListener(){}, confirm(text){confirmations.push(text);return consent;}};
  const context = {FormData:class {constructor(form){this.form=form;}get(name){const field=this.form.elements[name];return field ? field.type==='checkbox' ? field.checked ? 'on' : null : field.value : null;}},crypto:{randomUUID:()=> 'test-op'},window:win, document:{getElementById:el,createElement:tag=>({tagName:tag.toUpperCase()}),addEventListener(){}}, console, URLSearchParams,setTimeout:fn=>queueMicrotask(fn)};
  if (loadMarkdown) vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../feature-interaction/kb-md.js'),'utf8'),context);
  const src = fs.readFileSync(path.join(__dirname,'../admin.js'),'utf8');
  assert(src.includes('  boot();\n})();'));
  vm.runInNewContext(src.replace('  boot();\n})();', `
    window.testApi = {renderOverview,sourceDetailHtml,paintSources,diagCardHtml,bindConfig,configPoolBody,configPromptEditorHtml,bindConfigPromptEditor,configTestHtml:typeof configTestHtml==='undefined'?undefined:configTestHtml,configTestIsCurrent:typeof configTestIsCurrent==='undefined'?undefined:configTestIsCurrent,runConfigTest:typeof runConfigTest==='undefined'?undefined:runConfigTest,configDraftBody,configReviewChanges,configReviewHtml,promptDiffRows,showTestComparison,showTestRun, testRunHtml:typeof testRunHtml==='undefined'?undefined:testRunHtml, testCompareHtml:typeof testCompareHtml==='undefined'?undefined:testCompareHtml,configColumns, openAccountEditor, openRoleEditor, paneRoles, detailFromRow, bindContextButtons, convRoundHtml, renderStats, openUsageExecutions:typeof openUsageExecutions==='undefined'?undefined:openUsageExecutions, openConvExecution: typeof openConvExecution==='undefined'?undefined:openConvExecution, paintConvDetail,
      renderConvDetail,visibleAreas,overviewParts,pageOverview,roundFiltersHtml,bindRoundFilters,setConfigTab,pageDebug,paintIssue,
      isDebugWorkspace:typeof isDebugWorkspace==='undefined'?undefined:isDebugWorkspace,
      configVersionsHtml:typeof configVersionsHtml==='undefined'?undefined:configVersionsHtml,
      configVersionChanges:typeof configVersionChanges==='undefined'?undefined:configVersionChanges,
      bindConfigVersions:typeof bindConfigVersions==='undefined'?undefined:bindConfigVersions,
      configTestSummary:typeof configTestSummary==='undefined'?undefined:configTestSummary,
      configCaseResultHtml:typeof configCaseResultHtml==='undefined'?undefined:configCaseResultHtml,
      setState(values) { Object.assign(state,values); }, getState() {return state;},
      setup(overrides) {
        state.me = {is_super:true};
        state.accessTab = 'roles';
        api = overrides.api; openDrawer = overrides.openDrawer;
        paneAccounts = async function() {}; pageAccess = async function() {}; setMsg = overrides.setMsg || function() {};
      }};
  })();`), context);
  win.testApi.setup({
    api:async (url, opts)=>{requests.push({url,...opts});return response;},
    openDrawer:(_title, html)=>{drawerHtml=html;return {classList:{add(){}},addEventListener(){},querySelector:s=>el(/^#(?:cfg|kbDrawer)/.test(s)?s.slice(1):s),close(){el('dialog').hidden=true;}};}
  });
  return {...win.testApi, el, requests, confirmations,
    consent(value){consent=value;}, picked(values){selected=values;}, html(){return drawerHtml;}};
}

const roles = [{id:'reader',name:'阅读者'}, {id:'operator',name:'运营者'}];

test('unique draft is first and published versions use numeric descending order',()=>{
  const h=harness();
  const cfg={draft:{temperature:0.3},draft_rev:24,editable:{},versions:[
    {id:'old',number:2,status:'historical',reason:'V2的说明'},
    {id:'current',number:11,status:'current',reason:'V11的说明'},
    {id:'middle',number:10,status:'historical',reason:'V10的说明'}]};
  const html=h.configVersionsHtml(cfg);
  assert.equal((html.match(/data-version-draft/g)||[]).length,1);
  assert(html.indexOf('data-version-draft')<html.indexOf('data-version="current"'));
  assert(html.indexOf('data-version="current"')<html.indexOf('data-version="middle"'));
  assert(html.indexOf('data-version="middle"')<html.indexOf('data-version="old"'));
  assert.match(html,/修订 24/);assert.match(html,/V11/);assert.match(html,/当前生效/);
  assert.doesNotMatch(h.configVersionsHtml({...cfg,draft:null}),/data-version-draft/);
});

test('published version compares exact snapshots and classifies parameters Prompt and phrases',()=>{
  const h=harness();
  const before={temperature:0.2,prompts:{router:'旧路由'},pools:{ack:[{id:'a',text:'旧话术'}]}};
  const after={temperature:0.3,prompts:{router:'新<script>路由'},pools:{ack:[{id:'b',text:'新话术'}]}};
  const changes=h.configVersionChanges({before,after}).changes;
  assert.deepEqual(Array.from(new Set(changes.map(x=>x.category))).sort(),['Prompt','参数','话术'].sort());
  const html=h.configReviewHtml(changes,{oldLabel:'V5',newLabel:'V6',badgeText:'已发布'});
  assert.match(html,/V5/);assert.match(html,/V6/);assert.doesNotMatch(html,/草稿|待发布|当前生效/);
  assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
  const onlyId=h.configVersionChanges({before:{pools:{ack:[{id:'a',text:'原文',enabled:true}]}},after:{pools:{ack:[{id:'b',text:'原文',enabled:true}]}}});
  assert.equal(onlyId.changes.length,0,'internal phrase ids are not a content change');
});

test('historical missing Prompt text is explicit and never filled with current defaults',()=>{
  const h=harness();
  const result=h.configVersionChanges({before:{prompts:{}},after:{prompts:{router:'新版'}}});
  assert(result.incompletePrompts);
  assert.equal(result.changes[0].old,'未留存，无法还原');
  assert(result.changes[0].unknown);
  assert(h.configVersionChanges({before:{prompts:{}},after:{prompts:{}}}).incompletePrompts);
  assert(!h.configVersionChanges({before:{temperature:0.2},after:{temperature:0.3}}).incompletePrompts,'config-only permission must not invent Prompt visibility');
  const missing=h.configVersionChanges({before:{},after:{recall_budget:null,pools:{ack:[]}}}).changes;
  assert(missing.every(row=>row.unknown && row.old==='未留存，无法还原'),'missing historical fields are unknown rather than empty pools or current defaults');
});

test('late version detail cannot repaint after switching pages and viewing makes no mutation',async()=>{
  const h=harness();let resolve;
  h.setup({api:(url,opts)=>{assert.match(url,/\/config\/versions\//);assert.equal(opts,undefined);return new Promise(r=>{resolve=r;});}});
  const {btn}=versionEntry('v2'),panel=h.el('cfgVersionDetail');
  const form=h.el('cfgForm');form.isConnected=true;
  form.querySelectorAll=selector=>selector==='[data-version]'?[btn]:[];
  h.setState({area:'config',configDirty:false});
  h.bindConfigVersions(form,{versions:[]});
  const pending=btn.onclick();
  h.setState({area:'qa'});panel.innerHTML='其他页面';
  resolve({version:{number:2,previous_number:1},before:{temperature:0.2},after:{temperature:0.3}});
  await pending;
  assert.equal(panel.innerHTML,'其他页面');
  assert.equal(h.getState().configDirty,false);
});

function versionEntry(id) {
  const attrs={'aria-pressed':'false'};
  const btn={dataset:id ? {version:id} : {},focus(){this.focused=true;},getAttribute:k=>attrs[k],setAttribute(k,v){attrs[k]=v;}};
  return {btn};
}

test('version browser has one stable detail pane and collapsed field differences',()=>{
  const h=harness(),html=h.configColumns(draftView());
  assert.match(html,/版本管理/);assert.match(html,/kb-version-browser/);
  assert.equal((html.match(/id="cfgVersionDetail"/g)||[]).length,1);
  assert.doesNotMatch(html,/data-version-body|aria-expanded|id="cfgReview"/);
  const diff=h.configReviewHtml(h.configReviewChanges(draftView()),{collapsed:true});
  assert.doesNotMatch(diff,/ open>/);assert.match(diff,/Prompt · 草稿/);
});

test('selection updates the shared pane, remains selected on repeated click and rejects late results',async()=>{
  const h=harness(),draft=versionEntry(),history=versionEntry('v2'),form=h.el('cfgForm'),panel=h.el('cfgVersionDetail');let resolve;
  h.setup({api:url=>url.includes('release-check') ? Promise.resolve({rev:3,ready:true}) : new Promise(r=>{resolve=r;})});
  form.isConnected=true;form.querySelectorAll=s=>s==='[data-version]'?[history.btn]:s==='[data-version-draft]'?[draft.btn]:[];
  h.setState({area:'config'});h.bindConfigVersions(form,draftView());
  await draft.btn.onclick();assert.equal(draft.btn.getAttribute('aria-pressed'),'true');assert.match(panel.innerHTML,/Prompt · 草稿/);
  const pending=history.btn.onclick();assert.equal(draft.btn.getAttribute('aria-pressed'),'false');assert.equal(history.btn.getAttribute('aria-pressed'),'true');
  await draft.btn.onclick();const text=panel.innerHTML;
  resolve({version:{id:'v2',number:2,previous_number:1},before:{},after:{}});await pending;
  assert.equal(panel.innerHTML,text,'late history cannot replace the newly selected draft');
  await draft.btn.onclick();assert.equal(draft.btn.getAttribute('aria-pressed'),'true','repeat click does not hide details');
});

test('history pane has restore but no test or publish and verifies response identity',async()=>{
  const h=harness(),history=versionEntry('old'),form=h.el('cfgForm'),panel=h.el('cfgVersionDetail');
  form.isConnected=true;form.querySelectorAll=s=>s==='[data-version]'?[history.btn]:[];h.setState({area:'config'});
  h.setup({api:async()=>({version:{id:'old',number:1,status:'historical',reason:'该版说明'},before:{temperature:0.2},after:{temperature:0.3}})});
  h.bindConfigVersions(form,draftView());await history.btn.onclick();
  assert.match(panel.innerHTML,/恢复为草稿/);assert.match(panel.innerHTML,/该版说明/);assert.doesNotMatch(panel.innerHTML,/data-draft-test|data-draft-publish/);
});

test('incompatible saved draft gives preparation action before publish and cannot start page tests',()=>{
  const h=harness(),cfg=draftView();cfg.compatibility={ok:false,slots:['task_prep','rewriter'],message:'缺少当前完整协议模板'};
  const html=h.configColumns(cfg);assert.match(html,/id="cfgPrepare"/);assert.match(html,/保留正文/);assert.match(html,/补齐协议/);
  const form=h.el('cfgForm');form.dataset={rev:'3'};form.querySelector=()=>null;form.querySelectorAll=()=>[];
  h.setState({configView:cfg,configDirty:false,area:'config'});h.bindConfig();
  assert.equal(h.el('cfgTestStart').disabled,true);assert.equal(h.el('cfgManualStart').disabled,true);
  h.el('cfgPublish').onclick();assert.equal(h.requests.length,0);assert.equal(h.getState().publishOperation,undefined);
});

test('preparing uses the exact revision and refuses unsaved edits',async()=>{
  const h=harness({draft_rev:4}),cfg=draftView(),form=h.el('cfgForm');
  cfg.compatibility={ok:false,slots:['task_prep']};form.dataset={rev:'3'};form.querySelector=()=>null;form.querySelectorAll=()=>[];
  h.setState({configView:cfg,configDirty:true,area:'config'});h.bindConfig();await h.el('cfgPrepare').onclick();assert.equal(h.requests.length,0);
  h.setState({configDirty:false});await h.el('cfgPrepare').onclick();
  assert.equal(h.requests[0].url,'/config/prepare-candidate');assert.deepEqual(JSON.parse(h.requests[0].body),{rev:3});
});

test('publish review checks original coverage first and gives missing roles without creating publish operation',async()=>{
  const h=harness({ready:false,rev:3,message:'关键用例未覆盖受影响职责：recall、repair'}),cfg=draftView(),form=h.el('cfgForm');
  form.dataset={rev:'3'};form.isConnected=true;form.querySelector=()=>null;form.querySelectorAll=()=>[];
  h.setState({configView:cfg,configDirty:false,area:'config'});h.bindConfig();await h.el('cfgPublish').onclick();
  assert.equal(h.requests[0].url,'/config/release-check?rev=3');assert.equal(h.requests.length,1);
  assert.match(h.el('cfgTestChecks').textContent,/recall、repair/);assert.equal(h.getState().publishOperation,undefined);
});

test('current batch failures are explicit even if prior evidence for the same revision still qualifies',()=>{
  const h=harness();
  assert.match(h.configTestSummary(6,6,{ready:true}),/本次通过 6\/6.*发布校验通过/);
  const partial=h.configTestSummary(5,6,{ready:true});assert.match(partial,/本次未通过项仍需检查/);assert.doesNotMatch(partial,/可以审阅发布/);
  assert.match(h.configTestSummary(6,6,{ready:false,message:'缺少repair覆盖'}),/暂不能发布.*repair/);
});

test('saving only Check preserves default recall budget and excludes unchanged prompts and parameters',()=>{
  const h=harness();
  const fields=[{name:'recall_k',type:'number',value:'64'},
    {name:'history_recovery',checked:true},{name:'recall_budget_mode',value:'default'}];
  const slots=[{dataset:{slot:'router'},value:'原路由'}, {dataset:{slot:'check'},value:'新检查 pass'}];
  const form={dataset:{rev:'4'},querySelector:s=>s==='[name=recall_budget_mode]'?fields[2]:null,querySelectorAll(selector){
    if(selector==='[name]')return fields;
    if(selector==='[data-slot]')return slots;
    return [];
  }};
  const view={editable:{config:true,prompt:true},writable:{recall_k:64},history_recovery:true,
    recall_budget:null,test_budget:{},prompts:[{id:'router',text:'原路由'},{id:'check',text:'旧检查 pass'}]};
  assert.deepEqual(JSON.parse(JSON.stringify(h.configDraftBody(form,view))),{rev:4,prompts:{check:'新检查 pass'}});
  view.recall_budget={calls:'',steps:'',parallel:'',tokens:''};
  assert.equal(h.configDraftBody(form,view).recall_budget,null,'explicit default selection must recover a malformed custom draft');
  slots[1].readOnly=true;
  assert(!('prompts' in h.configDraftBody(form,view)),'read-only roles must not be submitted');
});

test('review names only changed Prompt and uses published text on the left with readable safe text',()=>{
  const h=harness();
  const published={recall_k:64,pools:{},history_recovery:true,recall_budget:null,test_budget:{}};
  const cfg={draft:{recall_k:64},published,pools:{},history_recovery:true,recall_budget:null,test_budget:{},
    published_prompts:[{id:'router',text:'相同路由'},{id:'check',text:'旧版\n规则'}],
    prompts:[{id:'router',title:'Router',connected:true,text:'相同路由'},
      {id:'check',title:'Evidence check',connected:true,text:'新版\n<script>规则</script>'}]};
  const changes=h.configReviewChanges(cfg);
  assert.equal(changes.length,1);assert.equal(changes[0].id,'check');
  assert.equal(changes[0].old,'旧版\n规则');assert.equal(changes[0].next,'新版\n<script>规则</script>');
  const html=h.configReviewHtml(changes);
  assert.match(html,/Evidence check/);assert.doesNotMatch(html,/Router|\\n/);
  assert.match(html,/data-diff-side="old"/);assert.match(html,/data-diff-side="new"/);
  assert.doesNotMatch(html,/<script>/);assert.match(html,/&lt;script&gt;/);
  cfg.published_prompts=[];
  assert.throws(()=>h.configReviewChanges(cfg),/无法读取当前生效/,'missing old version must never fall back to the new draft');
});

test('aligned Prompt diff retains original text through inserted and deleted lines',()=>{
  const h=harness();
  const rows=h.promptDiffRows('共同开头\n删除行\n保留行\n旧结尾','共同开头\n保留行\n新增行\n新结尾');
  assert.equal(rows.filter(r=>r.old!==undefined).map(r=>r.old).join('\n'),'共同开头\n删除行\n保留行\n旧结尾');
  assert.equal(rows.filter(r=>r.next!==undefined).map(r=>r.next).join('\n'),'共同开头\n保留行\n新增行\n新结尾');
  assert(rows.some(r=>r.old==='删除行'&&r.next===undefined));
  assert(rows.some(r=>r.old==='保留行'&&r.next==='保留行'&&!r.changed));
});

test('task facts render in the current detail and history body remains separately permissioned',()=>{
  const h=harness();
  const row={round_id:'e1', view:{legacy:false,statuses:[],context_message_ids:['old-"message'],groups:[
    {title:'路由与任务',items:[{label:'最终任务结果',text:'未完成 T1\n已完成 T2'}]}]}};
  h.setState({me:{permissions:['问答明细']}});
  let html=h.detailFromRow(row,false);
  assert.match(html,/未完成 T1<br>已完成 T2/);
  assert.match(html,/历史正文需对话审计权限/);
  assert.doesNotMatch(html,/data-ctx-msg/);
  h.setState({me:{permissions:['问答明细','对话审计']}});
  html=h.detailFromRow(row,false);
  assert.match(html,/data-ctx-msg="old-&quot;message"/);
  assert.equal(h.requests.length,0,'opening a detail must not replay a model call');
});

test('history read errors cannot replace the workspace after switching away',async()=>{
  const h=harness();
  let reject;
  h.setup({api:()=>new Promise((_resolve,r)=>{reject=r;}),openDrawer(){}});
  h.setState({area:'qa',qaId:'e1'});
  const button={getAttribute:()=> 'old-msg'};
  h.bindContextButtons({querySelectorAll:()=>[button]},'e1');
  const pending=button.onclick();
  const slot=h.el('ctxBody');
  assert.match(slot.innerHTML,/读取中/);
  h.setState({area:'config'});
  slot.innerHTML='新工作区内容';
  reject(new Error('权限已撤销'));
  await pending;
  assert.equal(slot.innerHTML,'新工作区内容');
});

test('history body permission failures are shown locally and missing permission sends no request',async()=>{
  const h=harness();
  h.setState({area:'qa',qaId:'e1'});
  h.setup({api:async()=>{throw new Error('权限已撤销');},openDrawer(){}});
  const button={getAttribute:()=> 'old-msg'};
  h.bindContextButtons({querySelectorAll:()=>[button]},'e1');
  await button.onclick();
  assert.match(h.el('ctxBody').innerHTML,/权限已撤销/);
  h.setState({me:{permissions:['问答明细']}});
  const before=h.el('ctxBody').innerHTML;
  await button.onclick();
  assert.equal(h.el('ctxBody').innerHTML,before);
});

test('the built-in super role renders checked disabled permissions without a save form',async()=>{
  const h=harness({items:[{id:'super',name:'超级管理员',is_super:true,account_count:1}],
    checkboxes:['知识问答','配置发布'],pending:[]});
  h.el('accessBody').isConnected=true;
  await h.paneRoles();
  const html=h.el('roleEdit').innerHTML;
  const inputs=html.match(/<input\b[^>]*>/g) || [];
  assert.equal(inputs.length,2);
  for(const input of inputs){assert.match(input,/ checked/);assert.match(input,/ disabled/);}
  assert.doesNotMatch(html,/<form\b|id="roleSave"/);
  assert(h.requests.every(r=>!r.method || r.method==='GET'),'viewing super permissions must be read-only');
});

test('account role change requires confirmation and sends only the selected role', async()=>{
  const h=harness();
  h.openAccountEditor({id:'u1',username:'test',role_id:'reader',role_name:'阅读者',enabled:true},roles);
  const form=h.el('#accountForm');form.elements.role_id.value='operator';
  await form.onsubmit({preventDefault(){}});
  assert.equal(h.requests.length,0,'cancel must not change account permissions');
  assert.equal(h.confirmations.length,1);
  h.consent(true);await form.onsubmit({preventDefault(){}});
  assert.equal(h.requests.length,1);
  assert.equal(h.requests[0].url,'/admin/accounts/u1');
  assert.equal(h.requests[0].method,'PATCH');
  assert.deepEqual(JSON.parse(h.requests[0].body),{role_id:'operator'});
});

test('new accounts require an explicit role selection',()=>{
  const h=harness();h.openAccountEditor(null,roles);
  assert.match(h.html(),/<select name="role_id" required>/);
  assert.match(h.html(),/<option value="" disabled selected>/);
  assert.doesNotMatch(h.html(),/<option value="(?:reader|operator)" selected>/);
});

test('role permissions need a fresh preview and confirmation before saving',async()=>{
  const h=harness();h.picked(['问答明细','反馈汇总']);
  h.openRoleEditor({id:'r1',name:'审核员',permissions:['问答明细'],account_count:3},['问答明细','反馈汇总'],[]);
  const form=h.el('roleEditForm');
  h.consent(true);await form.onsubmit({preventDefault(){}});
  assert.equal(h.requests.length,0,'no preview means no permission write');
  h.el('rolePreview').onclick();
  assert.match(h.el('roleDiff').innerHTML,/新增：反馈汇总/);
  assert.match(h.el('roleDiff').innerHTML,/影响 3 个账号/);
  h.consent(false);await form.onsubmit({preventDefault(){}});
  assert.equal(h.requests.length,0,'cancel must preserve role permissions');
  h.picked(['反馈汇总']);form.events.change();h.consent(true);
  await form.onsubmit({preventDefault(){}});
  assert.equal(h.requests.length,0,'editing after preview invalidates that preview');
  h.el('rolePreview').onclick();await form.onsubmit({preventDefault(){}});
  assert.equal(h.requests.length,1);
  assert.equal(h.requests[0].url,'/admin/roles/r1/permissions');
  assert.deepEqual(JSON.parse(h.requests[0].body),{permissions:['反馈汇总']});
});

test('fixed configuration rules stay visible and have no editable controls',()=>{
  const h=harness();
  const html=h.configColumns({visible:{config:true,prompt:true},editable:{config:true,prompt:true},
    writable:{recall_k:64,rerank_n:8,temperature:0.2},package_id:'pkg-test',draft_rev:0,
    fixed_rules:[{id:'l1_rounds',title:'L1 回合上限',value:'10 个完整回合'},
      {id:'repair_max',title:'修正次数',value:'最多 1 次'}],readonly:{},pools:{},prompts:[]});
  const aside=html.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/);
  assert(aside,'fixed rules must be presented alongside runtime parameters');
  assert.match(aside[1],/10 个完整回合/);assert.match(aside[1],/最多 1 次/);
  assert.doesNotMatch(aside[1],/<(?:input|textarea|select)\b/);
  assert.doesNotMatch(html,/name="(?:l1_rounds|l1_tokens|repair_max|cross_session)"/);
  assert.equal(h.requests.length,0,'rendering rules must not call models or write configuration');
});

test('actual usage detail shows server subtotals, shared whole calls and accepted config without prompt bodies',()=>{
  const h=harness();
  const req=(id,step,tasks,tokens,state='succeeded')=>({request_id:id,step_id:step,stage:'generate',task_ids:tasks,
    usage:{input_tokens:tokens[0],output_tokens:tokens[1],total_tokens:tokens[2]},response_model:'served-model',
    requested_model:'requested-model',state,relation:'task_consumption',prompt_sha256:'p'.repeat(64),schema:'plain-text-v1'});
  const row={round_id:'exec-a',view:{legacy:false,statuses:[],groups:[],context_message_ids:[]},
    task_check:{final:{tasks:[{task_id:'T1',goal:'核验原文'},{task_id:'T2',goal:'解释VIP'}]}},
    config_binding:{package_id:'original-package',package_sha256:'a'.repeat(64),prompt_sha256:{generate:'p'.repeat(64)},
      schemas:{generate:'plain-text-v1'},system_prompt:'PRIVATE_PROMPT_BODY'},
    actual_usage:{complete:true,request_count:3,unknown_execution_count:0,incomplete_execution_count:0,
      known_subtotal:{input_tokens:26,output_tokens:4,total_tokens:30},
      requests:[req('shared-call','exec-a:1',['T1','T2'],[11,2,13]),req('fallback-first','exec-a:2',['T2'],[4,0,4],'failed'),req('fallback-second','exec-a:2',['T2'],[11,2,13])]}};
  const html=h.detailFromRow(row,false);
  assert.match(html,/执行已知小计/);assert.match(html,/输入 26/);assert.match(html,/输出 4/);assert.match(html,/总 30/);
  assert.match(html,/整次共享用量/);assert.match(html,/服务任务：T1、T2/);
  assert.equal((html.match(/data-usage-request="shared-call"/g)||[]).length,2,'same shared identity is referenced under both tasks');
  assert.match(html,/fallback-first/);assert.match(html,/fallback-second/);assert.match(html,/请求失败/);
  assert.match(html,/served-model/);assert.match(html,/original-package/);assert.doesNotMatch(html,/PRIVATE_PROMPT_BODY/);
  assert.equal(h.requests.length,0);
});

test('actual usage missing coverage is unknown, preserves provider zero, and renders escaped stable identities',()=>{
  const h=harness();
  const row={round_id:'exec',view:{legacy:false,statuses:[],groups:[]},actual_usage:{complete:false,request_count:1,
      unknown_execution_count:1,incomplete_execution_count:2,known_subtotal:{input_tokens:0,output_tokens:null,total_tokens:null},
      requests:[{request_id:'request-<img>',step_id:'step',stage:'check',task_ids:[],response_model:'model<script>',
        state:'cancelled',usage:{input_tokens:0,output_tokens:null,total_tokens:null},missing_reason:'cancelled'}]}};
  const html=h.detailFromRow(row,false);
  assert.match(html,/覆盖不完整/);assert.match(html,/输入 0/);assert.match(html,/输出 未知/);assert.match(html,/总 未知/);
  assert.match(html,/取消/);assert.match(html,/执行共同步骤/);assert.match(html,/request-&lt;img&gt;/);
  assert.doesNotMatch(html,/<img>|<script>/);assert.match(html,/受理配置.*旧版未记录|受理配置.*未知/);
});


test('question attempts include failures without invented answers and old version keeps its execution',()=>{
  const h=harness();h.setState({me:{permissions:['问答明细']},convVerPick:{q1:'old-msg'}});
  const g={round_id:'q1',user:{msg_id:'u1',content:'original'},current_msg_id:'new-msg',
    versions:[{msg_id:'old-msg',exec_id:'old-exec',version_no:1,content:'old answer'},{msg_id:'new-msg',exec_id:'new-exec',version_no:2,content:'new answer',is_current:true}],
    executions_known:true,executions:[{exec_id:'failed-exec',exec_state:'failed',msg_save:'failed',known_subtotal:{input_tokens:3,output_tokens:null,total_tokens:null},complete:false}],
    actual_usage:{known_subtotal:{input_tokens:17,output_tokens:4,total_tokens:21},complete:false,request_count:3}};
  let html=h.convRoundHtml(g,'Asia/Shanghai');
  assert.match(html,/data-conv-exec="old-exec"/);assert.match(html,/data-conv-exec="failed-exec"/);
  assert.match(html,/old answer/);assert.doesNotMatch(html,/new answer/);assert.match(html,/没有已保存回答|未保存回答/);
  assert.match(html,/问句已知小计/);assert.match(html,/覆盖不完整/);assert.equal(g.versions.length,2);
  h.setState({me:{permissions:['对话审计']}});html=h.convRoundHtml(g,'Asia/Shanghai');
  assert.doesNotMatch(html,/data-conv-exec=/);assert.match(html,/执行详情需问答明细权限/);
  assert.equal(h.requests.length,0);
});

test('conversation round presents a numbered question and answer before usage execution and references',()=>{
  const h=harness();
  const g={round_id:'round-order',user:{msg_id:'user-order',content:'先看这条问题'},current_msg_id:'answer-order',refs_known:true,
    refs_old_versions:[{version_no:1,round_id:'referenced-round'}],
    versions:[{msg_id:'answer-order',exec_id:'exec-order',version_no:2,content:'紧接问题的回答',is_current:true,completeness:'complete',exec_known:true}],
    actual_usage:{complete:true,known_subtotal:{input_tokens:12,output_tokens:3,total_tokens:15}},executions:[]};
  const html=h.convRoundHtml(g,'Asia/Shanghai',3);
  assert.match(html,/<article\b[^>]*class="[^"]*\bkb-conv-round\b/,'each round is a distinct semantic card');
  assert.match(html,/<h[1-6]\b[^>]*>\s*第\s*3\s*回合\s*<\/h[1-6]>/);
  assert.match(html,/用户问句/);assert.match(html,/<h[1-6]\b[^>]*>\s*回答正文\s*<\/h[1-6]>/);
  assert.match(html,/<h[1-6]\b[^>]*>\s*本回合用量 · Token\s*<\/h[1-6]>/);
  assert(html.indexOf('先看这条问题')<html.indexOf('紧接问题的回答'));
  assert(html.indexOf('紧接问题的回答')<html.indexOf('本回合用量 · Token'),'answer must be readable before diagnostic usage');
  assert(html.indexOf('紧接问题的回答')<html.indexOf('执行记录'),'answer precedes the independent execution records');
  assert(html.indexOf('紧接问题的回答')<html.indexOf('本回合当时引用的旧版本'));
  for(const id of ['round-order','user-order','answer-order','exec-order','referenced-round']) assert(html.includes(id),'retained identity: '+id);
});

test('conversation answer safely renders real Markdown and retains the exact original in collapsed raw text',()=>{
  const h=harness({},true);
  const content='# 操作指引\n\n**逐项核对**\n\n- 第一项\n- 第二项\n\n| 字段 | 值 |\n| --- | --- |\n| 标记 | 保留 |\n\n```js\nconst text = "<原文> & 内容";\n```\n\n<script>alert("x")</script>\n<img src=x onerror=alert(1)>\n[危险链接](javascript:alert(1))\n![远程图片](https://example.invalid/private.png)';
  const html=h.convRoundHtml({round_id:'markdown-round',current_msg_id:'markdown-answer',versions:[{msg_id:'markdown-answer',version_no:1,content,is_current:true}]},'Asia/Shanghai',1);
  const answer=html.match(/<section\b[^>]*class="[^"]*\bkb-conv-answer\b[^"]*"[^>]*>([\s\S]*?)<\/section>/);
  assert(answer,'answer body must have its own semantic region');
  assert.match(answer[1],/<h1>操作指引<\/h1>/);assert.match(answer[1],/<strong>逐项核对<\/strong>/);
  assert.match(answer[1],/<li>第一项<\/li>/);assert.match(answer[1],/<table>/);assert.match(answer[1],/<pre><code>/);
  assert.doesNotMatch(answer[1],/<(?:script|img)\b|<a\b[^>]*href=/i,'model output must not create active HTML images or links');
  assert.match(answer[1],/&lt;script&gt;/);
  const raw=html.match(/<details\b([^>]*class="[^"]*\bkb-conv-raw\b[^"]*"[^>]*)>([\s\S]*?)<\/details>/);
  assert(raw,'raw answer remains available through a disclosure');assert.doesNotMatch(raw[1],/\bopen(?:\s|=|$)/);
  const pre=raw[2].match(/<pre\b[^>]*>([\s\S]*?)<\/pre>/);assert(pre);
  const original=pre[1].replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
  assert.equal(original,content,'raw text must preserve every character rather than the rendered Markdown');
});

test('viewing a historical conversation version keeps adoption unchanged and binds its own metadata',()=>{
  const h=harness(),box=h.el('qaDetail');box.querySelector=()=>null;
  const oldButton={getAttribute:name=>({'data-conv-ver':'version-round','data-msg':'old-version'}[name])};
  box.querySelectorAll=selector=>selector==='[data-conv-ver]'?[oldButton]:[];
  const g={round_id:'version-round',segment:0,user:{msg_id:'user-version',content:'版本问题'},current_msg_id:'current-version',refs_known:true,
    versions:[{msg_id:'old-version',exec_id:'old-execution',version_no:1,content:'历史回答正文',is_current:false,exec_known:true,feedback:'down',completeness:'partial',created_at:'2026-10-20 01:02:03'},
      {msg_id:'current-version',exec_id:'current-execution',version_no:2,content:'当前回答正文',is_current:true,exec_known:true,feedback:'up',completeness:'complete',created_at:'2026-10-21 02:03:04'}]};
  const snapshot=JSON.stringify(g);
  h.setState({me:{permissions:['对话审计','问答明细']},convVerPick:{},convDetail:{id:'version-conv',rounds:[g],clears:[]}});
  h.renderConvDetail(box);
  assert.match(box.innerHTML,/当前采用\s*(?:·\s*)?v2/);assert.match(box.innerHTML,/当前回答正文/);
  oldButton.onclick();
  assert.match(box.innerHTML,/正在查看历史版本\s*v1/);assert.match(box.innerHTML,/当前采用\s*(?:·\s*)?v2/);
  assert.match(box.innerHTML,/历史回答正文/);assert.doesNotMatch(box.innerHTML,/当前回答正文/);
  const answer=box.innerHTML.match(/<section\b[^>]*class="[^"]*\bkb-conv-answer\b[^"]*"[^>]*>([\s\S]*?)<\/section>/);
  assert(answer);assert.match(answer[1],/中断片段/);assert.match(answer[1],/>踩</);
  assert.match(answer[1],/2026-10-20 09:02:03/);assert.doesNotMatch(answer[1],/2026-10-21 10:03:04/);
  assert.match(answer[1],/data-conv-exec="old-execution"/);assert.doesNotMatch(answer[1],/data-conv-exec="current-execution"/);
  assert.equal(JSON.stringify(g),snapshot,'version browsing must not change the adopted message or its facts');
  assert.equal(h.getState().convVerPick['version-round'],'old-version');assert.equal(h.requests.length,0);
});

test('conversation without a saved answer preserves failed cancelled and unsaved attempts and unknown usage',()=>{
  const h=harness();h.setState({me:{permissions:['对话审计']}});
  const html=h.convRoundHtml({round_id:'empty-round',user:{msg_id:'empty-user',content:'没有保存回答的问题'},versions:[],executions_known:true,
    executions:[{exec_id:'failed-attempt',exec_state:'failed',msg_save:'failed',complete:false,known_subtotal:{input_tokens:null,output_tokens:null,total_tokens:null}},
      {exec_id:'cancelled-attempt',exec_state:'cancelled',complete:false,known_subtotal:{input_tokens:0,output_tokens:null,total_tokens:null}},
      {exec_id:'unsaved-attempt',exec_state:'succeeded',msg_save:'failed',complete:false,known_subtotal:{input_tokens:5,output_tokens:2,total_tokens:7}}]},'Asia/Shanghai',1);
  const answer=html.match(/<section\b[^>]*class="[^"]*\bkb-conv-answer\b[^"]*"[^>]*>([\s\S]*?)<\/section>/);
  assert(answer);assert.match(answer[1],/没有已保存的回答|没有已保存回答|尚无已保存回答/);
  assert(html.indexOf('没有已保存')<html.indexOf('failed-attempt'),'answer empty state precedes diagnostic attempts');
  for(const id of ['empty-round','empty-user','failed-attempt','cancelled-attempt','unsaved-attempt']) assert(html.includes(id));
  assert.match(html,/failed|失败/);assert.match(html,/cancelled|取消/);assert.match(html,/未知/);assert.match(html,/输入 0/);
  assert.doesNotMatch(html,/输出 0|总 0/,'unreported provider usage stays unknown');
  assert.doesNotMatch(html,/data-conv-exec=/);assert.match(html,/执行详情需问答明细权限/);
});

test('conversation cards keep global numbering across clear segments and retain audit context and permissions',()=>{
  const h=harness(),box=h.el('qaDetail');box.querySelectorAll=()=>[];box.querySelector=()=>null;
  const d={id:'segmented-conv',title:'保留会话标题',username:'审计账号',account_id:'account-segments',created_at:'2026-10-19 00:00:00',last_message_at:'2026-10-23 01:00:00',
    round_count:2,clear_count:2,visibility:'hidden',last_clear_at:'2026-10-22 00:00:00',interaction:{state:'idle'},
    clears:[{created_at:'2026-10-21 00:00:00'},{created_at:'2026-10-22 00:00:00'}],
    legacy_note:'旧会话仅有缓存正文，执行与版本关系不可确定',payload_messages:[{role:'user',text:'保留旧缓存问题'}],
    rounds:[{round_id:'before-clear',segment:0,user:{msg_id:'before-user',content:'清空前问题'},versions:[]},{round_id:'after-clear',segment:2,user:{msg_id:'after-user',content:'清空后问题'},versions:[]}]};
  h.setState({me:{permissions:['对话审计']},convDetail:d,convVerPick:{}});h.renderConvDetail(box);
  assert.equal(box.children[0].textContent,'查看本会话全部输入');
  assert.match(box.innerHTML,/第\s*1\s*回合/);assert.match(box.innerHTML,/第\s*2\s*回合/);assert.doesNotMatch(box.innerHTML,/第\s*3\s*回合/);
  assert.equal((box.innerHTML.match(/<article\b[^>]*class="[^"]*\bkb-conv-round\b/g)||[]).length,2);
  assert(box.innerHTML.indexOf('before-clear')<box.innerHTML.indexOf('这一段没有消息'));
  assert(box.innerHTML.indexOf('这一段没有消息')<box.innerHTML.indexOf('after-clear'));
  for(const text of ['保留会话标题','审计账号','account-segments','创建时间','最近消息时间','逻辑回合数','用户侧已移除','第 1 次清空前','第 2 次清空前','最后一次清空之后','旧会话仅有缓存正文','保留旧缓存问题']) assert(box.innerHTML.includes(text),'retained audit context: '+text);
  assert.doesNotMatch(box.innerHTML,/id="kb-purge-ask"|id="convUsageDrill"/);assert.match(box.innerHTML,/会话用量下钻需问答明细权限/);
  h.setState({me:{is_super:true}});h.renderConvDetail(box);
  assert.match(box.innerHTML,/id="kb-purge-ask"/);assert.match(box.innerHTML,/id="convUsageDrill"/);
  assert.equal(h.requests.length,0,'rendering conversation details remains read only');
});

test('conversation keeps compact summary before the first answer and complete information and usage after rounds',()=>{
  const h=harness(),box=h.el('qaDetail');box.querySelectorAll=()=>[];box.querySelector=()=>null;
  const d={id:'summary-conv',title:'摘要会话标题',username:'摘要账号',account_id:'summary-account',tz:'Asia/Shanghai',
    created_at:'2026-10-19 00:00:00',last_message_at:'2026-10-23 01:00:00',round_count:1,clear_count:0,visibility:'visible',interaction:{state:'idle'},clears:[],
    usage_cutoff:'2026-10-24 02:03:04',usage_query:{domain:'prod',conv_id:'summary-conv',cutoff:'2026-10-24 02:03:04'},
    actual_usage:{complete:true,request_count:1,unknown_execution_count:0,incomplete_execution_count:0,known_subtotal:{input_tokens:12,output_tokens:3,total_tokens:15}},
    rounds:[{round_id:'summary-round',segment:0,current_msg_id:'summary-answer',user:{msg_id:'summary-user',content:'首回合问题',created_at:'2026-10-23 01:00:00'},
      versions:[{msg_id:'summary-answer',version_no:1,content:'首回合回答正文',is_current:true,exec_known:true,completeness:'complete'}]}]};
  h.setState({me:{is_super:true},convDetail:d,convVerPick:{},purgeAsk:''});h.renderConvDetail(box);
  const html=box.innerHTML,roundStart=html.indexOf('<article'),answerAt=html.indexOf('首回合回答正文');
  for(const summary of ['摘要会话标题','摘要账号','1 个回合','用户可见','可继续','Asia/Shanghai','2026-10-23 09:00:00']) {
    assert(html.indexOf(summary)>=0 && html.indexOf(summary)<roundStart,'compact summary remains above the rounds: '+summary);
  }
  assert(answerAt>=0 && answerAt<html.indexOf('会话实际 LLM 用量'),'the first answer must precede conversation-wide usage');
  assert(answerAt<html.indexOf('会话信息与总用量'),'complete conversation information follows the rounds');
  const information=html.slice(html.indexOf('会话信息与总用量'));
  for(const text of ['summary-conv','summary-account','创建时间','2026-10-19 08:00:00','最近消息时间','逻辑回合数','用户侧可见性','未发生','当前交互状态','只读查阅','用量范围：全部源执行','数据截止','2026-10-24 10:03:04','输入 12','输出 3','总 15']) assert(information.includes(text),'retained conversation information after the rounds: '+text);
  for(const id of ['convUsageDrill','kb-purge-ask']) {
    assert(html.includes('id="'+id+'"'),'retained authorized action: '+id);
    assert(answerAt<html.indexOf('id="'+id+'"'),'conversation-level actions follow the answers: '+id);
  }
  for(const details of html.matchAll(/<details\b([^>]*)>([\s\S]*?)<\/details>/g)) {
    if (/会话信息与总用量|会话实际 LLM 用量/.test(details[2])) assert.match(details[1],/(?:^|\s)open(?:\s|=|$)/,'conversation information remains expanded by default');
  }
  h.setState({me:{permissions:['对话审计']}});h.renderConvDetail(box);
  assert.match(box.innerHTML,/会话信息与总用量/);assert.match(box.innerHTML,/summary-account/);
  assert.doesNotMatch(box.innerHTML,/id="convUsageDrill"|id="kb-purge-ask"/);assert.match(box.innerHTML,/会话用量下钻需问答明细权限/);
  assert.equal(h.requests.length,0,'reordering the detail remains a read-only view');
});

test('question target shows loading, rejects stale results, and returns with original selection and cutoff',async()=>{
  const h=harness(),box=h.el('qaDetail');box.isConnected=true;
  const d={id:'conv-1',title:'origin',rounds:[],clears:[],usage_cutoff:'2026-10-09 01:00:00.000'};
  h.setState({area:'qa',qaSeg:'convs',qaId:d.id,convDetail:d,convVerPick:{q1:'old-msg'},convFilters:{q:'needle'}});
  let resolve;h.setup({api:()=>new Promise(r=>resolve=r),openDrawer(){}});
  const pending=h.openConvExecution(box,'old-exec',d);
  assert.match(box.innerHTML,/加载执行/);assert.match(box.innerHTML,/返回会话/);
  h.setState({area:'config'});box.innerHTML='new workspace';resolve({round_id:'old-exec',conv_id:d.id,view:{groups:[]}});await pending;
  assert.equal(box.innerHTML,'new workspace');
  h.setState({area:'qa',qaSeg:'convs',qaId:d.id});
  h.setup({api:async url=>{h.requests.push({url});return url.includes('/rounds/')?{round_id:'old-exec',conv_id:d.id,view:{groups:[]}}:d;},openDrawer(){}});
  await h.openConvExecution(box,'old-exec',d);assert.match(box.innerHTML,/old-exec/);
  await h.el('convExecBack').onclick();
  assert(h.requests.some(r=>r.url.includes('cutoff=2026-10-09')));
  // The chosen answer and original filters survive; no reset to the newest answer.
  const html=h.convRoundHtml({round_id:'q1',versions:[{msg_id:'old-msg',exec_id:'old-exec',version_no:1,content:'old retained'},{msg_id:'new-msg',version_no:2,content:'new'}]},'Asia/Shanghai');
  assert.match(html,/old retained/);assert.doesNotMatch(html,/<pre class="kb-pre">new<\/pre>/);
  h.setup({api:async()=>{const e=new Error('目标权限已撤销');e.status=403;throw e;},openDrawer(){}});
  await h.openConvExecution(box,'old-exec',d);assert.match(box.innerHTML,/目标权限已撤销/);assert.match(box.innerHTML,/返回会话/);
});


test('overview actual subtotal separates units and drilldown requires its own permission',()=>{
 const h=harness();h.setState({overviewTab:'usage'}); const d={domain:'prod',range:{since:'2026-10-09',until:'2026-10-09'},sections:[],
   data_cutoff:'2026-10-09 01:00:00.000',usage_query:{domain:'prod',since:'2026-10-09',until:'2026-10-09',cutoff:'fixed'},
   actual_usage:{status:'partial',known_subtotal:{input_tokens:50,output_tokens:7,total_tokens:50},complete:false,request_count:6,unknown_execution_count:1,incomplete_execution_count:4}};
 h.setState({me:{permissions:['数据概览']}});let html=h.renderStats({ok:true,v:d});
 assert.match(html,/实际 LLM/);assert.match(html,/输入 50/);assert.match(html,/覆盖不完整/);assert.match(html,/供应商实际 token/);
 assert.doesNotMatch(html,/id="ovUsageDrill"/);assert.match(html,/问答明细权限/);
 h.setState({me:{permissions:['数据概览','问答明细']}});html=h.renderStats({ok:true,v:d});assert.match(html,/id="ovUsageDrill"/);
 d.domain='test';html=h.renderStats({ok:true,v:d});assert.doesNotMatch(html,/id="ovUsageDrill"/);
 h.setState({me:{permissions:['数据概览','Prompt调试','Prompt查看','配置查看']}});html=h.renderStats({ok:true,v:d});assert.match(html,/id="ovUsageDrill"/);
 d.actual_usage=null;d.usage_error='读取失败';html=h.renderStats({ok:true,v:d});assert.match(html,/读取失败/);assert.doesNotMatch(html,/输入 0/);
});

test('usage drill uses frozen query, distinguishes errors and ignores obsolete workspace responses',async()=>{
 const h=harness(),box=h.el('usageBox');box.isConnected=true;
 const query={domain:'prod',since:'2026-10-09',until:'2026-10-09',cutoff:'2026-10-09 01:00:00.000',conv_id:'conv-origin'};
 h.setState({area:'qa',qaId:'conv-origin',qaSeg:'convs'});
 let resolve;h.setup({api:url=>{h.requests.push({url});return new Promise(r=>resolve=r);},openDrawer(){}});
 const pending=h.openUsageExecutions(box,query,{kind:'conv',id:'conv-origin',usage_cutoff:query.cutoff});
 assert.match(box.innerHTML,/加载实际用量/);assert.match(h.requests[0].url,/cutoff=2026-10-09/);assert.match(h.requests[0].url,/conv_id=conv-origin/);
 h.setState({area:'config'});box.innerHTML='new workspace';resolve({domain:'production',executions:[],request_count:0});await pending;assert.equal(box.innerHTML,'new workspace');
 h.setState({area:'qa'});h.setup({api:async()=>({status:'partial',complete:false,known_subtotal:{input_tokens:3,output_tokens:null,total_tokens:null},request_count:1,executions:[{exec_id:'failed-real',complete:false,exec_state:'failed',assistant_msg_id:null,known_subtotal:{input_tokens:3,output_tokens:null,total_tokens:null}}]}),openDrawer(){}});
 await h.openUsageExecutions(box,query,{kind:'conv',id:'conv-origin'});assert.match(box.innerHTML,/failed-real/);assert.match(box.innerHTML,/没有已保存回答/);assert.match(box.innerHTML,/输出 未知/);
 h.setup({api:async()=>{throw new Error('权限已撤销');},openDrawer(){}});await h.openUsageExecutions(box,query,{kind:'conv',id:'conv-origin'});
 assert.match(box.innerHTML,/权限已撤销/);assert.match(box.innerHTML,/返回会话/);assert.doesNotMatch(box.innerHTML,/原范围没有来源执行/);
 h.setup({api:async()=>({status:'no_data',complete:true,known_subtotal:{input_tokens:0,output_tokens:0,total_tokens:0},request_count:0,executions:[]}),openDrawer(){}});
 await h.openUsageExecutions(box,query,{kind:'conv',id:'conv-origin'});assert.match(box.innerHTML,/原范围没有来源执行/);
});

test('refreshing the same conversation invalidates an older pending usage drill',async()=>{
 const h=harness(),box=h.el('qaDetail');box.isConnected=true;
 const origin={id:'same-conv',title:'fresh conversation',rounds:[],clears:[]};
 h.setState({area:'qa',qaSeg:'convs',qaId:origin.id,convDetail:origin});
 let resolve;h.setup({api:url=>url.startsWith('/admin/conversations/')?Promise.resolve(origin):new Promise(r=>resolve=r),openDrawer(){}});
 const pending=h.openUsageExecutions(box,{domain:'prod',conv_id:origin.id,cutoff:'fixed'}, {kind:'conv',id:origin.id});
 await h.paintConvDetail(box,origin.id);
 const fresh=box.innerHTML;assert.match(fresh,/fresh conversation/);
 resolve({status:'no_data',complete:true,known_subtotal:{input_tokens:0,output_tokens:0,total_tokens:0},executions:[],request_count:0});await pending;
 assert.equal(box.innerHTML,fresh);
});

test('isolated test shows persisted task steps, actual amounts and estimates as different units',()=>{
  const h=harness();
  const row={id:'test1',status:'failed',against_rev:4,usage:{calls:2,estimated_tokens:900},
    execution_facts:{round_id:'testexec',config_binding:{package_id:'candidate',draft_rev:4,package_sha256:'hash',schemas:{task_prep:'task-prep-v2'}}},
    actual_usage:{domain:'test',status:'partial',complete:false,request_count:1,known_subtotal:{input_tokens:7,output_tokens:1,total_tokens:8},
      field_known_counts:{},field_missing_counts:{},requests:[{request_id:'actual-r1',exec_id:'testexec',step_id:'step1',stage:'task_prep',task_ids:['T1'],
        usage:{input_tokens:7,output_tokens:1,total_tokens:8},state:'succeeded',usage_status:'complete'}]},
    view:{legacy:false,statuses:[],groups:[{title:'路由与任务',items:[{label:'最终核验',text:'未记录最终事实；不能根据初判推定任务已完成'}]}]}};
  const html=h.testRunHtml(row);
  assert.match(html,/900.*估算|估算.*900/);assert.match(html,/供应商实际/);
  assert.match(html,/actual-r1/);assert.match(html,/task-prep-v2/);
  assert.match(html,/不能根据初判推定任务已完成/);
  assert.doesNotMatch(html,/908|908 token/);
});

test('obsolete test response and permission failure cannot overwrite another selection',async()=>{
  const h=harness();let resolve;
  h.setup({api:()=>new Promise(r=>{resolve=r;}),openDrawer(){}});
  h.el('dbgOut').isConnected=true;h.setState({area:'debug',debugRunId:'old'});
  const pending=h.showTestRun('old');
  h.setState({debugRunId:'new'});h.el('dbgOut').innerHTML='新测试';
  resolve({id:'old',status:'done',against_rev:1});await pending;
  assert.equal(h.el('dbgOut').innerHTML,'新测试');
  let reject;h.setup({api:()=>new Promise((_r,j)=>{reject=j;}),openDrawer(){}});
  h.setState({debugRunId:'old'});const failure=h.showTestRun('old');
  h.setState({area:'overview'});h.el('dbgOut').innerHTML='新工作区';
  reject(new Error('权限撤销'));await failure;assert.equal(h.el('dbgOut').innerHTML,'新工作区');
});

test('test comparison separates material and precise config rather than combining token amounts',()=>{
  const h=harness();const html=h.testCompareHtml({same_input:true,same_source:true,same_time_base:true,same_config:false,same_materials:false,
    left:{id:'a',usage:{estimated_tokens:100},actual_usage:{status:'no_data',known_subtotal:{},field_missing_counts:{},field_known_counts:{}}},
    right:{id:'b',usage:{estimated_tokens:200},actual_usage:{status:'no_data',known_subtotal:{},field_missing_counts:{},field_known_counts:{}}}});
  assert.match(html,/精确配置不同/);assert.match(html,/测试材料不同/);
  assert.match(html,/100/);assert.match(html,/200/);assert.doesNotMatch(html,/300/);
});


test('comparison response remains on its original connected debug workspace',async()=>{
  const h=harness();let resolve;const box=h.el('dbgComparison');box.isConnected=true;
  h.setup({api:()=>new Promise(r=>{resolve=r;}),openDrawer(){}});h.setState({area:'debug'});
  const pending=h.showTestComparison(['a','b'],box);assert.match(box.innerHTML,/读取两次测试/);
  h.setState({area:'qa'});box.innerHTML='新工作区';resolve({left:{id:'a'},right:{id:'b'}});await pending;
  assert.equal(box.innerHTML,'新工作区');
  h.setState({area:'debug'});h.setup({api:async()=>({left:{id:'wrong'},right:{id:'b'}}),openDrawer(){}});
  await h.showTestComparison(['a','b'],box);assert.match(box.innerHTML,/目标身份不一致/);
});

test('isolated partial answer is visible as partial rather than no answer',()=>{
  const h=harness(); const html=h.testRunHtml({id:'partial',against_rev:1,biz_resolved:false,
    execution_facts:{biz_result:'partial'},actual_usage:{status:'no_data',known_subtotal:{},field_missing_counts:{},field_known_counts:{}}});
  assert.match(html,/部分回答/);
  assert.doesNotMatch(html,/未回答/);
});


function draftView() {
  const published={recall_k:64,system_prompt:'生效系统',pools:{ack:[{text:'生效确认',enabled:true}],scope:[]},history_recovery:true,recall_budget:null,test_budget:{calls:10,steps:20,tokens:10000,timeout_seconds:30}};
  return {visible:{config:true,prompt:true},editable:{config:true,prompt:true},draft_rev:3,package_id:'live',published,
    versions:[{id:'live',number:2,status:'current',reason:'当前发布说明'},{id:'baseline',number:1,status:'historical',initial:true}],
    writable:{recall_k:64,system_prompt:'生效系统'},draft:{recall_k:12,system_prompt:'生效系统'},
    pools:{ack:[{text:'草稿确认',enabled:true}],scope:[]},history_recovery:true,recall_budget:null,test_budget:published.test_budget,
    prompts:[{id:'check',title:'Check',text:'草稿检查',connected:true}],published_prompts:[{id:'check',text:'生效检查'}]};
}

test('restoring a historical version warns before replacing the unique saved draft',async()=>{
  const h=harness(),cfg=draftView(),form=h.el('cfgForm');
  const restore={dataset:{restore:'baseline'}};
  form.dataset={rev:'3'};form.querySelector=()=>null;
  form.querySelectorAll=selector=>selector==='[data-restore]'?[restore]:[];
  h.setState({configView:cfg,configDirty:false,area:'config'});h.bindConfig();
  await restore.onclick();
  assert.match(h.confirmations[0],/替换当前草稿/);
  assert.equal(h.requests.length,0,'canceling restore must leave both draft and live version untouched');
});

test('configuration changes show categories and draft markers only on changed saved values',()=>{
  const h=harness(),cfg=draftView();
  const categories=Object.fromEntries(h.configReviewChanges(cfg).map(c=>[c.id,c.category]));
  assert.equal(categories.recall_k,'参数');assert.equal(categories.check,'Prompt');assert.equal(categories.pools,'话术');
  let html=h.configColumns(cfg);
  for(const key of ['recall_k','check','ack_pool'])assert(html.includes('data-draft-field="'+key+'"'));
  assert(!html.includes('data-draft-field="system_prompt"'));
  assert.match(html,/data-config-tab="test"/);assert.match(html,/取消草稿/);assert.match(html,/版本管理/);
  cfg.draft=null;html=h.configColumns(cfg);assert.doesNotMatch(html,/data-draft-field=/);
});

test('test tab defaults to automatically selected fixed tests and keeps manual questions optional',()=>{
  const h=harness(),cfg=draftView();
  assert.equal(typeof h.configTestHtml,'function');
  let html=h.configTestHtml(cfg);
  assert.match(html,/cfgTestPlan/);assert.match(html,/根据已保存的修改自动匹配/);assert.match(html,/手动试用（可选）/);
  assert(html.indexOf('id="cfgTestStart"')<html.indexOf('id="cfgTestInput"'));
  assert.doesNotMatch(html,/cfgTestRequired/);
  assert.doesNotMatch(html,/<select|name="(?:mode|slot|materials|assertions|input)"/);
  cfg.draft=null;html=h.configTestHtml(cfg);
  assert.match(html,/暂无待测试修改/);assert.doesNotMatch(html,/id="cfgTestInput"/);
});

test('typing the test question does not dirty or serialize configuration',()=>{
  const h=harness(),cfg=draftView(),form=h.el('cfgForm');
  form.dataset={rev:'3'};form.querySelectorAll=()=>[];form.querySelector=()=>null;
  h.setState({configView:cfg,configDirty:false});h.bindConfig();
  const question={id:'cfgTestInput',name:'',closest:()=>({})};
  form.events.input({target:question});
  // The enabled test action proves the input did not turn into an unsaved configuration edit.
  assert.equal(h.getState().configDirty,false);
  assert.equal(h.el('cfgTestStart').disabled,false);
  assert.deepEqual(JSON.parse(JSON.stringify(h.configDraftBody(form,{...cfg,editable:{}}))),{rev:3});
});

test('late test responses cannot repaint a canceled or replaced draft',async()=>{
  const h=harness(),cfg=draftView();let finish,painted=false;
  const session={form:{isConnected:true},rev:3};
  h.setState({configView:cfg,configDirty:false,configTest:session});
  assert.equal(typeof h.runConfigTest,'function');
  h.setup({api:()=>new Promise(resolve=>{finish=resolve;}),openDrawer(){}});
  const pending=h.runConfigTest(session,{purpose:'config_preview',input:'问题',rev:3},()=>{painted=true;});
  h.setState({configView:{...cfg,draft:null,draft_rev:4},configTest:null});
  finish({id:'old',status:'done',output:'旧结果'});
  await pending;assert.equal(painted,false);
});


test('system and legacy rewrite Prompt differences remain in the Prompt category',()=>{
  const h=harness(),cfg=draftView();
  cfg.draft.system_prompt='新系统';cfg.draft.rewrite_prompt='历史恢复的改写正文';cfg.published.rewrite_prompt='原改写';
  const categories=Object.fromEntries(h.configReviewChanges(cfg).map(c=>[c.id,c.category]));
  assert.equal(categories.system_prompt,'Prompt');assert.equal(categories.rewrite_prompt,'Prompt');
});


function reviewHarness(response={ready:true,rev:3}) {
  const h=harness(response),cfg=draftView(),form=h.el('cfgForm');
  form.dataset={rev:'3'};form.isConnected=true;form.querySelector=()=>null;form.querySelectorAll=()=>[];
  h.setState({configView:cfg,configDirty:false,area:'config'});h.bindConfig();return {h,cfg,form};
}

test('review opens compact confirmation only after the original exact revision check',async()=>{
  const {h}=reviewHarness();await h.el('cfgPublish').onclick();
  assert.equal(h.requests[0].url,'/config/release-check?rev=3');
  assert.match(h.html(),/修改内容/);assert.match(h.html(),/Prompt 1 项/);assert.match(h.html(),/发布校验通过/);
  assert.doesNotMatch(h.html(),/kb-prompt-review|kb-diff/,'confirmation must not repeat large diffs');
  await h.el('cfgConfirmPublish').onclick();assert.equal(h.requests.length,1);assert.match(h.el('cfgPubResult').textContent,/填写发布说明/);
  h.el('cfgReason').value='验证后发布';h.el('cfgCancelPublish').onclick();
  assert.equal(h.requests.length,1,'cancel is read only');assert.equal(h.getState().publishReview.reason,'验证后发布');
  await h.el('cfgPublish').onclick();assert.match(h.html(),/验证后发布/);
});

test('failed publish preserves reason and operation id for retry, blocks duplicate submission',async()=>{
  const {h,cfg}=reviewHarness();await h.el('cfgPublish').onclick();
  let reject;const calls=[];
  h.setup({api:(url,opts)=>{calls.push({url,...opts});if(url==='/config/publish')return new Promise((_,r)=>{reject=r;});return Promise.resolve({status:'unknown'});}});
  h.el('cfgReason').value='保留本次发布说明';
  const pending=h.el('cfgConfirmPublish').onclick();await h.el('cfgConfirmPublish').onclick();
  assert.equal(calls.length,1);assert.equal(h.el('cfgConfirmPublish').disabled,true);
  assert.deepEqual(JSON.parse(calls[0].body),{rev:cfg.draft_rev,op_id:'ui-test-op',reason:'保留本次发布说明'});
  reject(new Error('草稿已被其他人更新'));await pending;
  assert.match(h.el('cfgPubResult').textContent,/草稿已被其他人更新/);assert.equal(h.el('cfgReason').value,'保留本次发布说明');
  assert.equal(h.el('cfgConfirmPublish').disabled,false);assert.equal(h.getState().publishOperation.id,'ui-test-op');
});

test('publish success returns to version management and clears old draft review',async()=>{
  const {h,form}=reviewHarness();await h.el('cfgPublish').onclick();
  form.isConnected=false; // refresh itself is covered in the browser against a real backend
  h.el('cfgReason').value='成功发布';form.isConnected=true;
  h.setup({api:async()=>({warnings:[]})});
  // Disconnect only once the accepted request returns, to avoid page rendering in this DOM stub.
  h.setup({api:async()=>{form.isConnected=false;return {warnings:[]};}});
  await h.el('cfgConfirmPublish').onclick();
  assert.equal(h.getState().configTab,'versions');assert.equal(h.getState().publishOperation,null);assert.equal(h.getState().publishReview,null);
  assert.equal(h.el('dialog').hidden,true);
});

test('review refuses unsaved changes and stale precheck revision',async()=>{
  const {h}=reviewHarness({ready:true,rev:2});h.setState({configDirty:true});await h.el('cfgPublish').onclick();assert.equal(h.requests.length,0);
  h.setState({configDirty:false});await h.el('cfgPublish').onclick();assert.equal(h.html(),'');assert.equal(h.getState().publishOperation,undefined);
});


test('Prompt workspace preserves mounted editors and has nearby whole-draft save and test actions',()=>{
  const h=harness(),html=h.configPromptEditorHtml(draftView());
  assert.match(html,/kb-config-prompt-layout/);assert.match(html,/data-prompt-pick="check"/);
  assert.match(html,/data-prompt-pane="check"/);assert.match(html,/data-slot="check"/);
  assert.match(html,/对比当前生效/);assert.match(html,/data-config-save-test/);
  assert.match(html,/data-pool-editor="ack"/);assert.match(html,/data-phrase-enabled/);
  assert.doesNotMatch(html,/1\|草稿确认|name="ack_pool"/,'phrase syntax is replaced by explicit row controls');
  const ro=h.configPromptEditorHtml({...draftView(),editable:{config:false,prompt:false}});
  assert.doesNotMatch(ro,/data-config-save[ >]|data-phrase-add|data-phrase-remove/);assert.match(ro,/readonly/);
});

test('phrase rows serialize exact text and enable state without hidden readonly values or ids',()=>{
  const h=harness(),view=draftView();
  const row=(text,enabled)=>({querySelector:s=>s==='[data-phrase-text]'?{value:text}:{checked:enabled}});
  const editor={querySelectorAll:()=>[row('保留 1| 原文和换行\n第二行',false),row('启用话术',true)]};
  const form={dataset:{rev:'3'},querySelector:s=>s==='[data-pool-editor="ack"]'?editor:s==='[name=recall_budget_mode]'?{value:'default'}:null,querySelectorAll:()=>[]};
  const cfg={...view,test_budget:{}};
  const body=JSON.parse(JSON.stringify(h.configDraftBody(form,cfg)));
  assert.deepEqual(body.ack_pool,[{text:'保留 1| 原文和换行\n第二行',enabled:false},{text:'启用话术',enabled:true}]);
  assert.equal(body.rev,3);assert.equal(body.prompts,undefined);
  assert.equal(h.configDraftBody(form,{...cfg,editable:{config:false,prompt:false}}).ack_pool,undefined);
});

test('switching Prompt selection only changes visibility and preserves unsaved text',()=>{
  const h=harness(),form=h.el('cfgForm');
  const picks=['check','rewriter'].map(key=>({dataset:{promptPick:key},setAttribute(k,v){this[k]=v;}}));
  const panes=['check','rewriter'].map(key=>({dataset:{promptPane:key},hidden:false,value:key+'未保存正文'}));
  form.querySelectorAll=s=>s==='[data-prompt-pick]'?picks:s==='[data-prompt-pane]'?panes:[];
  h.bindConfigPromptEditor(form);picks[1].onclick();picks[0].onclick();
  assert.equal(panes[0].hidden,false);assert.equal(panes[1].hidden,true);assert.equal(panes[1].value,'rewriter未保存正文');
  assert.equal(h.requests.length,0);
});

test('comparison is presentation only and does not dirty the configuration',()=>{
  const {h,form}=reviewHarness();
  form.events.input({target:{hasAttribute:k=>k==='data-config-ui',closest:()=>null}});
  assert.equal(h.getState().configDirty,false);assert.equal(h.requests.length,0);
});

function prepareSaveForm(h,form,fields=[]) {
  const cfg=h.getState().configView;
  form.querySelector=s=>s==='[name=recall_budget_mode]'?{value:'default'}:null;
  form.querySelectorAll=s=>s==='[name]'?fields:s==='[name^="test_"]'?Object.entries(cfg.test_budget).map(([key,value])=>({name:'test_'+key,value:String(value)})):[];
}

test('save and test switches only after successful save and ignores duplicate clicks',async()=>{
  const {h,form}=reviewHarness();let finish;const calls=[];
  prepareSaveForm(h,form,[{name:'recall_k',type:'number',value:'14'}]);
  h.setState({configTab:'prompts',configDirty:true});
  h.setup({api:(url,opts)=>{calls.push({url,...opts});return new Promise(r=>{finish=r;});}});
  const pending=form.saveConfig(true);await form.saveConfig(true);
  assert.equal(calls.length,1);assert.equal(h.getState().configTab,'prompts');
  assert.deepEqual(JSON.parse(calls[0].body),{rev:3,recall_k:14});
  form.isConnected=false; // avoid full page rendering in this controlled handler test
  finish({draft_rev:4});await pending;assert.equal(h.getState().configTab,'prompts','detached workspace must not change navigation');
});

test('save failure stays on editor and leaves test revision unchanged',async()=>{
  const {h,form}=reviewHarness();prepareSaveForm(h,form,[{name:'recall_k',type:'number',value:'14'}]);
  h.setState({configTab:'prompts',configDirty:true});h.setup({api:async()=>{throw new Error('修订冲突');}});
  await form.saveConfig(true);assert.equal(h.getState().configTab,'prompts');assert.equal(h.getState().configDirty,true);assert.equal(h.getState().configView.draft_rev,3);
});

test('going to test with no changes neither saves nor creates a revision',async()=>{
  const {h,form}=reviewHarness();prepareSaveForm(h,form);h.setState({configTab:'prompts'});await form.saveConfig(true);
  assert(h.requests.every(r=>!r.method && r.url==='/config/test-plan?rev=3'),'entering test may only read its fixed plan');assert.equal(h.getState().configTab,'test');assert.equal(h.getState().configView.draft_rev,3);
});

test('testing shows fixed results before the secondary manual trial',()=>{
  const h=harness(),html=h.configTestHtml(draftView());
  assert.match(html,/kb-config-test-layout/);assert.match(html,/kb-config-release-check/);
  assert(html.indexOf('id="cfgTestCases"')<html.indexOf('手动试用（可选）'));
  assert.match(html,/id="cfgTestProgress"/);assert.match(html,/id="cfgTestReview" hidden/);
  assert.match(h.configTestHtml({...draftView(),draft:null}),/data-config-edit/);
});


test('unchanged multiline phrases do not create a false draft on later saves',()=>{
  const h=harness(),cfg={...draftView(),test_budget:{},pools:{ack:[{id:'retained',text:'第一行\n第二行',enabled:false}],scope:[]}};
  const editor={querySelectorAll:()=>[{querySelector:s=>s==='[data-phrase-text]'?{value:'第一行\n第二行'}:{checked:false}}]};
  const form={dataset:{rev:'3'},querySelector:s=>s==='[data-pool-editor="ack"]'?editor:s==='[name=recall_budget_mode]'?{value:'default'}:null,querySelectorAll:()=>[]};
  assert.deepEqual(JSON.parse(JSON.stringify(h.configDraftBody(form,cfg))),{rev:3});
});


test('empty required-case list shows an actionable status and never enables review',async()=>{
  const {h}=reviewHarness();h.setup({api:async()=>({rev:3,plan_id:'fixed',cases:[],groups:[],blocked:'关键用例尚未配置，不能发布'})});
  await h.el('cfgTestStart').onclick();
  assert.match(h.el('cfgTestChecks').textContent,/不能发布/);assert.equal(h.el('cfgTestReview').hidden,true);
});

function fixedPlan() {
  return {rev:3,plan_id:'fixed-plan',changes:[{category:'参数',label:'temperature'}],groups:[{id:'base',title:'基础检查',reason:'保留原发布校验',case_ids:['a','b']}],cases:[
    {id:'a',title:'确认分支',input:'谢谢',expectation:'确认分支及草稿话术',assertions:{route:'ack'}},
    {id:'b',title:'知识问答',input:'固定问题',expectation:'范围与事实正确',assertions:{schema_ok:true}}]};
}

test('one click runs the entire server plan without a typed question or client execution options',async()=>{
  const {h}=reviewHarness(),calls=[];
  h.el('cfgTestInput').value='';
  h.setup({api:async(url,opts)=>{
    calls.push({url,...opts});
    if(url.includes('test-plan'))return fixedPlan();
    if(url==='/admin/test-runs') {const body=JSON.parse(opts.body);return {id:'run-'+body.case_id,against_rev:3,status:'done',passed:true,output:'实际回答',assertion_results:{schema_ok:true}};}
    if(url.includes('release-check'))return {rev:3,ready:true};
    throw new Error('unexpected '+url);
  }});
  await h.el('cfgTestStart').onclick();
  const bodies=calls.filter(c=>c.url==='/admin/test-runs').map(c=>JSON.parse(c.body));
  assert.deepEqual(bodies,[{purpose:'config_suite',case_id:'a',plan_id:'fixed-plan',rev:3},{purpose:'config_suite',case_id:'b',plan_id:'fixed-plan',rev:3}]);
  assert.equal(calls.at(-1).url,'/config/release-check?rev=3');
  assert.match(h.el('cfgTestCases').innerHTML,/固定问题|实际回答/);assert.equal(h.el('cfgTestReview').hidden,false);
  assert.match(h.el('cfgTestCount').textContent,/通过 2 \/ 2/);
});

test('failed assertions and execution errors stay distinct and prevent review even with older gate evidence',async()=>{
  const {h}=reviewHarness();
  h.setup({api:async(url,opts)=>{
    if(url.includes('test-plan'))return fixedPlan();
    if(url.includes('release-check'))return {rev:3,ready:true};
    const id=JSON.parse(opts.body).case_id;return {id:'run-'+id,against_rev:3,status:id==='a'?'done':'failed',passed:false,output:'回答',error:id==='b'?'provider_timeout':null,assertion_results:{route:false}};
  }});
  await h.el('cfgTestStart').onclick();
  assert.match(h.el('cfgTestCases').innerHTML,/未通过/);assert.match(h.el('cfgTestCases').innerHTML,/运行异常/);
  assert.match(h.el('cfgTestCases').innerHTML,/<details class="kb-config-case" open/);assert.equal(h.el('cfgTestReview').hidden,true);
});

test('late plan loads cannot repaint a different revision and loading makes no model requests',async()=>{
  const {h}=reviewHarness();let finish;const calls=[];
  h.setup({api:(url,opts)=>{calls.push(url);return new Promise(r=>{finish=r;});}});
  const pending=h.getState().configTest.load();h.setState({configView:{...draftView(),draft_rev:4}});finish(fixedPlan());await pending;
  assert.deepEqual(calls,['/config/test-plan?rev=3']);assert.equal(h.el('cfgTestPlan').innerHTML,'');
});

test('fixed case details escape inputs and criteria and show the actual answer',()=>{
  const h=harness();const html=h.configCaseResultHtml({title:'<script>',input:'<img>',expectation:'<check>'},{status:'done',passed:true,output:'<answer>'});
  assert.doesNotMatch(html,/<script>|<img>|<answer>/);assert.match(html,/&lt;answer&gt;/);assert.match(html,/通过/);
});

test('stop clicked before start response cancels the accepted run and never starts the next case',async()=>{
  const {h}=reviewHarness();let accepted;const calls=[];
  h.setup({api:(url,opts)=>{
    calls.push({url,...opts});
    if(url.includes('test-plan'))return Promise.resolve(fixedPlan());
    if(url==='/admin/test-runs')return new Promise(r=>{accepted=r;});
    if(url.endsWith('/cancel'))return Promise.resolve({cancel_requested:true});
    if(url.includes('release-check'))return Promise.resolve({rev:3,ready:false,message:'未完成'});
    return Promise.resolve({id:'running',against_rev:3,status:'cancelled',passed:false,error:'测试已取消'});
  }});
  const started=h.el('cfgTestStart').onclick();
  while(!accepted)await new Promise(r=>queueMicrotask(r));
  await h.el('cfgTestCancel').onclick();
  accepted({id:'running',against_rev:3,status:'running'});await started;
  assert.equal(calls.filter(c=>c.url==='/admin/test-runs').length,1);
  assert.equal(calls.filter(c=>c.url==='/admin/test-runs/running/cancel').length,1);
  assert.equal(h.el('cfgTestReview').hidden,true);assert.match(h.el('cfgTestChecks').textContent,/已停止/);
});

test('restoring a running case observes and cancels it without starting any model request',async()=>{
  const {h}=reviewHarness();let observed;const calls=[],plan=fixedPlan();
  plan.cases[0].latest={id:'pending',status:'running',against_rev:3};
  h.setup({api:(url,opts)=>{
    calls.push({url,...opts});
    if(url.includes('test-plan'))return Promise.resolve(plan);
    if(url.endsWith('/cancel'))return Promise.resolve({cancel_requested:true});
    if(url.includes('release-check'))return Promise.resolve({rev:3,ready:false,message:'未完成'});
    return new Promise(r=>{observed=r;});
  }});
  const loaded=h.getState().configTest.load();
  while(!observed)await new Promise(r=>queueMicrotask(r));
  assert.equal(h.el('cfgTestCancel').hidden,false);assert.equal(h.el('cfgTestStart').disabled,true);
  await h.el('cfgTestCancel').onclick();observed({id:'pending',against_rev:3,status:'cancelled',passed:false,error:'测试已取消'});await loaded;
  assert.equal(calls.filter(c=>c.url==='/admin/test-runs').length,0);
  assert.equal(calls.filter(c=>c.url==='/admin/test-runs/pending/cancel').length,1);
  assert.equal(h.el('cfgTestStart').textContent,'继续测试');assert.equal(h.el('cfgTestReview').hidden,true);
});

test('continuing a partial fixed plan skips completed passes and runs only remaining cases',async()=>{
  const {h}=reviewHarness(),calls=[],plan=fixedPlan();
  plan.cases[0].latest={id:'a-pass',against_rev:3,status:'done',passed:true};
  h.setup({api:async(url,opts)=>{
    calls.push({url,...opts});if(url.includes('test-plan'))return plan;
    if(url.includes('release-check'))return {rev:3,ready:true};
    return {id:'b-pass',against_rev:3,status:'done',passed:true,output:'回答'};
  }});
  await h.getState().configTest.load();assert.equal(h.el('cfgTestStart').textContent,'继续测试');
  await h.el('cfgTestStart').onclick();
  assert.deepEqual(calls.filter(c=>c.url==='/admin/test-runs').map(c=>JSON.parse(c.body).case_id),['b']);
  assert.equal(h.el('cfgTestReview').hidden,false);
});

test('overview keeps unknown ratios and coverage warnings while full rules remain in statistics',()=>{
  const h=harness();h.setState({me:{permissions:['数据概览']}});
  const d={domain:'prod',range:{since:'2026-10-17',until:'2026-10-23'},usage_error:'用量暂不可读',sections:[
    {label:'结果',metrics:[{key:'exec_error_rate',label:'执行异常率',value:{display:'不适用',numerator:0,denominator:0},unit:'比例',unknown:9,rule:'已知终态作分母'}]}]};
  const html=h.renderOverview({stats:{ok:true,v:d}},['stats']);
  assert.match(html,/异常 \/ 已知终态：0 \/ 0/);assert.match(html,/未知 9/);
  assert.match(html,/实际用量读取失败：用量暂不可读/);
  assert.match(html,/data-overview-tab="stats"/);
  assert.doesNotMatch(html,/ovAttentionAll|进入记录|最近最多 5000/);
  h.setState({overviewTab:'stats'});
  assert.match(h.renderOverview({stats:{ok:true,v:d}},['stats']),/已知终态作分母/);
});

test('knowledge reader exposes exact slice content safely and keeps unknown index state distinct',()=>{
  const h=harness();
  const html=h.sourceDetailHtml({path:'brief/current.md',chunk_id:'feature.one',heading:'标题',content:'<script>危险</script>\n原始正文',index_consistent:null});
  assert.match(html,/切片正文/);assert.match(html,/原始正文/);assert.match(html,/索引状态未知/);
  assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
  assert.match(html,/不是整份文档/);assert.match(html,/<details class="kb-source-meta"><summary>来源与索引核对信息/);
  assert.match(h.sourceDetailHtml({index_consistent:false}),/正文已变化/);
});

test('knowledge slice selection rejects late content and detached workspace results',async()=>{
  const h=harness(),box=h.el('kbSources'),rows=h.el('kbSourceRows'),detail=h.el('kbSourceDetail');
  box.isConnected=true;box.querySelector=s=>h.el(s.slice(1));
  const a={path:'a.md',chunk_id:'a'},b={path:'a.md',chunk_id:'b'};
  const buttons=[a,b].map(r=>({dataset:{source:r.path+'#'+r.chunk_id}}));
  rows.querySelectorAll=()=>buttons;
  let resolveOld,resolveDetached;
  h.setup({api:async url=>{
    if (!url.includes('/detail')) return {items:[a,b],has_more:false};
    if (url.includes('chunk_id=a')) return new Promise(resolve=>{resolveOld=resolve;});
    return {path:b.path,chunk_id:b.chunk_id,content:'乙切片正文'};
  },openDrawer(){}});
  const loading=h.paintSources();
  await new Promise(resolve=>setImmediate(resolve));
  buttons[1].onclick();await new Promise(resolve=>setImmediate(resolve));
  assert.match(detail.innerHTML,/乙切片正文/);
  resolveOld({...a,content:'甲切片迟到正文'});await loading;
  assert.match(detail.innerHTML,/乙切片正文/);assert.doesNotMatch(detail.innerHTML,/甲切片迟到正文/);
  h.setup({api:async url=>!url.includes('/detail') ? {items:[a],has_more:false} : new Promise(resolve=>{resolveDetached=resolve;}),openDrawer(){}});
  const detached=h.paintSources();await new Promise(resolve=>setImmediate(resolve));
  box.isConnected=false;detail.innerHTML='已切换工作区';resolveDetached({...a,content:'已离开的正文'});await detached;
  assert.equal(detail.innerHTML,'已切换工作区');
});

test('diagnostic observation keeps unknown model status and its limits accessible',()=>{
  const h=harness();const html=h.diagCardHtml({label:'模型连接',status:'unknown',keys:{dashscope:'已配置',deepseek:'已配置'},note:'Key 已配置不等于鉴权成功或额度充足'},'Asia/Shanghai');
  assert.match(html,/未知/);assert.match(html,/Key 已配置不等于鉴权成功或额度充足/);
  assert.match(html,/<details class="kb-diag-note">/);assert.doesNotMatch(html,/is-ok/);
});


test('detail-only role goes directly to QA after attention moves out of overview',()=>{
  const h=harness();h.setState({me:{permissions:['进管理模块','问答明细']}});
  assert.deepEqual(Array.from(h.visibleAreas(),a=>a.id),['qa']);
  h.setState({me:{permissions:['进管理模块','反馈汇总']}});
  assert.deepEqual(Array.from(h.visibleAreas(),a=>a.id),['qa']);
});

test('overview never loads QA bodies after the attention list is relocated',async()=>{
  const h=harness();h.setState({area:'overview',me:{is_super:true}});h.el('ovBody').isConnected=true;h.el('adminMain').querySelectorAll=()=>[];
  h.setup({api:async url=>{h.requests.push({url});return {sections:[],items:[],range:{since:'2026-10-01',until:'2026-10-23'}};},openDrawer(){}});
  await h.pageOverview();
  assert(!h.requests.some(r=>r.url.startsWith('/rounds') || r.url.includes('feedback-summary')));
  assert.doesNotMatch(h.el('ovBody').innerHTML,/data-open-round/);
});

test('overview secondary views keep statistics and actual usage separate',()=>{
  const h=harness(),pack={ok:true,v:{domain:'prod',range:{since:'2026-10-01',until:'2026-10-23'},actual_usage:{complete:false,known_subtotal:{input_tokens:50,output_tokens:null,total_tokens:null},request_count:1,by_stage:[{stage:'check',request_count:1,known_subtotal:{input_tokens:50,output_tokens:null,total_tokens:null}}]},sections:[
    {key:'usage',label:'使用与执行量',metrics:[{key:'executions',label:'执行次数',value:12,unit:'次',rule:'含主动刷新'}]},
    {key:'results',label:'结果、异常与耗时',metrics:[{key:'msg_save_fail_rate',label:'消息保存失败率',value:{display:'不适用',numerator:0,denominator:0},unknown:4,unit:'比例',rule:'最终失败除以已知结果'}]}]}};
  h.setState({overviewTab:'summary'});let html=h.renderStats(pack);
  assert.doesNotMatch(html,/消息保存失败率|id="ovUsageDrill"/);
  h.setState({overviewTab:'stats'});html=h.renderStats(pack);
  assert.match(html,/消息保存失败率/);assert.match(html,/未知 4/);assert.match(html,/最终失败除以已知结果/);assert.doesNotMatch(html,/id="ovUsageDrill"/);
  h.setState({overviewTab:'usage'});html=h.renderStats(pack);
  assert.match(html,/实际 LLM 用量/);assert.match(html,/输入 50/);assert.match(html,/输出 未知/);assert.match(html,/证据检查/);assert.doesNotMatch(html,/消息保存失败率/);
});

test('advanced debug is under configuration and still requires all three permissions',()=>{
  const h=harness();h.setState({me:{permissions:['配置查看','Prompt查看','Prompt调试']}});
  assert(!h.visibleAreas().some(a=>a.id==='debug'));
  let html=h.configColumns({visible:{config:true,prompt:true},editable:{},draft_rev:1,writable:{}});
  assert.match(html,/data-config-tab="debug"/);assert.match(html,/高级调试/);
  assert(html.indexOf('id="cfgDebugPanel"')>html.lastIndexOf('</form>'),'debug forms must be outside configuration serialization');
  h.setState({me:{permissions:['配置查看','Prompt查看']}});
  html=h.configColumns({visible:{config:true,prompt:true},editable:{},draft_rev:1,writable:{}});
  assert.doesNotMatch(html,/data-config-tab="debug"|id="cfgDebugPanel"/);
});

test('debug records remain readable in its config tab and late results cannot overwrite another tab',async()=>{
  const h=harness(),box=h.el('dbgOut');box.isConnected=true;
  h.setState({area:'config',configTab:'debug',debugRunId:'run-1'});
  let resolve;h.setup({api:()=>new Promise(r=>resolve=r),openDrawer(){}});
  const pending=h.showTestRun('run-1');assert.equal(typeof resolve,'function');
  h.setState({configTab:'runtime'});box.innerHTML='参数页面';resolve({id:'run-1',status:'done',output:'过期调试结果'});await pending;
  assert.equal(box.innerHTML,'参数页面');
});

function debugHarness() {
  const h=harness(),pane=h.el('cfgDebugPanel'),form=h.el('dbgForm');
  pane.isConnected=true;pane.querySelector=s=>h.el(s.slice(1));
  for(const name of ['input','mode','slot','case_id','materials','conv_id'])form.elements[name]={value:''};
  form.insertAdjacentHTML=(_where,html)=>{form.importedHtml=html;};
  h.el('dbgCase').elements={title:{value:'新增用例'},input:{value:'固定问题'},mode:{value:'slot'},slot:{value:'router'},critical:{type:'checkbox',checked:true},materials:{value:''},assertions:{value:''},route:{value:'ack'}};
  h.setState({area:'config',configTab:'debug',configView:{draft_rev:3,prompts:[]},debugRunId:''});
  return h;
}

test('switching imported debug input to manual clears the execution association before submitting',async()=>{
  const h=debugHarness(),requests=[];
  h.setState({debugSource:{input:'原问题',exec_id:'exec-old',conv_id:'conv-old',message_ids:['msg-old']}});
  h.setup({api:async(url,opts)=>{requests.push({url,...opts});return url==='/admin/test-runs' && opts ? {id:'manual-run'} : {items:[]};}});
  await h.pageDebug();assert.equal(h.el('dbgForm').elements.conv_id.disabled,true);
  h.el('dbgClearSource').onclick();await new Promise(r=>setImmediate(r));
  h.el('dbgForm').elements.input.value='手工问题';
  await h.el('dbgForm').onsubmit({preventDefault(){}});
  const body=JSON.parse(requests.find(r=>r.url==='/admin/test-runs' && r.method==='POST').body);
  assert.equal(body.exec_id,'');assert.equal(body.conv_id,'');assert.deepEqual(body.message_ids,[]);
});

test('saved debug cases refresh the selectable cases while ordinary revisits preserve unsent input',async()=>{
  const h=debugHarness();let reads=0,saved=false;
  h.setup({api:async(url,opts)=>{
    if(url==='/admin/test-cases' && opts){saved=true;return {};}
    if(url==='/admin/test-cases'){reads++;return {items:saved ? [{id:'new-case',title:'新增用例'}] : []};}
    return {items:[]};
  }});
  await h.pageDebug();h.el('dbgForm').elements.input.value='未提交的输入';
  await h.pageDebug();assert.equal(reads,1);assert.equal(h.el('dbgForm').elements.input.value,'未提交的输入');
  await h.el('dbgCase').onsubmit({preventDefault(){}});
  assert.equal(reads,2);assert.match(h.el('dbgBody').innerHTML,/value="new-case"/);
});

function issuePane(h) {
  let html = '', forms;
  const box = {isConnected:true, querySelector:selector=>forms[selector]};
  Object.defineProperty(box,'innerHTML',{get:()=>html,set:value=>{
    html=value;
    forms={
      '#kbIssueNote':{elements:{text:{value:''}}},
      '#kbIssueClose':{elements:{status:{value:'doing'},close_reason:{value:'not_defect'},basis:{value:''},retested:{type:'checkbox',checked:false}}}
    };
  }});
  box.innerHTML='';
  h.setState({area:'issues',issueId:'A'});
  return box;
}
function issueRecord(id, extra={}) {
  return {id,title:'Issue '+id,status:'open',status_label:'未处理',category_label:'体验',notes:[],...extra};
}
function pendingIssueResponse() {
  let resolve, reject;
  const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
}

// A successful write starts its own read. Enumerate response orders subject only
// to that dependency, including failures while the other read is still pending.
function issueCompletionOrders(events, completed=[]) {
  if (!events.length) return [completed];
  return events.flatMap((event,index)=>{
    if (event.startsWith('read:') && !completed.includes('write:'+event.slice(5))) return [];
    return issueCompletionOrders(events.filter((_,i)=>i!==index),[...completed,event]);
  });
}

const issueParallelCases=[];
for (const starts of [['note','status'],['status','note']]) {
  for (const writeFailures of [[],['note'],['status'],['note','status']]) {
    const successes=['note','status'].filter(kind=>!writeFailures.includes(kind));
    for (let mask=0;mask<(1<<successes.length);mask++) {
      const readFailures=successes.filter((_,index)=>mask&(1<<index));
      const events=['write:note','write:status',...successes.map(kind=>'read:'+kind)];
      for (const order of issueCompletionOrders(events)) issueParallelCases.push({starts,writeFailures,readFailures,order});
    }
  }
}
assert.equal(issueParallelCases.length,76,'the formal matrix must retain all reviewed response interleavings');

for (const {starts,writeFailures,readFailures,order} of issueParallelCases) {
  test(`parallel issue responses: start ${starts}; order ${order.join(' > ')}; write failures ${writeFailures.length?writeFailures:'none'}; read failures ${readFailures.length?readFailures:'none'}`,async()=>{
    const h=harness(),box=issuePane(h),requests=[],messages=[];
    const server=issueRecord('A'),pending={note:pendingIssueResponse(),status:pendingIssueResponse()};
    const reads={},expectedMessages=[];
    let initial=true,committing,latestRead;
    h.setup({setMsg:(text,error)=>messages.push({text,error}),api:(url,opts)=>{
      requests.push({url,...opts});
      if (opts?.method==='POST') return pending[url.endsWith('/notes')?'note':'status'].promise;
      if (initial) {initial=false;return Promise.resolve({...server,notes:[]});}
      const read={...pendingIssueResponse(),snapshot:{...server,notes:[...server.notes]}};
      reads[committing]=read;latestRead=read;
      return read.promise;
    }});
    await h.paintIssue(box,'A');
    const forms={note:box.querySelector('#kbIssueNote'),status:box.querySelector('#kbIssueClose')};
    forms.note.elements.text.value='Investigated the timeout';
    forms.status.elements.status.value='doing';
    const running={};
    for (const kind of starts) running[kind]=forms[kind].onsubmit({preventDefault(){},target:forms[kind]});
    assert.equal(requests.filter(r=>r.method==='POST').length,2,'both writes must be in flight before either completes');
    assert.deepEqual(JSON.parse(requests.find(r=>r.url.endsWith('/notes')).body),{text:'Investigated the timeout'});
    assert.deepEqual(JSON.parse(requests.find(r=>r.method==='POST'&&!r.url.endsWith('/notes')).body),{status:'doing'});
    for (const event of order) {
      const [operation,kind]=event.split(':');
      if (operation==='write') {
        if (writeFailures.includes(kind)) {
          expectedMessages.push({text:kind+' write failed',error:true});
          pending[kind].reject(new Error(kind+' write failed'));
        } else {
          committing=kind;
          if (kind==='note') server.notes.push({body:'Investigated the timeout'});
          else {server.status='doing';server.status_label='处理中';}
          pending[kind].resolve({ok:true});
        }
      } else {
        const read=reads[kind];
        assert(read,'each successful accepted write must start its read before that read completes');
        read.failed=readFailures.includes(kind);
        read.error=kind+' read failed';
        if (read.failed) read.reject(new Error(read.error));
        else read.resolve(read.snapshot);
      }
      await new Promise(setImmediate);
      assert.deepEqual(messages,expectedMessages,'every write failure must be reported even while another refresh is pending');
    }
    await Promise.all(Object.values(running));
    assert.equal(requests.filter(r=>!r.method).length,3-writeFailures.length,'each successful write must reconcile the current issue');
    if (latestRead) {
      if (latestRead.failed) {
        assert.match(box.innerHTML,/<p class="kb-err"/);
        assert(box.innerHTML.includes(latestRead.error),'the latest read failure must survive any older success or failure');
      } else {
        assert.equal(box.querySelector('#kbIssueClose').elements.status.value,server.status);
        if (writeFailures.includes('note')) assert.doesNotMatch(box.innerHTML,/Investigated the timeout/);
        else assert.match(box.innerHTML,/Investigated the timeout/);
        assert.doesNotMatch(box.innerHTML,/read failed/,'an older failed read must not replace the latest successful detail');
      }
      const count=requests.length;
      await forms.note.onsubmit({preventDefault(){},target:forms.note});
      await forms.status.onsubmit({preventDefault(){},target:forms.status});
      assert.equal(requests.length,count,'forms replaced by a refresh cannot initiate new writes');
    } else {
      assert.equal(server.status,'open');assert.deepEqual(server.notes,[]);
    }
  });
}

for (const writeFailures of [[],['note'],['status'],['note','status']]) {
  for (const change of ['A-B-A','new-pane']) {
    test(`parallel issue writes after ${change}: failures ${writeFailures.length?writeFailures:'none'}`,async()=>{
      const h=harness(),box=issuePane(h),requests=[],messages=[];
      const pending={note:pendingIssueResponse(),status:pendingIssueResponse()};
      h.setup({setMsg:(...args)=>messages.push(args),api:(url,opts)=>{
        requests.push({url,...opts});
        return opts?.method==='POST'?pending[url.endsWith('/notes')?'note':'status'].promise:Promise.resolve(issueRecord(url.split('/').pop()));
      }});
      await h.paintIssue(box,'A');
      const forms={note:box.querySelector('#kbIssueNote'),status:box.querySelector('#kbIssueClose')};
      forms.note.elements.text.value='Old selection note';forms.status.elements.status.value='doing';
      const running=Object.values(forms).map(form=>form.onsubmit({preventDefault(){},target:form}));
      assert.equal(requests.filter(r=>r.method==='POST').length,2);
      let current=box;
      if (change==='A-B-A') {
        h.setState({issueId:'B'});await h.paintIssue(box,'B');
        h.setState({issueId:'A'});await h.paintIssue(box,'A');
      } else {
        box.isConnected=false;current=issuePane(h);await h.paintIssue(current,'A');
      }
      const count=requests.length,oldHtml=box.innerHTML,currentHtml=current.innerHTML;
      for (const kind of ['note','status']) {
        if (writeFailures.includes(kind)) pending[kind].reject(new Error('old '+kind+' failed'));
        else pending[kind].resolve({ok:true});
      }
      await Promise.all(running);
      assert.equal(box.innerHTML,oldHtml);assert.equal(current.innerHTML,currentHtml);
      assert.deepEqual(messages,[],'neither old write may report a failure in the new selection');
      assert.equal(requests.length,count,'neither old write may refresh the old or new selection');
      for (const form of Object.values(forms)) await form.onsubmit({preventDefault(){},target:form});
      assert.equal(requests.length,count,'both old forms remain unable to write after returning to the same id');
    });
  }
}

test('accepted issue writes cannot refresh or report errors after re-selection or leaving the pane',async()=>{
  for (const change of ['other','same','page','pane']) {
    for (const selector of ['#kbIssueNote','#kbIssueClose']) {
      for (const failure of [false,true]) {
        const h=harness(),box=issuePane(h),pending=pendingIssueResponse(),requests=[],messages=[];
        h.setup({setMsg:(...args)=>messages.push(args),api:(url,opts)=>{
          requests.push({url,...opts});
          return opts?.method==='POST'?pending.promise:Promise.resolve(issueRecord(url.split('/').pop()));
        }});
        await h.paintIssue(box,'A');
        const form=box.querySelector(selector),saving=form.onsubmit({preventDefault(){},target:form});
        if (change==='other') {h.setState({issueId:'B'});await h.paintIssue(box,'B');}
        if (change==='same') await h.paintIssue(box,'A');
        if (change==='page') h.setState({area:'qa'});
        if (change==='pane') box.isConnected=false;
        const html=box.innerHTML,count=requests.length;
        if (failure) pending.reject(new Error('previous selection failed'));else pending.resolve({ok:true});
        await saving;
        assert.equal(box.innerHTML,html);assert.equal(requests.length,count);assert.deepEqual(messages,[]);
      }
    }
  }
});

test('issue editor uses the stored status and close fields without inventing retest evidence',async()=>{
  for (const status of ['open','doing','closed']) {
    const record=issueRecord('A',{status,status_label:status,close_reason:status==='closed'?'external':null,close_basis:status==='closed'?'需要补充来源':''});
    const h=harness(record), box=issuePane(h);
    await h.paintIssue(box,'A');
    const form=box.querySelector('#kbIssueClose');
    assert.equal(form.elements.status.value,status);
    assert.equal(form.elements.close_reason.value,record.close_reason || 'not_defect');
    assert.equal(form.elements.basis.value,record.close_basis);
    assert.equal(form.elements.retested.checked,false);
    assert(h.requests.every(r=>!r.method),'opening a record is read only');
    await form.onsubmit({preventDefault(){},target:form});
    const write=h.requests.find(r=>r.method==='POST');
    const expected=status==='closed'?{status,close_reason:'external',close_basis:'需要补充来源',retested:false}:{status};
    assert.deepEqual(JSON.parse(write.body),expected,'saving without editing must retain the displayed status');
  }
});

test('issue detail discards late success and failure after another issue is selected',async()=>{
  for (const failure of [false,true]) {
    const h=harness(),box=issuePane(h),first=pendingIssueResponse();
    h.setup({api:url=>url.endsWith('/A')?first.promise:Promise.resolve(issueRecord('B'))});
    const old=h.paintIssue(box,'A');
    h.setState({issueId:'B'});
    await h.paintIssue(box,'B');
    const current=box.innerHTML;
    if (failure) first.reject(new Error('old request failed')); else first.resolve(issueRecord('A'));
    await old;
    assert.match(current,/Issue B/);
    assert.equal(box.innerHTML,current);
  }
});

test('issue detail discards responses after leaving the page or replacing its pane',async()=>{
  for (const change of ['page','pane']) {
    for (const failure of [false,true]) {
      const h=harness(),box=issuePane(h),pending=pendingIssueResponse();
      h.setup({api:()=>pending.promise});
      const request=h.paintIssue(box,'A');
      if (change==='page') h.setState({area:'qa'}); else box.isConnected=false;
      box.innerHTML='new view';
      if (failure) pending.reject(new Error('old error')); else pending.resolve(issueRecord('A'));
      await request;
      assert.equal(box.innerHTML,'new view');
    }
  }
});

test('issue saves and notes cannot refresh a different selection after their request finishes',async()=>{
  for (const selector of ['#kbIssueClose','#kbIssueNote']) {
    const h=harness(),box=issuePane(h),pending=pendingIssueResponse(),requests=[];
    h.setup({api:(url,opts)=>{requests.push({url,...opts});return opts?.method==='POST'?pending.promise:Promise.resolve(issueRecord(url.split('/').pop()));}});
    await h.paintIssue(box,'A');
    const form=box.querySelector(selector);
    const saving=form.onsubmit({preventDefault(){},target:form});
    h.setState({issueId:'B'});await h.paintIssue(box,'B');
    const current=box.innerHTML, count=requests.length;
    pending.resolve({ok:true});await saving;
    assert.equal(box.innerHTML,current);
    assert.equal(requests.length,count,'late mutation completion must not fetch the old issue again');
    await form.onsubmit({preventDefault(){},target:form});
    assert.equal(requests.length,count,'a detached old form cannot submit');
  }
});

test('issue re-selection of the same id still discards the earlier request',async()=>{
  const h=harness(),box=issuePane(h),first=pendingIssueResponse();let count=0;
  h.setup({api:()=>++count===1?first.promise:Promise.resolve(issueRecord('A',{title:'newest A'}))});
  const old=h.paintIssue(box,'A');
  await h.paintIssue(box,'A');
  first.resolve(issueRecord('A',{title:'old A'}));await old;
  assert.match(box.innerHTML,/newest A/);
  assert.doesNotMatch(box.innerHTML,/old A/);
});

test('reopening an issue requires a separate reason and retains the close basis when toggled back',async()=>{
  const h=harness(issueRecord('A',{status:'closed',close_reason:'verified',close_basis:'Original close evidence'})),box=issuePane(h);
  await h.paintIssue(box,'A');
  const form=box.querySelector('#kbIssueClose'), fields=form.elements;
  assert.equal(fields.retested.checked,false);
  fields.status.value='doing';fields.status.onchange();
  assert.equal(fields.basis.value,'','closing evidence must not silently become the reopening reason');
  fields.basis.value='New evidence needs investigation';
  fields.status.value='closed';fields.status.onchange();
  assert.equal(fields.basis.value,'Original close evidence');
  fields.status.value='open';fields.status.onchange();
  assert.equal(fields.basis.value,'New evidence needs investigation');
  await form.onsubmit({preventDefault(){},target:form});
  assert.deepEqual(JSON.parse(h.requests.find(r=>r.method==='POST').body),{status:'open',reopen_reason:'New evidence needs investigation'});
});
