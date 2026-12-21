const test=require('node:test'),assert=require('node:assert/strict')
const {create,score}=require('../codex-chat/fingerprint')
test('Offline reference bank distinguishes inadequate inputs from a ranked fixture',async()=>{
 const request=create({},a=>a)
 const data=await request({action:'new'})
 assert.equal(data.prompts.length,3)
 assert.ok(data.models.length>10)
 const samples=data.prompts.map(p=>({expected_count:p.expected_count,text:'1, 2'}))
 assert.equal((await request({action:'score',samples})).decision,'unscorable')
 const ranked=await score([0,1,2].map(n=>({expected_count:300,text:Array.from({length:300},(_,i)=>[17,283,49,193,321,74,116,217,51,308,144,89][(i+n)%12]+(i*17%11)).join(',')})))
 assert.equal(ranked.decision,'scored')
 assert.equal(ranked.top.length,5)
})
test('Probe is isolated, rejects injected prompts and disabled models, handles cancellation',async t=>{
 let calls=0,release
 const waiting=new Promise(resolve=>{release=resolve})
 const server=require('node:http').createServer(async(req,res)=>{
  let raw=''
  for await(const chunk of req)raw+=chunk
  calls++
  assert.equal(req.headers.authorization,'Bearer fixture')
  assert.equal(req.url,'/v1/chat/completions')
  const data=JSON.parse(raw)
  assert.deepEqual(Object.keys(data),['model','stream','messages'])
  assert.equal(data.messages.length,1)
  if(calls===2){release();return}
  res.end(JSON.stringify({model:'fixture',choices:[{message:{content:'17, 33'}}]}))
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>{server.closeAllConnections();server.close()})
 const request=create({list:async()=>[{id:'saved',base:'http://127.0.0.1:'+server.address().port+'/v1',models:['x','y'],disabled:['y']}],key:async()=>'fixture'},a=>a)
 const m={action:'sample',provider:'saved',session:'test',model:'x',prompt:(await request({action:'new'})).prompts[0].prompt}
 await assert.rejects(request({...m,prompt:'other'}))
 await assert.rejects(request({...m,model:'y'}))
 assert.deepEqual(await request(m),{text:'17, 33',reported:'fixture'})
 const canceled=assert.rejects(request(m))
 await waiting
 await request({action:'cancel',session:'test'})
 await canceled
 assert.equal(calls,2)
})
