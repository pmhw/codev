const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http')
const {execute,secretId,endpoint,normalize}=require('../codex-chat/team-engine')
async function server(t,respond){
 const calls=[]
 const app=http.createServer(async(req,res)=>{
  let body=''
  for await(const chunk of req)body+=chunk
  const data=JSON.parse(body)
  calls.push({...data,url:req.url,key:req.headers.authorization})
  const msg=respond(data)
  if(!msg)return
  res.writeHead(200,{'Content-Type':'application/json'})
  res.end(JSON.stringify({choices:[{message:{role:'assistant',...msg}}]}))
 })
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
 t.after(()=>{app.closeAllConnections();app.close()})
 return {calls,base:'http://127.0.0.1:'+app.address().port+'/v1'}
}
const agent=(base,id,tools=[])=>({id,base,model:id,role:id,task:'work '+id,tools})
const io=()=>({key:async a=>'test-'+a.id,signal:new AbortController().signal,event:()=>{},review:async()=>({})})
const request=name=>({tool_calls:[{type:'function',id:'c1',function:{name,arguments:'{}'}}]})
test('Three roles, tools, scoped credentials and shared output',async t=>{
 const {base,calls}=await server(t,d=>d.tools&&d.messages.length===2?request('selection'):{content:d.model+' done'})
 const registry={selection:{spec:{description:'read selected text'},run:()=> 'selected text'}}
 const plan=[agent(base,'plan'),agent(base,'code',['selection']),agent(base,'review')]
 const steps=await execute(plan,registry,'task','last result',io())
 assert.equal(steps.length,3)
 assert.deepEqual(calls.map(x=>x.model),['plan','code','code','review'])
 assert.equal(calls[0].tools,undefined)
 assert.equal(calls[1].key,'Bearer test-code')
 assert.equal(calls[2].messages.at(-1).content,'selected text')
 assert.equal(calls[3].url,'/v1/chat/completions')
 assert.match(calls[3].messages[1].content,/code done/)
 assert.match(calls[3].messages[1].content,/last result/)
 assert.match(calls[3].messages[0].content,/work review/)
 assert.doesNotMatch(JSON.stringify(steps),/test-code/)
})
test('Unknown tool call cannot run',async t=>{
 const {base}=await server(t,()=>request('other'))
 let touched=false
 await assert.rejects(execute([agent(base,'a')],{other:{run:()=>{touched=true}}},'task',null,io()),/not granted/)
 assert(!touched)
})
test('Manual revision returns to predecessor and respects disabled agents',async t=>{
 const {base,calls}=await server(t,()=>({content:'ok'}))
 let n=0
 const plan=[agent(base,'build'),{...agent(base,'skip'),enabled:false},{...agent(base,'check'),review:true}]
 await execute(plan,{},'task',null,{...io(),review:async()=>++n===1?{feedback:'revise this'}:{}})
 assert.deepEqual(calls.map(x=>x.model),['build','check','build','check'])
 assert.match(calls[2].messages[1].content,/revise this/)
})
test('Cancellation aborts active call and stops workflow',async t=>{
 const {base,calls}=await server(t,()=>null)
 const ac=new AbortController()
 const task=execute([agent(base,'a'),agent(base,'b')],{},'task',null,{...io(),signal:ac.signal})
 setTimeout(()=>ac.abort(),80)
 await assert.rejects(task,{name:'AbortError'})
 assert(calls.length<=1)
})
test('Key isolation and URL validation',()=>{
 assert.throws(()=>endpoint('http://example.org/v1'))
 assert.throws(()=>endpoint('https://example.org/v1?token=xxx'))
 assert.notEqual(secretId('agent','https://one.example'),secretId('agent','https://two.example'))
 assert.notEqual(secretId('agent','https://one.example'),secretId('other','https://one.example'))
 assert.throws(()=>normalize([agent('','a'),agent('','a')],{}))
})
test('Migrate prior keys and reuse provider after role deletion and restart',async()=>{
 const state=new Map(),secrets=new Map()
 const ctx={globalState:{get:(k,d)=>state.get(k)||d,update:(k,v)=>state.set(k,v)},secrets:{get:k=>secrets.get(k),store:(k,v)=>secrets.set(k,v),delete:k=>secrets.delete(k)}}
 const catalog=require('../codex-chat/team-library')
 const base='https://example.com/v1',a=agent(base,'original')
 secrets.set(secretId(a.id,base),'example')
 await catalog(ctx).bind([a])
 await catalog(ctx).bind([])
 const b=agent(base,'new')
 await catalog(ctx).bind([b])
 assert.equal(await catalog(ctx).key(b),'example')
 assert.deepEqual((await catalog(ctx).list())[0].models,['original','new'])
 assert.equal(await catalog(ctx).key({...b,base:'https://other.example/v1'}),undefined)
 assert(!JSON.stringify(await catalog(ctx).list()).includes('"example"'))
})
test('Codex and API roles can hand off in one workflow without sharing keys',async t=>{
 const {base,calls}=await server(t,()=>({content:'API output'}))
 const a={...agent('','native'),source:'codex'},b=agent(base,'custom')
 const keys=[]
 const result=await execute([a,b,{...a,id:'last'}],{},'Build',null,{...io(),key:async a=>{keys.push(a.id);return 'test'},codex:async (a,m)=>{
  if(a.id==='last')assert.match(m[1].content,/API output/)
  return 'native output'
 }})
 assert.deepEqual(keys,['custom'])
 assert.match(calls[0].messages[1].content,/native output/)
 assert.equal(result.length,3)
})
test('Native requests use an ephemeral thread and allow only assigned plugins',async()=>{
 const {runCodex}=require('../codex-chat/team-codex')
 const {EventEmitter}=require('events')
 let disposed=false
 class Mock{
  child=new EventEmitter()
  constructor(notify,tool){this.notify=notify;this.tool=tool}
  async request(k,p){
   if(k==='thread/start'){
    assert.equal(p.ephemeral,true);assert.equal(p.model,'native')
    assert.deepEqual(p.dynamicTools.map(x=>x.name),['codev_selection'])
    return {model:p.model,thread:{id:'t'}}
   }
   assert.equal(k,'turn/start')
   const denied=await this.tool('item/tool/call',{threadId:'t',tool:'codev_unknown'})
   assert.equal(denied.success,false)
   const ok=await this.tool('item/tool/call',{threadId:'t',tool:'codev_selection'})
   assert.equal(ok.contentItems[0].text,'read')
   this.notify('item/completed',{threadId:'t',item:{type:'agentMessage',id:'final',text:'done'}})
   this.notify('turn/completed',{threadId:'t',turn:{status:'completed',items:[]}})
   return {turn:{id:'turn'}}
  }
  dispose(){disposed=true}
 }
 assert.equal(await runCodex(agent('','native',['selection']),[{content:'role'},{content:'goal'}],{selection:{spec:{description:'selection',parameters:{}},run:()=> 'read'}},io(),false,Mock),'done')
 assert(disposed)
})
test('Workflow retries model failure and obeys node context policy',async t=>{
 let attempts=0
 const {base,calls}=await server(t,req=>{
  if(req.model==='first'&&++attempts===1)return {content:''}
  return {content:req.model+' result'}
 })
 const events=[]
 let checkpoints=0
 const steps=await execute([
  {...agent(base,'first'),retry:true,system:'Use plain language'},
  {...agent(base,'second'),contextMode:'none',outputRule:'Return Markdown'}
 ],{},'Build a report','old memory',{...io(),event:e=>events.push(e),checkpoint:async()=>{checkpoints++}})
 assert.deepEqual(calls.map(c=>c.model),['first','first','second'])
 assert(events.some(e=>e.type==='retry'))
 assert.deepEqual(events.filter(e=>e.type==='start').map(e=>e.sources),[[],[]])
 assert.match(calls[0].messages[0].content,/Use plain language/)
 assert.match(calls[2].messages[0].content,/Return Markdown/)
 assert.doesNotMatch(calls[2].messages[1].content,/first result|old memory/)
 assert.equal(steps[1].text,'second result')
 assert.equal(checkpoints,4)
})
test('Explicit graph delivers only ancestor outputs and joins multiple inputs',async t=>{
 const {base,calls}=await server(t,d=>({content:d.model+' result'}))
 const nodes=[
  {...agent(base,'join'),after:['left','right']},
  {...agent(base,'left'),after:['root']},
  {...agent(base,'independent'),after:[]},
  {...agent(base,'root'),after:[]},
  {...agent(base,'right'),after:['root']}
 ]
 const starts=[]
 const steps=await execute(nodes,{},'task',null,{...io(),event:e=>{if(e.type==='start')starts.push(e)}})
 assert.equal(steps.at(-1).id,'join')
 const context=name=>JSON.parse(calls.find(x=>x.model===name).messages[1].content).team.map(x=>x.role)
 for(const start of starts)assert.deepEqual(start.sources,context(start.model))
 assert.deepEqual(context('left'),['root'])
 assert.deepEqual(context('right'),['root'])
 assert.deepEqual(context('join'),['root','left','right'])
 nodes[3].after=['join']
 await assert.rejects(execute(nodes,{},'task',null,io()),/cycle/)
 assert.equal(calls.length,5)
})
test('Workflow source reads are scoped, reviewed once and visible in real API tool messages',async t=>{
 const flow=require('../codex-chat/workflow-chat')
 const {base,calls}=await server(t,d=>{
  if(d.messages.length>2)return {content:'inspected'}
  const result=request('read_project')
  result.tool_calls[0].function.arguments=JSON.stringify({path:'teams.test.cjs'})
  return result
 })
 const agents=[agent(base,'one',['files']),agent(base,'two',['files'])].map(a=>({...a,enabled:true}))
 const tools={files:{spec:{description:'list'},run:()=> 'teams.test.cjs'}}
 const events=[],ws={isTrusted:true}
 let approvals=0
 flow.projectTools({tools,agents,root:__dirname,ws,event:e=>events.push(e),approve:()=>{approvals++;return true}})
 await execute(agents,tools,'inspect',null,{...io(),project:'Fixture'})
 assert.equal(approvals,1)
 assert.equal(JSON.parse(calls[0].messages[1].content).projectFiles,'teams.test.cjs')
 assert.match(calls[1].messages.at(-1).content,/Three roles, tools/)
 assert.equal(events[0].name,'✓ teams.test.cjs')
 const read=p=>tools.read_project.run({path:p},io().signal)
 assert.match(await read('../codex-chat/index.js'),/Restricted/)
 assert.match(await read('.env.js'),/Restricted/)
 ws.isTrusted=false
 assert.match(await read('teams.test.cjs'),/Restricted/)
})
test('Workflow local turns survive refresh and roster excludes disabled roles and credentials',()=>{
 const {merge,describe}=require('../codex-chat/workflow-chat')
 const chat=[{itemId:'one'},{itemId:'two'}],local={flowAt:'one',text:'local'}
 assert.deepEqual(merge(chat,[chat[0],local]),[chat[0],local,chat[1]])
 const info=describe({agents:[{role:'a',enabled:true,model:'model',secret:'private'},{role:'hidden',enabled:false}]})
 assert.deepEqual(info.members,[{role:'a',model:'model',source:'API'}])
})


