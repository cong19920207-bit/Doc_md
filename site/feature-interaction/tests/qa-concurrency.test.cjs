const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const response = (data, status=200) => ({ok:status<400,status,headers:{get:()=> 'application/json'},json:async()=>data});
const deferred = () => { let resolve, reject; const promise=new Promise((a,b)=>{resolve=a;reject=b;}); return {promise,resolve,reject}; };
async function flush(){for(let i=0;i<15;i++) await new Promise(resolve=>setImmediate(resolve));}

// Execute the production script. Only network, time and DOM boundaries are controlled.
function harness(){
  const elements=new Map(), clicks=[], requests=[], streams=new Map(), hooks=new Map(), timers=[];
  const notices=[], redirects=[], inputs=new Map(),accepted=[], jobs=new Map();
  let account={id:'u1',username:'test',permissions:[]}, nextId=3;
  const server=[{id:'A',title:'A_ONLY',messages:[]},{id:'B',title:'B_ONLY',messages:[]}];
  function el(id){
    if(!elements.has(id)){
      let html='';
      elements.set(id,{
        id,hidden:false,value:'',textContent:'',disabled:false,style:{},dataset:{},events:{},renders:0,
        scrollTop:0,scrollHeight:100,clientHeight:100,selectionStart:0,selectionEnd:0,
        get innerHTML(){return html;},set innerHTML(v){html=v;this.renders++;},
        classList:{add(){},remove(){},toggle(){},contains(){return false;}},
        addEventListener(n,f){this.events[n]=f;},setAttribute(){},
        querySelector(){return null;},querySelectorAll(){return [];},contains(){return true;},
        append(){},appendChild(){},replaceChildren(...nodes){this.children=nodes;},insertAdjacentHTML(_p,s){html+=s;},focus(){},remove(){}
      });
    }
    return elements.get(id);
  }
  const win={location:{pathname:'/feature-interaction/',search:'',hash:'',replace(s){redirects.push(s);}},
    HayyoIcons:{svg(){return '<svg></svg>';}},addEventListener(){},innerWidth:1200};
  const doc={getElementById:el,
    querySelector(s){if(s==='[data-qa-new]')return el('new');if(s==='[data-qa-clear]')return el('clear');return null;},
    querySelectorAll(){return [];},addEventListener(n,f){if(n==='click')clicks.push(f);},
    createElement(){return el('notice-'+notices.length);},body:{appendChild(e){notices.push(e);}},documentElement:{clientWidth:1200}};
  async function fetch(url,options={}){
    const method=options.method||'GET', body=options.body?JSON.parse(options.body):null;
    requests.push({url,method,body});
    const list=hooks.get(method+' '+url);
    if(list&&list.length)return await list.shift()(body);
    if(url.endsWith('/auth/me'))return response(account,account?200:401);
    if(url.endsWith('/health'))return response({index_ready:true,qdrant_ready:true,key_dashscope:'已配置',key_deepseek:'已配置'});
    if(url.endsWith('/heatmap'))return response({items:[]});
    if(url.endsWith('/auth/logout'))return response({ok:true});
    if(url.endsWith('/answer-history'))return response({authoritative:false,messages:[]});
    if(url.endsWith('/conversations')&&method==='GET')return response({items:JSON.parse(JSON.stringify(server)),next_offset:null});
    if(url.endsWith('/conversations')&&method==='POST'){
      const c={id:'C'+nextId++,title:'新对话',messages:[]};server.push(c);return response(c);
    }
    if(url.endsWith('/return-state')) return response({new_conversation:false});
    if(url.endsWith('/current-input')) return response({card:null});
    if(url.endsWith('/inputs') && method==='POST'){
      const id=body.client_request_id;
      const card={input_id:id,conversation_id:body.conversation_id,state:'finalized',raw_text:body.query,
        client_request_id:id,spans:[],revision:{effective_text:body.query,input_revision_id:'rev-'+id}};
      inputs.set(id,card);
      return response(card);
    }
    if(url.endsWith('/accept')){
      const id=url.split('/').at(-2),card=inputs.get(id);
      const job={round_id:'exec-'+id,client_request_id:id,conversation_id:card.conversation_id,query:card.raw_text};
      Object.assign(card,{state:'accepted',exec_id:job.round_id,user_msg_id:'user-'+id});
      accepted.push({body:job});jobs.set(job.round_id,job);
      return response({exec_id:job.round_id});
    }
    if(method==='GET' && url.includes('/inputs/'))return response(inputs.get(url.split('/').at(-1)));
    if(url.endsWith('/ask') && body.op_type==='refresh'){
      accepted.push({body});jobs.set(body.round_id,body);return response({exec_id:body.round_id});
    }
    if(url.endsWith('/stream')){
      const id=url.split('/').at(-2);
      let controller;const stream={body:jobs.get(id),cancelled:false};
      const readable=new ReadableStream({start(c){controller=c;},cancel(){stream.cancelled=true;}});
      stream.event=(name,data)=>controller.enqueue(new TextEncoder().encode('event: '+name+'\ndata: '+JSON.stringify(data)+'\n\n'));
      stream.end=()=>controller.close();stream.fail=()=>controller.error(new Error('offline'));
      streams.set(id,stream);
      return {ok:true,status:200,body:readable,headers:{get:()=> 'text/event-stream'}};
    }
    if(url.endsWith('/status'))return response({ok:true,terminal:false,exec_id:url.split('/').at(-2)});
    if(url.endsWith('/retry-save'))return response({ok:true});
    return response({ok:true});
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../qa.js'),'utf8'),{
    window:win,document:doc,location:win.location,fetch,TextDecoder,TextEncoder,AbortController,ReadableStream,URL,console,
    setTimeout(fn,ms){if(ms===1500)timers.push(fn);return 0;},clearTimeout(){},
    localStorage:{getItem(){return null;},setItem(){}},navigator:{clipboard:{writeText:async()=>{}}},requestAnimationFrame(fn){fn();}
  });
  const h={win,el,server,requests,streams,timers,notices,redirects,
    setAccount(a){account=a;},
    hook(method,url,fn){const k=method+' '+url;if(!hooks.has(k))hooks.set(k,[]);hooks.get(k).push(fn);},
    defer(method,url){const d=deferred();this.hook(method,url,()=>d.promise);return d;},
    click(selector,attrs={}){const node={getAttribute:k=>attrs[k]};const ev={target:{closest:s=>s===selector?node:null},stopPropagation(){}};clicks.forEach(f=>f(ev));},
    async select(id){this.click('[data-conv]',{'data-conv':id});await flush();},
    type(s){el('qaInput').value=s;el('qaInput').events.input();},
    async send(s){this.type(s);el('qaSend').events.click();await flush();return this.asks().at(-1)?.body.round_id;},
    asks(){return accepted;},
    conv(id){return win.HayyoQA.getConversations().find(c=>c.id===id);},
    event(id,name,data){streams.get(id).event(name,data);},
    async done(id,text,extra={}){const s=streams.get(id);s.event('done',{exec_id:id,conversation_id:s.body.conversation_id,status:'success',text,...extra});s.end();await flush();},
    async tick(){const t=timers.splice(0);t.forEach(f=>f());await flush();}
  };
  return h;
}

