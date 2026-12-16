const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {fileIndex,access}=require('../codex-chat/project-index')
const {projectTools}=require('../codex-chat/workflow-chat')
test('Project index pages past 100 files and sources resume after 20k',async t=>{
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-index-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 for(let i=0;i<720;i++)fs.writeFileSync(path.join(root,'Component-for-dashboard-'+i+'.tsx'),'component '+i)
 fs.writeFileSync(path.join(root,'Tickets.tsx'),'a'.repeat(32000)+'<button disabled={loading}>')
 fs.writeFileSync(path.join(root,'.env'),'hidden')
 const ws={isTrusted:true,async findFiles(pattern,exclude,max){
  assert.equal(max,undefined)
  return fs.readdirSync(root).map(f=>({scheme:'file',fsPath:path.join(root,f)}))
 }}
 const tools={files:fileIndex({workspace:ws,RelativePattern:class{}},root)}
 const signal=new AbortController().signal
 const list=await tools.files.run({},signal)
 assert.match(list,/721 files/)
 assert.doesNotMatch(list,/\.env/)
 assert.match(await tools.files.run({offset:Number(list.match(/offset=(\d+)/)[1])},signal),/Tickets.tsx/)
 assert.match(await tools.files.run({query:'tickets'},signal),/Tickets.tsx/)
 let approvals=0
 projectTools({tools,agents:[{enabled:true,tools:['files']}],root,ws,event:()=>{},approve:()=>{approvals++;return true}})
 for(let i=0;i<12;i++)assert.equal(await tools.read_project.run({path:'Component-for-dashboard-'+i+'.tsx'},signal),'component '+i)
 const read=args=>tools.read_project.run({path:'Tickets.tsx',...args},signal)
 assert.match(await read({}),/offset=18500/)
 assert.match(await read({offset:18500}),/disabled=/)
 assert.match(await read({query:'disabled'}),/disabled=/)
 assert.equal(approvals,1)
})
test('Remembered source access follows real project and recipient set, can be revoked',async()=>{
 const state=new Map(),store={get:(k,d)=>state.get(k)||d,update:(k,v)=>state.set(k,v)}
 const roles=[{source:'api',base:'https://example.com',model:'demo',enabled:true},{source:'codex',model:'native',enabled:true}]
 const grant=access(store,__dirname,roles)
 assert.equal(grant.allowed(),false)
 await grant.set(true)
 assert(access(store,__dirname,roles.slice().reverse()).allowed())
 assert(!access(store,path.dirname(__dirname),roles).allowed())
 assert(!access(store,__dirname,[{...roles[0],model:'other'},roles[1]]).allowed())
 assert(!access(store,__dirname,[{...roles[0],base:'https://example.org'},roles[1]]).allowed())
 await grant.set(false)
 assert(!grant.allowed())
})
test('Workflow implementation edits a real fixture only after approval and a fresh read',async t=>{
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-edit-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'Updates.tsx')
 fs.writeFileSync(file,'const active = false')
 let approve=false,changed=false,writes=0
 const ws={isTrusted:true,openTextDocument:async()=>doc,applyEdit:async edit=>{
  writes++;text=text.slice(0,edit.range.start)+edit.after+text.slice(edit.range.end);return true
 }}
 let text=fs.readFileSync(file,'utf8')
 const doc={uri:file,eol:1,getText:()=>text,positionAt:n=>n,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:ws,Uri:{file:p=>p},EndOfLine:{CRLF:2},Range:class{constructor(start,end){Object.assign(this,{start,end})}},
  WorkspaceEdit:class{replace(uri,range,after){Object.assign(this,{range,after})}},
  commands:{executeCommand:async(name,data)=>{assert.equal(name,'codev.reviewOperation');assert.equal(data.root,file);if(changed)fs.writeFileSync(file,'external');return approve}}}
 const tools={},agent={enabled:true,tools:['files','edit_project']}
 const edit=require('../codex-chat/workflow-edit')(v,root,a=>a)
 projectTools({tools,agents:[agent],root,ws,edit,event:()=>{},approve:()=>true})
 const signal=new AbortController().signal
 const args={path:'Updates.tsx',before:'false',after:'true'}
 const apply=()=>tools.edit_project.run(args,signal,agent)
 assert.match(await apply(),/Read this file/)
 await tools.read_project.run(args,signal)
 assert.match(await apply(),/Denied/)
 approve=true;changed=true
 assert.match(await apply(),/changed/)
 assert.equal(writes,0)
 changed=false;fs.writeFileSync(file,text)
 assert.match(await apply(),/已保存/)
 assert.equal(fs.readFileSync(file,'utf8'),'const active = true')
 assert.equal(writes,1)
})
test('Workflow full access persists without upgrading legacy reads, and revokes immediately',async()=>{
 const state=new Map(),store={get:(key,d)=>state.get(key)||d,update:(key,v)=>state.set(key,v)}
 const roles=[{source:'codex',model:'fixture',enabled:true}]
 const grant=access(store,__dirname,roles)
 assert.equal(grant.mode(),'ask')
 await grant.set(true)
 assert.equal(grant.mode(),'read')
 await grant.set('full')
 const next=access(store,__dirname,roles)
 assert.equal(next.mode(),'full')
 assert.equal(access(store,__dirname,[{...roles[0],model:'other'}]).mode(),'ask')
 await next.set(false)
 assert.equal(grant.mode(),'ask')
})
test('Per-read mode checks each file request and respects denial',async()=>{
 const tools={},ws={isTrusted:true},signal=new AbortController().signal
 let calls=0
 projectTools({tools,agents:[{enabled:true,tools:['files']}],root:__dirname,ws,event:()=>{},perRead:true,approve:()=>++calls===1})
 const args={path:'project-index.test.cjs'}
 assert.match(await tools.read_project.run(args,signal),/Workflow full access/)
 assert.match(await tools.read_project.run(args,signal),/declined/)
 assert.equal(calls,2)
})
test('Live diagnostics work without an editor and respect path, trust, cancellation and refusal',async t=>{
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-diagnostics-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'Tickets.tsx')
 fs.writeFileSync(file,'export {}')
 const {diagnosticTool}=require('../codex-chat/workflow-chat')
 const ws={isTrusted:true,getWorkspaceFolder:()=>({})}
 let count=0,allow=false
 const v={workspace:ws,Uri:{file:x=>x},languages:{getDiagnostics:p=>{
  count++;assert.equal(p,file)
  return [{range:{start:{line:2}},severity:0,message:'example'}]
 }}}
 const tool=diagnosticTool({v,root,changed:()=>[file],approve:async()=>allow,event:()=>{}})
 const signal=new AbortController().signal
 const run=(name,tools=['files','diagnostics'])=>tool.run({path:name},signal,{tools})
 assert.match(await run('Tickets.tsx'),/declined/)
 allow=true
 assert.match(await run('../Tickets.tsx'),/unavailable/)
 assert.match(await run('Tickets.tsx',['diagnostics']),/unavailable/)
 assert.equal(count,0)
 assert.equal(JSON.parse(await run()).diagnostics[0].line,3)
 ws.isTrusted=false
 assert.match(await run(),/unavailable/)
 ws.isTrusted=true
 v.languages.getDiagnostics=()=>{throw Error('provider offline')}
 assert.match(await run(),/unavailable/)
 await assert.rejects(tool.run({},AbortSignal.abort(),{tools:['files']}),{name:'AbortError'})
 assert.equal(count,1)
})
