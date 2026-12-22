const {test}=require('node:test'),assert=require('node:assert/strict')
const {standby,stamp,completed,reuse}=require('../codex-chat/writer-standby')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')

test('standby is unbound until taken, single use and expires without interrupting an active writer',async()=>{
 const started=[]
 class Fake{
  constructor(notify,approve){Object.assign(this,{notify,approve,ready:Promise.resolve()});started.push(this)}
  dispose(){this.closed=true}
 }
 const pool=standby(Fake,20)
 pool.prepare();pool.prepare()
 assert.equal(started.length,1)
 assert.deepEqual(started[0].approve(),{decision:'decline'})
 const notices=[]
 const w=pool.take(n=>notices.push(n),()=>({decision:'accept'}))
 assert.equal(w,started[0]);w.notify('one')
 const second=pool.take(n=>notices.push(n))
 assert.notEqual(second,w)
 second.notify('two')
 assert.deepEqual(notices,['one','two'])
 assert.equal(w.approve().decision,'accept')
 pool.prepare()
 await new Promise(resolve=>setTimeout(resolve,45))
 assert.equal(started[2].closed,true)
 assert.ok(!w.closed&&!second.closed)
 pool.discard()
})
test('completed head cache rejects different, expired, interrupted and externally changed sessions',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'codev-head-')),file=path.join(dir,'thread')
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 fs.writeFileSync(file,'1')
 const thread={id:'a',path:file,turns:[{id:'turn',status:'completed',items:['private']}]}
 const prior=stamp(file),snapshot=completed(thread,prior)
 assert.equal(reuse(snapshot,'a').turns[0].id,'turn')
 assert.equal(reuse(snapshot,'a').turns[0].items,undefined)
 assert.equal(reuse(snapshot,'b'),undefined)
 assert.equal(reuse({...snapshot,expires:0},'a'),undefined)
 fs.appendFileSync(file,'2')
 assert.equal(reuse(snapshot,'a'),undefined)
 assert.equal(completed(thread,prior),undefined)
 thread.turns[0].status='interrupted'
 assert.equal(completed(thread,stamp(file)),undefined)
})