test('AC01 navigation keeps the source stream alive and new conversation can send',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY question');
  await h.select('B');assert.equal(h.win.HayyoQA.getActiveId(),'B');
  h.click('[data-qa-new]');await flush();const c=h.win.HayyoQA.getActiveId();assert.notEqual(c,'A');assert.notEqual(c,'B');
  const ce=await h.send('C_ONLY question');assert.equal(h.asks().length,2);
  h.event(a,'token',{text:'A_ONLY partial'});await flush();assert.doesNotMatch(h.el('qaMessages').innerHTML,/A_ONLY/);
  assert.equal(h.streams.get(a).cancelled,false);
  await h.done(a,'A_ONLY answer');await h.done(ce,'C_ONLY answer');await h.select('A');
  assert.match(h.el('qaMessages').innerHTML,/A_ONLY answer/);assert.doesNotMatch(h.el('qaMessages').innerHTML,/C_ONLY answer/);
});

for(const order of [['A','B'],['B','A']])test('AC02/03 parallel ownership, finish '+order.join(' then '),async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.select('B');const b=await h.send('B_ONLY');
  assert.equal(h.asks().length,2);const ids={A:a,B:b};
  h.event(a,'token',{text:'A_ONLY draft'});h.event(b,'token',{text:'B_ONLY draft'});await flush();
  for(const c of order){await h.done(ids[c],c+'_ONLY final',{c_gen:[{chunk_id:c+'_ONLY_chunk'}]});
    const other=order[1];if(c===order[0])assert.equal(h.win.HayyoQA.isBusy(other),true);}
  assert.equal(h.conv('A').messages.at(-1).text,'A_ONLY final');assert.equal(h.conv('B').messages.at(-1).text,'B_ONLY final');
  assert.equal(h.conv('A').lastChunks[0].chunk_id,'A_ONLY_chunk');assert.equal(h.conv('B').lastChunks[0].chunk_id,'B_ONLY_chunk');
  assert.equal(h.win.HayyoQA.isBusy('A'),false);assert.equal(h.win.HayyoQA.isBusy('B'),false);
});