function reads(paths){
 return {tool_calls:paths.map((path,i)=>({id:'read'+i,type:'function',function:{name:'read_project',arguments:JSON.stringify({path})}}))}
}
test('Stage 3 of 4 handles a large DeepSeek read batch and hands results to stage 4',async t=>{
 const names=['Tickets.tsx','Updates.tsx','ReleaseFlowPanel.tsx','Layout.tsx','styles.css','roles.ts','routes.ts','ops.ts']
 const {base,calls}=await server(t,d=>d.model==='deepseek-flash'&&d.messages.length===2?reads(names):{content:d.model+' done'})
 const seen=[]
 const steps=await execute([agent(base,'one'),agent(base,'two'),agent(base,'deepseek-flash',['read_project']),agent(base,'four')],{read_project:{spec:{},run:({path})=>{seen.push(path);return path}}},'check',null,io())
 assert.deepEqual(seen,names)
 assert.equal(steps.length,4)
 assert.deepEqual(calls[3].messages.filter(x=>x.role==='tool').map(x=>x.tool_call_id),names.map((_,i)=>'read'+i))
 assert.match(calls.at(-1).messages[1].content,/deepseek-flash done/)
})
test('Repeated source requests finalize without repeating the read or losing the next node',async t=>{
 const {base,calls}=await server(t,d=>d.tools?reads(['Tickets.tsx']):{content:'scope verified'})
 let count=0
 const steps=await execute([agent(base,'review',['read_project']),agent(base,'final')],{read_project:{spec:{},run:()=>{count++;return 'render evidence'}}},'task',null,io())
 assert.equal(count,1)
 assert.equal(steps.length,2)
 assert.equal(calls.length,5)
 assert.equal(calls[3].tools,undefined)
 assert.match(JSON.stringify(calls[3].messages),/render evidence/)
 assert.match(calls[4].messages[1].content,/scope verified/)
})
test('At the round boundary one tool-free request returns the final assessment',async t=>{
 let n=0
 const {base,calls}=await server(t,d=>d.tools?reads([String(++n)+'.tsx']):{content:'partial review'})
 const result=await execute([agent(base,'review',['read_project'])],{read_project:{spec:{},run:()=> 'evidence'}},'task',null,io())
 assert.equal(n,16)
 assert.equal(calls.at(-1).tools,undefined)
 assert.match(result[0].text,/Partial review.*Tool rounds completed[\s\S]*partial review/)
})

test('API timeout is per request, not accumulated across model and tool turns',async t=>{
 const {base}=await server(t,d=>d.messages.length===2?request('files'):{content:'complete'})
 const tools={files:{spec:{description:'project index'},run:async()=>{await new Promise(resolve=>setTimeout(resolve,5100));return 'Updates.tsx'}}}
 const steps=await execute([{...agent(base,'developer',['files']),timeout:5}],tools,'check',null,io())
 assert.equal(steps[0].text,'complete')
})
