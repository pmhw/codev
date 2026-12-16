'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {intent,create}=require('../codex-chat/workflow-policy')
const engine=require('../codex-chat/team-engine')
const native=require('../codex-chat/team-codex')
const profile={id:'dev',source:'codex',role:'开发工程师',model:'fixture',task:'Implement',enabled:true,tools:['files','propose']}
const t=x=>x
test('explicit read-only instructions win over development mode',()=>{
 assert.equal(intent('只分析，不要修改代码','autoDev'),'analysis')
 assert.equal(intent('我让改的是云更新面板 工单界面交互逻辑与呈现 细节打磨'),'develop')
 assert.equal(intent('先给我重构方案'),'plan')
 const a={...profile,tools:['propose','edit_project','read_project']}
 create('只分析',{intent:'develop'},[a],{},'',t)
 assert.deepEqual(a.tools,['read_project'])
})
test('review-only developer cannot deliver or reach QA, retries bounded, denial is final',async()=>{
 for(const denied of [false,true]){
  const dev={...profile,tools:['edit_project']},qa={...profile,id:'qa',tools:[]}
  const tools={edit_project:{}},signal=new AbortController().signal
  let calls=0,asks=0
  const policy=create('重构',{ask:async()=>{asks++;return {text:'保留排序'}}},[dev,qa],tools,'',t)
  if(denied)policy.denied.add(dev.id)
  const steps=await engine.execute([dev,qa],tools,'重构',null,{policy,signal,event:()=>{},codex:async a=>{assert.equal(a.id,'dev');calls++;return '只有建议'}})
  assert.equal(calls,denied?1:3)
  assert.equal(asks,denied?0:1)
  assert.equal(steps.length,0)
  assert.ok(policy.blocked)
 }
})
test('workflow retries then applies an approved real change and runs an approved package test',async ctx=>{
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-workflow-')))
 ctx.after(()=>fs.rmSync(root,{force:true,recursive:true}))
 const file=path.join(root,'check.js')
 let text='process.exit(1)'
 fs.writeFileSync(file,text)
 fs.writeFileSync(path.join(root,'package.json'),JSON.stringify({scripts:{test:'node check.js'}}))
 const noop=()=>{},uri={fsPath:file,scheme:'file'}
 const doc={version:1,getText:()=>text,uri,positionAt:x=>x,save:async()=>{doc.version++;fs.writeFileSync(file,text);return true}}
 const ws={isTrusted:true,registerTextDocumentContentProvider:noop,onDidCloseTextDocument:noop,getWorkspaceFolder:()=>({uri:{scheme:'file'}}),findFiles:async()=>[uri],openTextDocument:async()=>doc,applyEdit:async e=>{text=text.slice(0,e.range.start)+e.after+text.slice(e.range.end);return true}}
 const v={workspace:ws,env:{language:'zh'},commands:{registerCommand:noop},window:{activeTextEditor:{document:doc,selection:{isEmpty:true}},onDidChangeActiveTextEditor:noop,onDidChangeTextEditorSelection:noop,registerWebviewPanelSerializer:noop},languages:{getDiagnostics:()=>[]},Uri:{file:x=>x},RelativePattern:class{},EndOfLine:{CRLF:2},Range:class{constructor(start,end){Object.assign(this,{start,end})}},WorkspaceEdit:class{replace(uri,range,after){Object.assign(this,{range,after})}}}
 const team=require('../codex-chat/team')(v,{subscriptions:[],globalState:{get:()=>[{id:'demo',agents:[profile,{...profile,id:'qa',role:'测试工程师',tools:['files','diagnostics']}]}]},workspaceState:{get:(k,d)=>d,update:noop}})
 let calls=0
 const decisions=[]
 ctx.mock.method(native,'runCodex',async(a,messages,tools,io)=>{
  calls++
  if(a.id==='qa'){
   assert.match(messages[1].content,/已修改/)
   assert.ok(doc.version>1)
   if(calls===5)doc.isClosed=true
   assert.equal(JSON.parse(await tools.diagnostics.run({},io.signal,a)).path,'check.js')
   return calls===3?'修正边界条件\nCODEV_REVIEW: DEV | check.js needs explicit success':'已复核\nCODEV_REVIEW: PASS'
  }
  if(calls===1)return '只完成了审查'
  assert.match(messages[1].content,calls===2?/Implement the complete/:/needs explicit success/)
  const args=calls===4?{path:'check.js',before:'exit(0)',after:'exit(0);'}:{path:'check.js',before:'exit(1)',after:'exit(0)'}
  await tools.read_project.run(args,io.signal,a)
  assert.match(await tools.edit_project.run(args,io.signal,a),/已保存/)
  return '已修改'
 })
 const result=await team.runWorkflow('demo','修复代码',{signal:new AbortController().signal,cwd:root,event:noop,begin:noop,ask:async card=>{
  if(card.decision&&!card.command){decisions.push('route');return {index:0}}
  decisions.push(card.command?'command':card.before?'write':'read')
  return card.command?{index:0}:'once'
 }})
 assert.equal(calls,5)
 assert.equal(result.cycles,1)
 assert.deepEqual(decisions,['read','write','command','read','route','read','write','command','read'])
 assert.deepEqual(result.files,['check.js'])
 assert.match(result.verification,/通过/)
 assert.equal(fs.readFileSync(file,'utf8'),'process.exit(0);')
})
test('autonomous choices do not grant shell access, failed checks can return for one repair',async()=>{
 const agent={...profile,tools:['edit_project']},tools={},signal=new AbortController().signal
 const policy=create('改造',{intent:'autoDev',event:()=>{},ask:async card=>{assert.ok(card.question.includes('验证未通过'));return {index:0}}},[agent],tools,'',t)
 assert.match(await tools.ask_decision.run({question:'排序',recommended:'更新时间',alternative:'创建时间'},signal,agent),/更新时间/)
 policy.saved(agent,'test.js','old','new')
 policy.verify=async()=>({failed:true,message:'npm test failed'})
 assert.ok((await policy.check(agent,'',signal)).retry)
 assert.ok((await policy.check(agent,'',signal)).stop)
 policy.saved(agent,'test.js','new','old')
 assert.equal(policy.changed.size,0)
})
test('skipping verification runs nothing even when the workspace is trusted',async ctx=>{
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-skip-')))
 ctx.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 fs.writeFileSync(path.join(root,'package.json'),JSON.stringify({scripts:{test:'node check.js'}}))
 let calls=0
 await require('../codex-chat/workflow-verify').verify(root,[path.join(root,'check.js')],{signal:new AbortController().signal,ask:async card=>{assert.equal(card.command,true);return {index:1}}},{isTrusted:true},t,async()=>{calls++})
 assert.equal(calls,0)
})
const loop=require('../codex-chat/workflow-loop')
test('follow-ups retain the original goal and both ends of the design, isolate changed recipients',async()=>{
 const user={type:'user',flowAt:'',text:'工单交互',audience:'A',taskMode:'develop'}
 const rows=[user,{type:'teamOutput',text:'验收目标'+'x'.repeat(9000)+'失败重试',role:'架构师'}]
 const memory=await loop.recall('继续前边设计的md帮我实现开发',rows,'A',{},t)
 assert.match(memory.outputs[0].output,/^验收目标.*失败重试$/s)
 assert.equal(create('继续',{memory},[{...profile,tools:['edit_project']}],{},'',t).develop,true)
 assert.equal(await loop.recall('继续',rows,'B',{signal:new AbortController().signal,ask:async()=>({index:1})},t),undefined)
 assert.equal(await loop.recall('另外一个任务',rows,'A',{},t),undefined)
 assert.equal(intent('按测试工程师建议修改'),'develop')
})
test('architecture correction replays only linked nodes; repeated rejection stops after two rounds',async()=>{
 const agent=(id,role,after,tools=[])=>({...profile,id,role,after,tools})
 const agents=[agent('arch','架构师',[]),agent('side','独立设计',[]),agent('dev','开发',['arch'],['edit_project']),agent('qa','测试工程师',['dev'])]
 const tools={edit_project:{}},signal=new AbortController().signal,order=[]
 const policy=create('改造',{intent:'autoDev'},agents,tools,'',t)
 let saved=0
 await engine.execute(agents,tools,'改造',null,{policy,signal,event:()=>{},codex:async(a,m)=>{
  if(saved&&a.id==='arch')assert.match(m[1].content,/contract mismatch/)
  order.push(a.id)
  if(a.id==='dev')policy.saved(a,'a.js','',String(++saved))
  if(a.id==='qa')return 'review\nCODEV_REVIEW: ARCH | contract mismatch'
  return 'ok'
 }})
 assert.deepEqual(order,['arch','side','dev','qa','arch','dev','qa','arch','dev','qa'])
 assert.match(policy.blocked,/contract mismatch/)
})
test('old changes cannot pass a new correction attempt',async()=>{
 const dev={...profile,tools:['edit_project']}
 const policy=create('重构',{},[dev],{},'',t)
 policy.saved(dev,'a.js','old','new')
 policy.beginAttempt(dev)
 assert.ok((await policy.check(dev,'ok',new AbortController().signal)).retry)
 assert.equal(loop.verdict('开发工程师的 loading 未接线').action,'UNKNOWN')
})