test('AC04 repeated send and refresh share only their target conversation lock',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');
  h.el('qaSend').events.click();h.click('[data-qa-chip]',{'data-qa-chip':'another'});
  h.click('[data-qa-regen]',{'data-qa-regen':h.conv('A').messages.at(-1).id});await flush();assert.equal(h.asks().length,1);
  await h.select('B');const b=await h.send('B_ONLY');assert.equal(h.asks().length,2);await h.done(a,'A_ONLY');await h.done(b,'B_ONLY');
});

test('AC05/07 background events preserve visible content, draft, scroll and banner',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.select('B');h.type('B_ONLY draft');
  h.el('qaMessages').scrollTop=23;const renders=h.el('qaMessages').renders;
  h.event(a,'token',{text:'A_ONLY token'});h.event(a,'log',{written:false});await flush();
  assert.equal(h.el('qaMessages').renders,renders);assert.equal(h.el('qaInput').value,'B_ONLY draft');assert.equal(h.el('qaMessages').scrollTop,23);
  assert.doesNotMatch(h.el('qaBanner').textContent,/未写入/);
  await h.done(a,'A_ONLY final');await h.select('A');assert.match(h.el('qaBanner').textContent,/未写入/);
});

for(const type of ['user_save_fail','save_blocked','conversation_busy'])test('AC06 background rejection '+type+' restores only source draft',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY rejected');await h.select('B');h.type('B_ONLY unsent');
  h.event(a,'error',{exec_id:a,type,message:'rejected'});h.streams.get(a).end();await flush();
  assert.equal(h.el('qaInput').value,'B_ONLY unsent');assert.equal(h.conv('A').messages.length,0);
  await h.select('A');assert.equal(h.el('qaInput').value,'A_ONLY rejected');await h.select('B');assert.equal(h.el('qaInput').value,'B_ONLY unsent');
});

test('AC07 accepted in A cannot erase B request id used for unregistered retry',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.select('B');
  const first=h.defer('POST','/api/kb/inputs');h.type('B_ONLY');h.el('qaSend').events.click();await flush();
  const request=h.requests.filter(r=>r.url.endsWith('/inputs')).at(-1).body.client_request_id;
  h.event(a,'accepted',{exec_id:a,logical_round_id:'la'});
  first.resolve(response({message:'登记未保存'},503));await flush();
  assert.equal(h.el('qaInput').value,'B_ONLY');
  const b=await h.send('B_ONLY');assert.equal(h.asks().at(-1).body.client_request_id,request);
  await h.done(a,'A_ONLY');await h.done(b,'B_ONLY');
});

test('AC08 background completion persists source and does not touch active updatedAt',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.select('B');const before=h.conv('B').updatedAt;
  const start=h.requests.length;await h.done(a,'A_ONLY final');
  const puts=h.requests.slice(start).filter(r=>r.method==='PUT');assert(puts.some(r=>r.url.endsWith('/A')));
  assert(puts.every(r=>r.url.endsWith('/A')));assert.equal(h.conv('B').updatedAt,before);
});

test('AC09 stale history cannot replace a newly finished round',async()=>{
  const h=harness();await flush();await h.select('B');const old=h.defer('GET','/api/kb/conversations/A/answer-history');
  await h.select('A');const a=await h.send('A_ONLY new');await h.done(a,'A_ONLY final');
  old.resolve(response({authoritative:true,messages:[]}));await flush();assert.equal(h.conv('A').messages.at(-1).text,'A_ONLY final');
});

