const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

// 执行完整工作台脚本；仅替换 DOM 和网络边界。
function harness(initialMeFailure = null) {
  const elements = new Map(), clicks = [], redirects = [], notices = [];
  let meFailure = initialMeFailure, logoutFailure = null, protectedFailure = null;
  const response = (status, data) => ({ok: status < 400, status, json: async () => data});
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      id, innerHTML:'', textContent:'', value:'', hidden:false, disabled:false, style:{}, events:{},
      scrollTop:0, scrollHeight:44, clientHeight:44,
      classList:{add(){},remove(){},toggle(){},contains(){return false;}},
      addEventListener(name, fn){this.events[name]=fn;}, setAttribute(){},
      querySelector(){return null;}, querySelectorAll(){return [];}, contains(){return false;},
      appendChild(){}, insertAdjacentHTML(){}, focus(){}, remove(){}
    });
    return elements.get(id);
  }
  const window = {location:{pathname:'/feature-interaction/',search:'',hash:'',replace(url){redirects.push(url);}},
    HayyoIcons:{svg(){return '<svg></svg>';}}, addEventListener(){}, innerWidth:1200};
  const document = {getElementById:element,querySelector:()=>element('root'),querySelectorAll:()=>[],
    addEventListener(name,fn){if(name==='click') clicks.push(fn);},
    createElement:()=>element('created-'+elements.size), documentElement:{clientWidth:1200},
    body:{appendChild(node){notices.push(node);}}};
  async function fetch(url) {
    if (url.endsWith('/auth/me')) {
      if (meFailure === 'network') throw Error('offline');
      return response(meFailure || 200, meFailure ? {message:'暂不可用'} : {id:'u1',username:'测试用户',permissions:[]});
    }
    if (url.endsWith('/auth/logout')) {
      if (logoutFailure === 'network') throw Error('offline');
      return response(logoutFailure || 200,{ok:!logoutFailure,message:'退出未完成，请重试'});
    }
    if (protectedFailure && !url.endsWith('/health')) return response(protectedFailure,{message:'未登录'});
    if (url.endsWith('/conversations')) return response(200,{items:[{id:'c1',title:'已有对话',messages:[{id:'u',role:'user',text:'已有内容'}]}]});
    if (url.endsWith('/answer-history')) return response(200,{authoritative:false,messages:[]});
    return response(200,{items:[],index_ready:false});
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../qa.js'),'utf8'), {
    window,document,location:window.location,fetch,console,URL,AbortController,TextDecoder,TextEncoder,
    localStorage:{getItem(){return null;},setItem(){}},navigator:{},
    setTimeout(){return 0;},clearTimeout(){},requestAnimationFrame(fn){fn();}
  });
  return {window,element,redirects,notices,
    failMe(value){meFailure=value;},failLogout(value){logoutFailure=value;},
    failProtected(value){protectedFailure=value;},
    newConversation(){clicks.forEach(fn=>fn({target:{closest:selector=>selector==='[data-qa-new]'?{}:null}}));},
    logout(){clicks.forEach(fn=>fn({target:{closest:selector=>selector==='[data-qa-logout]'?{}:null}}));}
  };
}
async function flush(){for(let i=0;i<12;i++) await new Promise(resolve=>setImmediate(resolve));}

for (const failure of ['network',503]) test('identity '+failure+' preserves account, conversation and input',async()=>{
  const h=harness();await flush();
  h.element('qaInput').value='尚未发送的输入';
  h.failMe(failure);h.window.HayyoQA.onEnter();await flush();
  assert.deepEqual(h.redirects,[]);
  assert.equal(h.element('qaAccountName').textContent,'测试用户');
  assert.equal(h.window.HayyoQA.getConversations()[0].title,'已有对话');
  assert.equal(h.element('qaInput').value,'尚未发送的输入');
  assert(h.notices.some(node=>/重试|暂时|连接/.test(node.textContent)));
});

for (const failure of ['network',503]) test('initial identity '+failure+' does not turn sending into a login redirect',async()=>{
  const h=harness(failure);await flush();
  h.element('qaInput').value='尚未发送的输入';
  const before=JSON.stringify(h.window.HayyoQA.getConversations());
  h.element('qaSend').events.click();await flush();
  assert.deepEqual(h.redirects,[]);
  assert.equal(h.element('qaInput').value,'尚未发送的输入');
  assert.equal(JSON.stringify(h.window.HayyoQA.getConversations()),before);
  assert(h.notices.some(node=>/重试|暂时|连接/.test(node.textContent)));
  h.failMe(401);h.element('qaSend').events.click();await flush();
  assert(h.redirects.some(url=>url.startsWith('/login/?next=')));
});

test('explicit identity 401 redirects to login',async()=>{
  const h=harness();await flush();h.failMe(401);h.window.HayyoQA.onEnter();await flush();
  assert(h.redirects.some(url=>url.startsWith('/login/?next=')));
});

test('an expired session on a protected operation redirects to login',async()=>{
  const h=harness();await flush();h.failProtected(401);h.newConversation();await flush();
  assert(h.redirects.some(url=>url.startsWith('/login/?next=')));
});

for (const failure of ['network',503]) test('logout '+failure+' stays on page and permits retry',async()=>{
  const h=harness();await flush();h.failLogout(failure);h.logout();await flush();
  assert.deepEqual(h.redirects,[]);
  assert(h.notices.some(node=>/退出|重试/.test(node.textContent)));
  h.failLogout(null);h.logout();await flush();
  assert(h.redirects.some(url=>url.startsWith('/login/?next=')));
});
