const test=require('node:test'),assert=require('node:assert/strict')
const queue=require('../codex-chat/turn-queue')
const tick=()=>new Promise(r=>setImmediate(r))
function setup(request=async()=>({turnId:'t'}),start){
 const writer={request},owner={id:'thread',turn:'t',writer,attached:[]}
 const sent=[],restored=[],done=[],received=[]
 let q
 q=queue({owner,writer,tr:(_,en)=>en,update(){},accepted(){},cancel(){},
  next:async entry=>{sent.push(entry.text);if(start)await start();return {id:'t'+sent.length,flush(){}}},
  append:e=>received.push(e),restore:items=>restored.push(...items.map(i=>i.text)),finish:e=>{done.push(e);q.dispose()}})
 return {q,owner,sent,restored,done,received,send:(mode,text)=>q.submit({turn:owner.turn,id:owner.id,text,mode}),complete:(status='completed')=>q.complete({id:owner.turn,status})}
}
test('Codex queues in order, removes one waiting item and keeps attachment snapshots',async()=>{
 const s=setup()
 s.owner.attached.push({input:{type:'image',url:'test'}})
 for(const x of ['a','b','c'])await s.send('queue',x)
 s.q.remove(s.q.snapshot().items[1].id)
 assert.equal(s.owner.attached.length,0)
 s.complete();await tick()
 assert.equal(s.received[0].input[1].url,'test')
 s.complete();await tick();s.complete()
 assert.deepEqual(s.sent,['a','c']);assert.deepEqual(s.restored,[]);assert.equal(s.done.length,1)
})
test('Steer is bound to the active turn even when completion precedes acknowledgement',async()=>{
 const s=setup(async(k,p)=>{
  assert.equal(k,'turn/steer');assert.equal(p.expectedTurnId,'t');assert.equal(p.threadId,'thread')
  s.complete();return {turnId:'t'}
 })
 await s.send('queue','after');await s.send('steer','now');await tick()
 assert.deepEqual(s.received.map(x=>x.text),['now','after'])
 assert.deepEqual(s.sent,['after'])
})
test('Priority waits for interruption then runs before older queued prompts',async()=>{
 const s=setup(async(k,p)=>{assert.equal(k,'turn/interrupt');assert.equal(p.turnId,'t');s.complete('interrupted')})
 await s.send('queue','later');await s.send('latest','first');await tick()
 assert.deepEqual(s.sent,['first'])
 s.complete();await tick();assert.deepEqual(s.sent,['first','later'])
})
test('Manual stop and failed queued start return outstanding drafts without replay',async()=>{
 for(const stop of [true,false]){
  const s=setup(undefined,async()=>{throw Error('transport')})
  await s.send('queue','a');await s.send('queue','b')
  if(stop)s.q.stop()
  s.complete(stop?'interrupted':'completed');await tick()
  assert.deepEqual(s.restored,['a','b']);assert.equal(s.sent.length,stop?0:1)
 }
})
test('Reject stale targets, do not fall back to automatic sending on steer failure',async()=>{
 const s=setup(async()=>{throw Error('unavailable')})
 await assert.rejects(s.send('steer','guide'),/unavailable/)
 await assert.rejects(s.q.submit({id:'other',turn:'t',text:'wrong',mode:'queue'}),/changed/)
 assert.equal(s.q.snapshot().items.length,0)
 assert.deepEqual(s.sent,[])
})