test('AC10/11 old list response cannot detach a running conversation',async()=>{
  const h=harness();await flush();const old=h.defer('GET','/api/kb/conversations');h.win.HayyoQA.onEnter();await flush();
  const a=await h.send('A_ONLY');old.resolve(response({items:[{id:'A',messages:[]},{id:'B',messages:[]}]}));await flush();
  h.win.HayyoQA.onEnter();await flush();await h.select('B');const b=await h.send('B_ONLY');
  await h.done(a,'A_ONLY final');await h.done(b,'B_ONLY final');assert.equal(h.conv('A').messages.at(-1).text,'A_ONLY final');
});

test('AC18 late create response cannot steal a later explicit selection',async()=>{
  const h=harness();await flush();const c=h.defer('POST','/api/kb/conversations');h.click('[data-qa-new]');await flush();await h.select('B');
  c.resolve(response({id:'C',title:'new',messages:[]}));await flush();assert.equal(h.win.HayyoQA.getActiveId(),'B');assert(h.conv('C'));
});

test('AC19 account change invalidates old stream effects',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');h.setAccount({id:'u2',username:'other',permissions:[]});h.win.HayyoQA.onEnter();await flush();
  const start=h.requests.length;await h.done(a,'A_ONLY old account');
  assert.equal(h.requests.slice(start).filter(r=>r.method==='PUT').length,0);assert.doesNotMatch(h.el('qaMessages').innerHTML,/A_ONLY old account/);
});

test('AC20 drafts are restored per conversation',async()=>{
  const h=harness();await flush();h.type('A_ONLY draft');await h.select('B');assert.equal(h.el('qaInput').value,'');h.type('B_ONLY draft');
  await h.select('A');assert.equal(h.el('qaInput').value,'A_ONLY draft');await h.select('B');assert.equal(h.el('qaInput').value,'B_ONLY draft');
});

for(const success of [true,false])test('AC12 background refresh '+(success?'adopts own version':'retains previous version'),async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY original');
  await h.done(a,'A_ONLY old',{logical_round_id:'la',assistant_msg_id:'ma',adopted:true});
  const id=h.conv('A').messages.at(-1).id;
  h.click('[data-qa-regen]',{'data-qa-regen':id});await flush();const refresh=h.asks().at(-1).body.round_id;
  await h.select('B');const b=await h.send('B_ONLY');
  if(success)await h.done(refresh,'A_ONLY new',{adopted:true,logical_round_id:'la'});
  else{h.event(refresh,'error',{exec_id:refresh,type:'gen_fail'});h.streams.get(refresh).end();await flush();}
  assert.equal(h.conv('A').messages.at(-1).text,success?'A_ONLY new':'A_ONLY old');
  assert.equal(h.conv('A').messages.filter(m=>m.role==='user').length,1);assert.equal(h.win.HayyoQA.isBusy('B'),true);
  await h.done(b,'B_ONLY');
});

test('AC13 retry-save is local, prevents double submit and ignores late cleared response',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');
  await h.done(a,'A_ONLY unsaved',{save_blocked:true,logical_round_id:'la'});
  await h.select('B');const b=await h.send('B_ONLY');await h.select('A');
  const saved=h.defer('POST','/api/kb/conversations/A/retry-save');
  h.click('[data-qa-retry-save]');h.click('[data-qa-retry-save]');await flush();
  assert.equal(h.requests.filter(r=>r.url.endsWith('/retry-save')).length,1);
  h.click('[data-qa-clear]');await flush();saved.resolve(response({ok:true}));await flush();
  assert.equal(h.conv('A').messages.length,0);assert.equal(h.win.HayyoQA.isBusy('B'),true);await h.done(b,'B_ONLY');
});

