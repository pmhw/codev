const test=require('node:test'),assert=require('node:assert/strict')
const grants=require('../codex-chat/codex-grants')
const path=require('node:path')
function fixture(){
 const values=new Map(),cards=[],choices=[]
 const v={Uri:{file:x=>x},workspace:{isTrusted:true,getWorkspaceFolder:()=>({uri:{scheme:'file',fsPath:process.cwd()}})}}
 const state={get:k=>values.get(k),update:async(k,val)=>values.set(k,val)}
 const create=()=>grants(v,state,async(a,r,signal)=>{
  cards.push(r)
  const c=choices.shift()
  if(c==='wait')return new Promise(resolve=>signal.addEventListener('abort',()=>resolve(false)))
  return c
 })
 let g=create()
 const tab={turn:'t'},reset=()=>tab.writer={project:process.cwd(),ownedId:'chat',cancel:new AbortController()}
 reset()
 const op=(params={},file=false)=>g.review(()=>tab,tab.writer,{threadId:'chat',turnId:'t',command:'echo hi',...params},file)
 return {cards,choices,tab,op,v,reset,reload(){g=create();reset()},manage:()=>g.manage(tab,tab.writer.project)}
}
test('parallel approvals share a single task decision, not the following turn',async()=>{
 const f=fixture()
 f.choices.push('task','deny')
 assert.deepEqual(await Promise.all([f.op(),f.op({},true),f.op()]),[true,true,true])
 assert.equal(f.cards.length,1)
 f.reset();assert.equal(await f.op(),false)
})
test('project grant survives a reload and can be revoked',async()=>{
 const f=fixture()
 f.choices.push('full','ask','deny')
 assert.ok(await f.op())
 f.reload();assert.ok(await f.op({},true));assert.equal(f.cards.length,1)
 await f.manage();assert.equal(f.cards[1].mode,'full')
 assert.equal(await f.op(),false)
})
test('project selection, read-only, special requests and untrusted workspaces are isolated',async()=>{
 const f=fixture()
 f.choices.push('full')
 await f.manage()
 assert.ok(await f.op())
 assert.equal(await f.op({cwd:path.resolve('..')}),false)
 assert.ok(await f.op({files:['codex-chat/new-file.js']},true))
 assert.equal(await f.op({files:['../other/new-file.js']},true),false)
 assert.equal(await f.op({grantRoot:path.resolve('..')},true),false)
 assert.equal(await f.op({networkApprovalContext:{host:'example.com'}}),false)
 assert.equal(await f.op({additionalPermissions:{network:{enabled:true}}}),false)
 f.tab.writer.readOnly=true;assert.equal(await f.op(),false)
 f.reset();f.tab.writer.project=__dirname;assert.equal(await f.op(),false)
 f.reset();f.v.workspace.isTrusted=false;assert.equal(await f.op(),false)
})
test('cancellation clears pending and queued reviews and rejects stale writers',async()=>{
 const f=fixture()
 f.choices.push('wait','full')
 const first=f.op(),second=f.op()
 await new Promise(resolve=>setImmediate(resolve))
 f.tab.writer.stopping=true;f.tab.writer.cancel.abort()
 assert.deepEqual(await Promise.all([first,second]),[false,false])
 f.reset()
 assert.equal(await f.op({threadId:'wrong'}),false)
 assert.equal(await f.op({turnId:'wrong'}),false)
 assert.equal(f.cards.length,1)
})
test('allow once does not persist, and reset invalidates a task grant',async()=>{
 const f=fixture()
 f.choices.push('once','task','ask','deny')
 assert.ok(await f.op());assert.ok(await f.op());assert.equal(f.cards.length,2)
 await f.manage();assert.equal(f.cards[2].mode,'task')
 assert.equal(await f.op(),false)
})
