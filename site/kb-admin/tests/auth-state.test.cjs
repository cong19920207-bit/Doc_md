const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

function harness(failure,search='') {
  const elements=new Map(),redirects=[];
  function element(id){
    if(!elements.has(id)) elements.set(id,{innerHTML:'',textContent:'',events:{},
      addEventListener(name,fn){this.events[name]=fn;},querySelector(){return null;},querySelectorAll(){return [];},
      classList:{toggle(){},add(){},remove(){}}});
    return elements.get(id);
  }
  const window={location:{search,replace(url){redirects.push(url);}},addEventListener(){}};
  const context={window,document:{getElementById:element,addEventListener(){}},console,URLSearchParams,
    fetch:async()=>{
      if(failure==='network') throw Error('offline');
      return {ok:false,status:failure,json:async()=>({message:'登录服务暂不可用'})};
    }};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../admin.js'),'utf8'),context);
  return {element,redirects,fail(value){failure=value;}};
}
async function flush(){for(let i=0;i<5;i++) await new Promise(resolve=>setImmediate(resolve));}

for(const failure of ['network',503]) test('admin boot '+failure+' explains retry instead of permission denial',async()=>{
  const h=harness(failure);await flush();
  assert.deepEqual(h.redirects,[]);
  assert.doesNotMatch(h.element('adminMain').innerHTML,/没有权限/);
  assert.match(h.element('adminMain').innerHTML,/重试/);
  assert.equal(typeof h.element('adminAuthRetry').events.click,'function');
  h.fail(401);h.element('adminAuthRetry').events.click();await flush();
  assert(h.redirects.some(url=>url.startsWith('/login/?next=')));
});

test('admin boot 401 goes to login',async()=>{
  const h=harness(401);await flush();
  assert(h.redirects.some(url=>url.startsWith('/login/?next=')));
});

test('login preserves a direct lexicon link',async()=>{
  const h=harness(401,'?view=lexicon');await flush();
  assert.equal(new URL(h.redirects[0],'http://localhost').searchParams.get('next'),'/kb-admin/?view=lexicon');
});