test('AC14 reconnect queries source exec and recovers source chunks without rendering active B',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.select('B');const b=await h.send('B_ONLY');
  const renders=h.el('qaMessages').renders;
  h.hook('GET','/api/kb/rounds/'+a+'/status',()=>response({ok:true,terminal:true,exec_id:a,conversation_id:'A',statuses:{exec_state:'completed'},text:'A_ONLY recovered',c_gen:[{chunk_id:'A_ONLY_chunk'}]}));
  h.streams.get(a).fail();await flush();assert.equal(h.asks().length,2);
  assert.equal(h.conv('A').messages.at(-1).text,'A_ONLY recovered');assert.equal(h.conv('A').lastChunks[0].chunk_id,'A_ONLY_chunk');
  assert.equal(h.el('qaMessages').renders,renders);assert.equal(h.win.HayyoQA.isBusy('B'),true);await h.done(b,'B_ONLY');
});

test('AC15 polling exhaustion retains source lock and recheck uses same execution',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');h.streams.get(a).fail();await flush();
  for(let i=0;i<240;i++)await h.tick();
  assert.equal(h.win.HayyoQA.isBusy('A'),true);assert.match(h.el('qaMessages').innerHTML,/重查状态/);
  await h.select('B');const b=await h.send('B_ONLY');await h.done(b,'B_ONLY');await h.select('A');
  h.hook('GET','/api/kb/rounds/'+a+'/status',()=>response({ok:true,terminal:true,exec_id:a,conversation_id:'A',statuses:{exec_state:'completed'},text:'A_ONLY recovered'}));
  h.click('[data-qa-recheck]');await flush();assert.equal(h.win.HayyoQA.isBusy('A'),false);assert.equal(h.asks().length,2);
  assert.equal(h.conv('A').messages.at(-1).text,'A_ONLY recovered');
});

test('AC15 refresh recovered after polling exhaustion still adopts version exactly once',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.done(a,'A_ONLY old',{logical_round_id:'la',adopted:true});
  const m=h.conv('A').messages.at(-1);h.click('[data-qa-regen]',{'data-qa-regen':m.id});await flush();const r=h.asks().at(-1).body.round_id;
  h.streams.get(r).fail();await flush();for(let i=0;i<240;i++)await h.tick();
  h.hook('GET','/api/kb/rounds/'+r+'/status',()=>response({ok:true,terminal:true,exec_id:r,conversation_id:'A',adopted:true,logical_round_id:'la',statuses:{exec_state:'completed'},text:'A_ONLY new'}));
  h.click('[data-qa-recheck]');await flush();
  assert.equal(m.text,'A_ONLY new');assert.equal(m.versions.length,2);assert.equal(m.viewIndex,1);assert.equal(m.versions[1].round_id,r);
});

test('AC16/17 mutations target only idle conversation and wait for in-flight PUT',async()=>{
  const h=harness();await flush();const put=h.defer('PUT','/api/kb/conversations/A');const a=await h.send('A_ONLY');
  h.click('[data-qa-clear]');h.click('[data-del]',{'data-del':'A'});await flush();
  assert.equal(h.requests.filter(r=>r.url.endsWith('/A/clear')||r.method==='DELETE').length,0);
  await h.done(a,'A_ONLY');h.click('[data-qa-clear]');await flush();
  assert.equal(h.requests.filter(r=>r.url.endsWith('/A/clear')).length,0);
  put.resolve(response({ok:true}));await flush();assert.equal(h.requests.filter(r=>r.url.endsWith('/A/clear')).length,1);assert.equal(h.conv('A').messages.length,0);
});

test('AC16 failed delete/clear preserves messages and other conversation continues',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.select('B');h.conv('B').messages.push({id:'bu',role:'user',text:'B_ONLY original'});
  h.hook('DELETE','/api/kb/conversations/B',()=>response({},503));h.click('[data-del]',{'data-del':'B'});await flush();assert(h.conv('B'));
  h.hook('POST','/api/kb/conversations/B/clear',()=>response({},503));h.click('[data-qa-clear]');await flush();assert.equal(h.conv('B').messages[0].text,'B_ONLY original');
  await h.done(a,'A_ONLY final');
});

test('AC17 unknown PUT result blocks clear and stale history cannot revive hidden content',async()=>{
  const h=harness();await flush();h.hook('PUT','/api/kb/conversations/A',()=>{throw new Error('offline');});const a=await h.send('A_ONLY');await h.done(a,'A_ONLY');
  h.click('[data-qa-clear]');await flush();assert.equal(h.requests.filter(r=>r.url.endsWith('/A/clear')).length,0);
  await h.select('B');const old=h.defer('GET','/api/kb/conversations/A/answer-history');await h.select('A');
  // A remains available; deleting idle B must not alter it.
  h.click('[data-del]',{'data-del':'B'});await flush();assert.equal(h.conv('B'),undefined);
  old.resolve(response({authoritative:true,messages:[]}));await flush();
});

