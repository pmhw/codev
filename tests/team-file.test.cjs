const test=require('node:test'),assert=require('node:assert/strict')
const {snapshot,bindFile}=require('../codex-chat/team-file')
const {normalize}=require('../codex-chat/team-engine')
const path=require('node:path')
const root=__dirname
const uri={scheme:'file',fsPath:__filename}
const ws={workspaceFolders:[{uri:{scheme:'file',fsPath:root}}],isTrusted:true,openTextDocument:async()=>({getText:()=> 'explicit selection'})}
const registry=()=>({file:{spec:{},run(){throw Error('unexpected picker')}}})
test('Workflow with no attachment exposes no file picker',()=>{
 const tools=registry()
 bindFile(tools,undefined,root,ws)
 assert.deepEqual(normalize([{id:'a',tools:['file']}],tools)[0].tools,[])
})
test('All calls reuse one user-selected snapshot, limited to trusted project and granted roles',async()=>{
 const tools=registry(),shared=await snapshot(ws,root,uri)
 bindFile(tools,shared,root,ws)
 assert.deepEqual(normalize([{id:'a',tools:[]},{id:'b',tools:['file']}],tools).map(x=>x.tools),[[],['file']])
 const controller=new AbortController()
 for(let i=0;i<10;i++)assert.equal(tools.file.run({path:'other'},controller.signal),'explicit selection')
 controller.abort()
 assert.throws(()=>tools.file.run({},controller.signal),/abort/i)
 assert.throws(()=>bindFile(registry(),shared,path.dirname(root),ws))
 await assert.rejects(snapshot({...ws,isTrusted:false},root,uri))
 await assert.rejects(snapshot(ws,root,{...uri,fsPath:path.join(root,'../codex-chat/index.js')}))
})