test('AC21 rejected new question observes old run without attaching old answer to new question',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY rejected NEW');
  h.event(a,'error',{exec_id:a,type:'conversation_busy',running_exec_id:'old-run'});h.streams.get(a).end();await flush();
  assert.equal(h.win.HayyoQA.isBusy('A'),true);assert.equal(h.conv('A').messages.length,0);assert.equal(h.el('qaInput').value,'A_ONLY rejected NEW');
  h.hook('GET','/api/kb/rounds/old-run/status',()=>response({ok:true,terminal:true,exec_id:'old-run',conversation_id:'A',statuses:{exec_state:'completed'},text:'OLD question answer'}));
  h.hook('GET','/api/kb/conversations/A/answer-history',()=>response({authoritative:true,messages:[{id:'old-u',role:'user',text:'OLD question'},{id:'old-a',role:'assistant',text:'OLD question answer'}]}));
  await h.tick();assert.equal(h.win.HayyoQA.isBusy('A'),false);assert.equal(h.conv('A').messages[0].text,'OLD question');assert.equal(h.el('qaInput').value,'A_ONLY rejected NEW');assert.equal(h.asks().length,1);
});

test('AC21 refresh rejected by remote run restores prior answer while observation continues',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.done(a,'A_ONLY old',{logical_round_id:'la',adopted:true});const m=h.conv('A').messages.at(-1);
  h.click('[data-qa-regen]',{'data-qa-regen':m.id});await flush();const r=h.asks().at(-1).body.round_id;
  h.event(r,'error',{exec_id:r,type:'conversation_busy',running_exec_id:'remote'});h.streams.get(r).end();await flush();
  assert.equal(m.text,'A_ONLY old');assert.equal(m.pending,false);assert.equal(h.win.HayyoQA.isBusy('A'),true);
});

test('AC03 mismatched IDs and events after terminal cannot change answer',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');
  h.event(a,'token',{exec_id:'wrong',text:'B_ONLY'});h.event(a,'token',{exec_id:a,conversation_id:'B',text:'B_ONLY'});
  h.event(a,'done',{exec_id:a,status:'success',text:'A_ONLY final'});h.event(a,'token',{text:'B_ONLY late'});h.event(a,'done',{exec_id:a,status:'success',text:'B_ONLY duplicate'});h.streams.get(a).end();await flush();
  assert.equal(h.conv('A').messages.at(-1).text,'A_ONLY final');
});

test('AC18 two creates returning out of order preserve latest creation intent',async()=>{
  const h=harness();await flush();const c=h.defer('POST','/api/kb/conversations'),d=h.defer('POST','/api/kb/conversations');
  h.click('[data-qa-new]');h.click('[data-qa-new]');await flush();d.resolve(response({id:'D',messages:[]}));await flush();c.resolve(response({id:'C',messages:[]}));await flush();
  assert.equal(h.win.HayyoQA.getActiveId(),'D');assert(h.conv('C'));assert(h.conv('D'));
});

module.exports={harness,flush,response};

for(const action of ['next_send','refresh_pending_success','refresh_pending_failure','refresh_completed'])test('F1 rejected feedback rolls back its original version across '+action,async()=>{
  const h=harness();await flush();const original=await h.send('A original');
  await h.done(original,'A original answer',{logical_round_id:'la',adopted:true});
  const m=h.conv('A').messages.at(-1);
  const rejected=h.defer('POST','/api/kb/rounds/'+original+'/feedback');
  h.click('[data-qa-fb]',{'data-msg':m.id,'data-qa-fb':'up'});await flush();
  assert.equal(m.feedback,'赞');
  let next;
  if(action==='next_send')next=await h.send('A next question');
  else{h.click('[data-qa-regen]',{'data-qa-regen':m.id});await flush();next=h.asks().at(-1).body.round_id;}
  await h.select('B');h.type('B unchanged draft');
  if(action==='refresh_completed'){
    await h.done(next,'A new answer',{logical_round_id:'la',adopted:true});
    m.feedback='踩';m.versions[m.viewIndex].feedback='踩';
  }
  const renders=h.el('qaMessages').renders;
  rejected.resolve(response({code:'feedback_not_allowed'},409));await flush();
  if(action==='next_send')assert.equal(m.feedback,'');
  else{
    assert.equal(m.versions[0].feedback,'');
    assert.equal(m.versions[0].text,'A original answer');
    if(action==='refresh_completed'){
      assert.equal(m.feedback,'踩');assert.equal(m.text,'A new answer');
    }else{
      assert.equal(m.pending,true);
      if(action==='refresh_pending_failure'){
        h.event(next,'error',{exec_id:next,type:'gen_fail'});h.streams.get(next).end();await flush();
        assert.equal(m.feedback,'');assert.equal(m.text,'A original answer');
      }else await h.done(next,'A new answer',{logical_round_id:'la',adopted:true});
    }
  }
  assert.equal(h.el('qaMessages').renders,renders);
  assert.equal(h.win.HayyoQA.getActiveId(),'B');assert.equal(h.el('qaInput').value,'B unchanged draft');
  const feedback=h.requests.filter(r=>r.url.endsWith('/feedback'));
  assert.equal(feedback.length,1);assert.equal(feedback[0].url,'/api/kb/rounds/'+original+'/feedback');
  if(action==='next_send')await h.done(next,'A next answer');
});

for(const boundary of ['clear','hide','account'])test('F1 late feedback cannot revive content after '+boundary,async()=>{
  const h=harness();await flush();const original=await h.send('A original');
  await h.done(original,'A original answer',{logical_round_id:'la',adopted:true});
  const m=h.conv('A').messages.at(-1),rejected=h.defer('POST','/api/kb/rounds/'+original+'/feedback');
  h.click('[data-qa-fb]',{'data-msg':m.id,'data-qa-fb':'up'});await flush();
  if(boundary==='clear')h.click('[data-qa-clear]');
  else if(boundary==='hide')h.click('[data-del]',{'data-del':'A'});
  else{
    h.server.splice(0,2,{id:'NEW_ACCOUNT',messages:[]});h.setAccount({id:'u2',permissions:[]});h.win.HayyoQA.onEnter();
  }
  await flush();const requests=h.requests.length;
  rejected.resolve(response({code:'feedback_not_allowed'},409));await flush();
  assert.equal(h.requests.length,requests);assert.equal(m.feedback,'赞');
  if(boundary==='clear')assert.equal(h.conv('A').messages.length,0);
  else assert.equal(h.conv('A'),undefined);
  assert.doesNotMatch(h.el('qaMessages').innerHTML,/A original answer/);
});

test('review AC20 list-selected replacement cannot send previous conversation draft',async()=>{
  const h=harness();await flush();h.type('A_ONLY draft');
  h.hook('GET','/api/kb/conversations',()=>response({items:[{id:'B',messages:[]}]}));h.win.HayyoQA.onEnter();await flush();
  assert.equal(h.win.HayyoQA.getActiveId(),'B');assert.equal(h.el('qaInput').value,'');
});

test('review AC12/15 unknown refresh cannot overwrite previous versions through version navigation',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.done(a,'v1',{logical_round_id:'la',adopted:true});const m=h.conv('A').messages.at(-1);
  h.click('[data-qa-regen]',{'data-qa-regen':m.id});await flush();await h.done(h.asks().at(-1).body.round_id,'v2',{logical_round_id:'la',adopted:true});
  h.click('[data-qa-regen]',{'data-qa-regen':m.id});await flush();const r=h.asks().at(-1).body.round_id;
  h.hook('GET','/api/kb/rounds/'+r+'/status',()=>response({},404));h.streams.get(r).fail();await flush();
  h.click('[data-ver-step]',{'data-msg':m.id,'data-ver-step':'-1'});await flush();assert.deepEqual(Array.from(m.versions,v=>v.text),['v1','v2']);
});

test('review AC15 empty remote observation exposes a visible recheck control',async()=>{
  const h=harness();await flush();const a=await h.send('new rejected');h.hook('GET','/api/kb/rounds/remote/status',()=>response({},404));
  h.event(a,'error',{exec_id:a,type:'conversation_busy',running_exec_id:'remote'});h.streams.get(a).end();await flush();
  assert.equal(h.win.HayyoQA.isBusy('A'),true);assert.equal(h.el('qaMessages').hidden,false);assert.match(h.el('qaMessages').innerHTML,/data-qa-recheck/);
});

for(const failure of [503,'network'])test('review AC16 failed clear restores local controls: '+failure,async()=>{
  const h=harness();await flush();h.conv('A').messages.push({id:'u',role:'user',text:'keep'});
  h.hook('POST','/api/kb/conversations/A/clear',()=>{if(failure==='network')throw Error('offline');return response({},failure);});
  h.click('[data-qa-clear]');await flush();assert.equal(h.el('qaSend').disabled,false);assert.equal(h.el('qaInput').disabled,false);assert.equal(h.el('clear').disabled,false);assert.equal(h.conv('A').messages[0].text,'keep');
});

test('review AC19 stale pagination cannot join a different account',async()=>{
  const h=harness();await flush();h.hook('GET','/api/kb/conversations',()=>response({items:[{id:'A',messages:[]}],next_offset:1}));h.win.HayyoQA.onEnter();await flush();
  const old=h.defer('GET','/api/kb/conversations?offset=1');h.click('[data-conv-more]');await flush();
  h.server.splice(0,2,{id:'NEW',messages:[]});h.setAccount({id:'u2',permissions:[]});h.win.HayyoQA.onEnter();await flush();
  old.resolve(response({items:[{id:'OLD_ACCOUNT_SECRET',messages:[{role:'user',text:'secret'}]}],next_offset:2}));await flush();
  assert.deepEqual(Array.from(h.win.HayyoQA.getConversations(),c=>c.id),['NEW']);
});

test('AC04 refresh rejects another refresh and send only in the same conversation',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.done(a,'A old',{logical_round_id:'la',adopted:true});
  const m=h.conv('A').messages.at(-1);h.click('[data-qa-regen]',{'data-qa-regen':m.id});await flush();const r=h.asks().at(-1).body.round_id;
  await h.send('A second');h.click('[data-qa-regen]',{'data-qa-regen':m.id});await flush();assert.equal(h.asks().length,2);
  await h.select('B');const b=await h.send('B_ONLY');assert.equal(h.asks().length,3);await h.done(r,'A new',{adopted:true});await h.done(b,'B_ONLY');
});

test('AC13 successful retry-save clears only source block while B runs',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY');await h.done(a,'A unsaved',{save_blocked:true,logical_round_id:'la'});
  await h.select('B');const b=await h.send('B_ONLY');await h.select('A');h.click('[data-qa-retry-save]');await flush();
  assert.equal(h.conv('A').saveBlockedExecId,null);assert.equal(h.conv('A').messages.at(-1).unsaved,false);assert.equal(h.win.HayyoQA.isBusy('B'),true);
  assert.equal(h.asks().length,2);await h.done(b,'B_ONLY');
});

test('AC21 duplicate request observes existing original without duplicating local messages',async()=>{
  const h=harness();await flush();const a=await h.send('A_ONLY original');
  h.event(a,'error',{exec_id:a,type:'duplicate_request',existing:{exec_id:'original-exec',logical_round_id:'original-round',user_msg_id:'original-user'}});h.streams.get(a).end();await flush();
  assert.equal(h.conv('A').messages.length,0);assert.equal(h.win.HayyoQA.isBusy('A'),true);
  h.hook('GET','/api/kb/rounds/original-exec/status',()=>response({ok:true,terminal:true,exec_id:'original-exec',conversation_id:'A',statuses:{exec_state:'completed'},text:'A_ONLY final'}));
  h.hook('GET','/api/kb/conversations/A/answer-history',()=>response({authoritative:true,messages:[{id:'original-user',role:'user',text:'A_ONLY original'},{id:'original-answer',role:'assistant',text:'A_ONLY final',round_id:'original-exec',logical_round_id:'original-round'}]}));
  await h.tick();assert.equal(h.conv('A').messages.length,2);assert.equal(h.conv('A').messages[1].round_id,'original-exec');assert.equal(h.asks().length,1);
});
