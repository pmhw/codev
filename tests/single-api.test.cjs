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
test('Ordinary API Agent follows up on text-only advice and performs a verified disk edit',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-single-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'app.js')
 let text='const ready = false'
 fs.writeFileSync(file,text)
 const doc={getText:()=>text,positionAt:x=>x,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:{isTrusted:true,openTextDocument:async()=>doc,applyEdit:async e=>{text=text.slice(0,e.range.start)+e.after+text.slice(e.range.end);return true}},Uri:{file:x=>x},Range:class{constructor(start,end){Object.assign(this,{start,end})}},WorkspaceEdit:class{replace(uri,range,after){Object.assign(this,{range,after})}}}
 const call=(name,args)=>({tool_calls:[{id:name,type:'function',function:{name,arguments:JSON.stringify(args)}}]})
 const replies=[{content:'建议改成 true'},call('read_file',{path:'app.js'}),call('edit_file',{path:'app.js',before:'false',after:'true'}),{content:'已修改'}]
 const {base,calls}=await server(t,()=>replies.shift())
 const approvals=[],requestText='帮我修改 app.js'
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,zh:true,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async job=>{approvals.push(job.name);return true}})
 assert.deepEqual(approvals,['read_file','edit_file'])
 assert.equal(fs.readFileSync(file,'utf8'),'const ready = true')
 assert.match(out,/Codev 已保存.*app.js/)
 assert.equal(calls.length,4)
})
test('Ordinary API Agent respects refusal without replaying the write',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-decline-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const {base,calls}=await server(t,()=>({tool_calls:[{id:'write',type:'function',function:{name:'edit_file',arguments:JSON.stringify({path:'new.js',before:'',after:'x'})}}]}))
 const requestText='新增 new.js'
 await assert.rejects(require('../codex-chat/provider-agent').run({workspace:{isTrusted:true}},agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,cwd:root,signal:new AbortController().signal,approve:async()=>false}),/declined/)
 assert.equal(calls.length,1)
 assert.equal(fs.existsSync(path.join(root,'new.js')),false)
})
test('API Agent ignores leaked DSML text, requests a native call and handles a focused UI edit',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-speed-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'test.tsx')
 let text=' '.repeat(35000)+'display(user.id)'
 fs.writeFileSync(file,text)
 const doc={getText:()=>text,positionAt:x=>x,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:{isTrusted:true,openTextDocument:async()=>doc,applyEdit:async e=>{text=text.slice(0,e.range.start)+e.after+text.slice(e.range.end);return true}},Uri:{file:x=>x},Range:class{constructor(start,end){Object.assign(this,{start,end})}},WorkspaceEdit:class{replace(uri,range,after){Object.assign(this,{range,after})}}}
 const call=(name,args)=>({tool_calls:[{id:name,type:'function',function:{name,arguments:JSON.stringify(args)}}]})
 const leak='<｜｜DSML｜｜ calls><｜｜DSML｜｜ invoke name="run_command">'
 const replies=[{content:leak},call('read_file',{path:'test.tsx',query:'display'}),call('edit_file',{path:'test.tsx',before:'user.id',after:'user.name'}),{content:'已显示姓名'}]
 const {base,calls}=await server(t,()=>replies.shift())
 const approvals=[],requestText='这应该显示名字吧'
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'assistant',content:leak},{role:'user',content:requestText}],{requestText,zh:true,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async job=>{approvals.push(job.name);return true}})
 assert.deepEqual(approvals,['read_file','edit_file'])
 assert.equal(calls.some(c=>JSON.stringify(c.messages).includes('DSML')),false)
 assert.match(calls[2].messages.at(-1).content,/display\(user.id\)/)
 assert.match(fs.readFileSync(file,'utf8'),/display\(user.name\)/)
 assert.match(out,/已保存/)
})

test('Agent searches a single file, saves consecutive edits and reports partial progress after repeated DSML',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-speed-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'test.tsx')
 let text='display(user.id)\r\ncreator.id\r\nauthor.id'
 fs.writeFileSync(file,text)
 const doc={getText:()=>text,positionAt:x=>x,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:{isTrusted:true,openTextDocument:async()=>doc,applyEdit:async e=>{text=text.slice(0,e.range.start)+e.after+text.slice(e.range.end);return true}},Uri:{file:x=>x},Range:class{constructor(start,end){Object.assign(this,{start,end})}},WorkspaceEdit:class{replace(uri,range,after){Object.assign(this,{range,after})}}}
 const call=(name,args)=>({tool_calls:[{id:name,type:'function',function:{name,arguments:JSON.stringify(args)}}]})
 const leak='<｜｜DSML｜｜ calls><｜｜DSML｜｜ invoke name="run_command">'
 t.mock.method(require('../codex-chat/provider-search'),'binary',()=>'/unused')
 const edit=(id,before,after)=>({id,type:'function',function:{name:'edit_file',arguments:JSON.stringify({path:'test.tsx',before,after})}})
 const replies=[call('search_code',{path:'test.tsx',query:'creator'}),call('read_file',{path:'test.tsx'}),
  {tool_calls:[edit('a','display(user.id)\ncreator.id','display(user.name)\ncreator.name'),edit('b','author.id','author.name')]},
  {content:leak},{content:leak}]
 const {base,calls}=await server(t,()=>replies.shift())
 const requestText='这应该显示名字吧'
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,zh:true,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async()=>true})
 assert.match(calls[1].messages.at(-1).content,/2: creator.id/)
 assert.equal(fs.readFileSync(file,'utf8'),'display(user.name)\r\ncreator.name\r\nauthor.name')
 assert.match(out,/执行中断/)
 assert.match(out,/已保存文件 · test.tsx/)
 assert.equal(calls.length,5)
})
test('A 39-call inspection batch leaves room to edit the target and verify it',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-focus-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'Overview.tsx')
 let text='show(label)'
 fs.writeFileSync(file,text)
 const doc={getText:()=>text,positionAt:x=>x,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:{isTrusted:true,openTextDocument:async()=>doc,applyEdit:async e=>{text=text.slice(0,e.range.start)+e.after+text.slice(e.range.end);return true}},Uri:{file:x=>x},Range:class{constructor(start,end){Object.assign(this,{start,end})}},WorkspaceEdit:class{replace(uri,range,after){Object.assign(this,{range,after})}}}
 const call=(id,name,args)=>({id,type:'function',function:{name,arguments:JSON.stringify(args)}})
 const replies=[
  {tool_calls:Array.from({length:39},(_,i)=>call('r'+i,'read_file',{path:'Overview.tsx'}))},
  {tool_calls:[call('edit','edit_file',{path:'Overview.tsx',before:'show(label)',after:'show(name)'})]},
  {content:'已保存'}
 ]
 const {base,calls}=await server(t,()=>replies.shift())
 const approvals=[],requestText='优化这个界面'
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,zh:true,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async job=>{approvals.push(job.name);return true}})
 assert.deepEqual(approvals,['read_file','edit_file'])
 assert.equal(calls[1].messages.filter(m=>m.role==='tool').length,39)
 assert.deepEqual(calls[1].tools.map(t=>t.function.name),['read_file','edit_file'])
 assert.ok(calls[2].tools.some(t=>t.function.name==='run_command'))
 assert.equal(fs.readFileSync(file,'utf8'),'show(name)')
 assert.match(out,/已保存/)
})
test('History trimming preserves question and image for 39 steps plus answer',()=>{
 const {retained}=require('../codex-chat/provider-context')
 const rows=[{type:'user'},{type:'answer'},{type:'user',images:['shot']},...Array.from({length:39},()=>({type:'tool'})),{type:'answer'}]
 assert.deepEqual(retained(rows),rows)
})
test('Exhausted tool rounds and broken markup have distinct outcomes',async t=>{
 const {base,calls}=await server(t,()=>({tool_calls:[{id:'list',type:'function',function:{name:'list_files',arguments:'{"path":"."}'}}]}))
 const requestText='检查目录'
 const out=await require('../codex-chat/provider-agent').run({workspace:{isTrusted:true}},agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,zh:true,cwd:__dirname,signal:new AbortController().signal,event:()=>{},approve:async()=>true})
 assert.equal(calls.length,12)
 assert.match(out,/模型请求上限/)
 assert.doesNotMatch(out,/无效工具/)
})

test('Short follow-up recovers a stale path and re-reads the target before saving',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-recover-')))
 const file=path.join(root,'cluster.css')
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 let text='.chip { padding: 12px }'
 fs.writeFileSync(file,text)
 const doc={getText:()=>text,positionAt:x=>x,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:{isTrusted:true,openTextDocument:async()=>doc,applyEdit:async e=>{text=text.slice(0,e.range.start)+e.after+text.slice(e.range.end);return true}},Uri:{file:x=>x},Range:class{constructor(start,end){Object.assign(this,{start,end})}},WorkspaceEdit:class{replace(uri,range,after){Object.assign(this,{range,after})}}}
 const call=(name,args)=>({tool_calls:[{id:name,type:'function',function:{name,arguments:JSON.stringify(args)}}]})
 const replies=[call('read_file',{path:'old.css'}),call('read_file',{path:'cluster.css'}),{content:'建议修改'},
  call('edit_file',{path:'cluster.css',before:'12px',after:'6px'}),{content:'已完成'}]
 const {base,calls}=await server(t,()=>replies.shift())
 const requestText='失败了可以继续嘛'
 const context={previous:true,recent:[{read:[{file:'old.css'}]}]}
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,context,zh:true,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async()=>true})
 assert.match(JSON.stringify(calls[0].messages),/old.css/)
 assert.match(calls[1].messages.at(-1).content,/ENOENT/)
 assert.match(out,/已保存/)
 assert.equal(fs.readFileSync(file,'utf8'),'.chip { padding: 6px }')
})

test('Failed JSON validation requests correction and rechecks the newly created file',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-json-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'data.json')
 let text
 const doc={getText:()=>text,positionAt:x=>x,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:{isTrusted:true,openTextDocument:async()=>{text=fs.readFileSync(file,'utf8');return doc},applyEdit:async e=>{text=e.after;return true}},Uri:{file:x=>x},Range:class{},WorkspaceEdit:class{replace(uri,range,after){this.after=after}}}
 const edit=(before,after)=>({tool_calls:[{id:'edit'+before.length,type:'function',function:{name:'edit_file',arguments:JSON.stringify({path:'data.json',before,after})}}]})
 const replies=[edit('','{bad}'),{content:'done'},edit('{bad}','{}'),{content:'fixed'}]
 const {base,calls}=await server(t,()=>replies.shift())
 const requestText='从零创建一个配置文件，不要执行命令'
 const plans=[]
 await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,zh:true,cwd:root,signal:new AbortController().signal,progress:x=>plans.push(x),event:()=>{},approve:async j=>j.edit})
 assert.ok(!calls[0].tools.some(x=>x.function.name==='run_command'))
 assert.match(calls[2].messages.at(-1).content,/failed syntax/)
 assert.ok(plans.some(x=>x.plan[2].status==='failed'))
 assert.equal(plans.at(-1).plan[2].status,'completed')
 assert.equal(plans.at(-1).plan[3].status,'pending')
 assert.equal(fs.readFileSync(file,'utf8'),'{}')
})
test('Loading animation request can edit and reread after 19 reads and one missing path',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-loader-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'Updates.tsx')
 let text='const refreshing = false'
 fs.writeFileSync(file,text)
 const doc={getText:()=>text,positionAt:x=>x,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:{isTrusted:true,openTextDocument:async()=>doc,applyEdit:async e=>{text=e.after;return true}},Uri:{file:x=>x},Range:class{},WorkspaceEdit:class{replace(uri,range,after){this.after=after}}}
 const call=(id,name,args)=>({id,type:'function',function:{name,arguments:JSON.stringify(args)}})
 const reads=Array.from({length:19},(_,offset)=>call('r'+offset,'read_file',{path:'Updates.tsx',offset}))
 const replies=[
  {tool_calls:[call('missing','read_file',{path:'missing.tsx'}),...reads]},
  {tool_calls:[call('save','edit_file',{path:'Updates.tsx',before:text,after:'const refreshing = true'})]},
  {tool_calls:[call('verify','read_file',{path:'Updates.tsx'})]},{content:'saved'}]
 const {base,calls}=await server(t,()=>replies.shift())
 const requestText='云更新面板界面加载数据的时候制作一些加载动画'
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,zh:true,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async()=>true})
 assert.ok(calls[1].tools.some(x=>x.function.name==='edit_file'))
 assert.equal(fs.readFileSync(file,'utf8'),'const refreshing = true')
 assert.match(calls.at(-1).messages.at(-1).content,/refreshing = true/)
 assert.match(out,/已保存/)
})
test('Agent retains targeted reads at reserve and resumes a partial implementation without replay',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-resume-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'Updates.tsx')
 let text='ops=false\n'+' '.repeat(13000)+'releases=false\n'+' '.repeat(6000)+'nodes=false'
 fs.writeFileSync(file,text)
 const doc={getText:()=>text,positionAt:x=>x,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:{isTrusted:true,openTextDocument:async()=>doc,applyEdit:async e=>{text=text.slice(0,e.range.start)+e.after+text.slice(e.range.end);return true}},Uri:{file:x=>x},Range:class{constructor(start,end){Object.assign(this,{start,end})}},WorkspaceEdit:class{replace(uri,range,after){Object.assign(this,{range,after})}}}
 let n=0
 const call=(name,args)=>({id:'c'+(++n),type:'function',function:{name,arguments:JSON.stringify(args)}})
 const read=args=>call('read_file',{path:'Updates.tsx',...args})
 const edit=k=>call('edit_file',{path:'Updates.tsx',before:k+'=false',after:k+'=true'})
 const replies=[
  {tool_calls:Array.from({length:4},(_,offset)=>read({offset}))},
  {tool_calls:Array.from({length:37},(_,offset)=>read({query:'releases',offset}))},
  {tool_calls:[edit('ops')]},
  {content:'只完成了运维动作，工具额度用完，发行包和节点还没接上。'},
  {tool_calls:[read({queries:['releases','nodes']})]},
  {tool_calls:[edit('releases'),edit('nodes')]},
  {content:'三处都已更新'}]
 const {base,calls}=await server(t,()=>replies.shift()||{content:'unexpected'})
 const approvals=[],requestText='帮我修改 Updates.tsx 的三个加载动画'
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,zh:true,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async j=>{approvals.push(j.name);return true}})
 assert.match(calls[1].messages.at(-1).content,/instead of paging/)
 assert.ok(calls[2].tools.some(t=>t.function.name==='read_file'))
 assert.match(calls[4].messages.at(-1).content,/Codev status: (?:23|87) tool calls remain/)
 assert.match(calls[5].messages.at(-1).content,/releases=false.*nodes=false/)
 assert.equal(approvals.filter(x=>x==='edit_file').length,3)
 assert.equal(fs.readFileSync(file,'utf8').replace(/\s/g,''),'ops=truereleases=truenodes=true')
 assert.match(out,/三处都已更新/)
})
test('Nested PowerShell interpolation is returned for correction before approval',{skip:process.platform!=='win32'},async t=>{
 const command='powershell -NoProfile -Command "Select-String foo | ForEach-Object { \"$($_.LineNumber)\" }"'
 const replies=[{tool_calls:[{id:'one',type:'function',function:{name:'run_command',arguments:JSON.stringify({command})}}]},{content:'重新检查'}]
 const {base,calls}=await server(t,()=>replies.shift()||{content:'stop'})
 const requestText='帮我检查项目并运行测试'
 await require('../codex-chat/provider-agent').run({workspace:{isTrusted:true}},agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,cwd:process.cwd(),signal:new AbortController().signal,approve:async()=>assert.fail('nested command')})
 assert.match(calls[1].messages.at(-1).content,/nested PowerShell/)
})
test('Mixed line endings pause an unsafe disk edit without a retry loop',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-eol-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'app.js'),source='const a=false\n// end\r\n'
 fs.writeFileSync(file,source)
 const v={workspace:{isTrusted:true,openTextDocument:async()=>({getText:()=>source.replace(/\r\n/g,'\n')})},Uri:{file:x=>x}}
 const replies=['read_file','edit_file'].map(name=>({tool_calls:[{id:name,type:'function',function:{name,arguments:JSON.stringify({path:'app.js',before:'false',after:'true'})}}]}))
 const {base,calls}=await server(t,()=>replies.shift()||{content:'unexpected'})
 const requestText='帮我修改 app.js'
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,zh:true,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async()=>true})
 assert.match(out,/换行符不一致/)
 assert.equal(calls.length,2)
 assert.equal(fs.readFileSync(file,'utf8'),source)
})
test('A long implementation keeps targeted evidence and can finish beyond 63 calls and 32 rounds',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-checkpoint-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'Updates.tsx')
 let text=' '.repeat(2200)+'const loading=false\nconst skeleton=false\n'+' '.repeat(3000)
 fs.writeFileSync(file,text)
 const doc={getText:()=>text,positionAt:x=>x,save:async()=>{fs.writeFileSync(file,text);return true}}
 const v={workspace:{isTrusted:true,openTextDocument:async()=>doc,applyEdit:async e=>{text=text.slice(0,e.range.start)+e.after+text.slice(e.range.end);return true}},Uri:{file:x=>x},Range:class{constructor(start,end){Object.assign(this,{start,end})}},WorkspaceEdit:class{replace(uri,range,after){Object.assign(this,{range,after})}}}
 let n=0
 const call=(name,args)=>({id:'c'+(++n),type:'function',function:{name,arguments:JSON.stringify({path:'Updates.tsx',...args})}})
 const read=()=>call('read_file',{query:'loading',offset:n})
 const save=k=>call('edit_file',{before:k+'=false',after:k+'=true'})
 const replies=Array.from({length:27},()=>({tool_calls:[read(),read()]}))
 replies.push({tool_calls:[save('loading'),read(),read()]},{tool_calls:[read(),read(),read()]},{tool_calls:[read(),read(),read()]},
  {content:'未完成和风险：骨架屏还没接上。'},{tool_calls:[call('read_file',{queries:['loading','skeleton']})]},
  {tool_calls:[save('skeleton')]},{content:'界面已接入'})
 const {base,calls}=await server(t,()=>replies.shift()||{content:'unexpected'})
 const requestText='云更新面板界面加载数据的时候制作一些加载动画'
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'test'),'',[{role:'user',content:requestText}],{requestText,zh:true,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async()=>true})
 assert.match(out,/界面已接入/)
 assert.match(calls.at(-1).messages.find(m=>m.role==='tool').content,/loading=false/)
 assert.ok(calls.at(-1).messages.some(m=>m.content?.includes('Codev completion window')))
 assert.equal(fs.readFileSync(file,'utf8').trim(),'const loading=true\nconst skeleton=true')
})
test('Plan uses a native Codex preset and resets to default for approved implementation',()=>{
 const {configure}=require('../codex-chat/plan-mode')
 const turn={effort:'high'},init={model:'test'}
 configure(turn,init,true)
 assert.deepEqual(turn.collaborationMode,{mode:'plan',settings:{model:'test',reasoning_effort:'high',developer_instructions:null}})
 configure(turn,init,false,true)
 assert.equal(turn.collaborationMode.mode,'default')
 for(const s of ['请按上一份计划实施修改，保留无关改动，并验证结果。','Implement the preceding plan, preserve unrelated changes and verify the result.'])
  assert.equal(require('../codex-chat/agent-plan').kind(s),'maintain')
})
test('Third party Plan rejects unadvertised writes and commands even with full approval',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-plan-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const call=(name,args)=>({id:name,type:'function',function:{name,arguments:JSON.stringify(args)}})
 const replies=[{tool_calls:[call('edit_file',{path:'bad.js',before:'',after:'wrong'}),call('run_command',{command:'echo no'}),call('list_files',{path:'.'})]},{content:'## Plan\n1. Verify loading.'}]
 const {base,calls}=await server(t,()=>replies.shift())
 const approved=[],requestText='立即帮我修改按钮并执行命令'
 const out=await require('../codex-chat/provider-agent').run({workspace:{isTrusted:true}},agent(base,'plan'),'',[{role:'user',content:requestText}],{planning:true,requestText,cwd:root,signal:new AbortController().signal,event:()=>{},approve:async j=>{approved.push(j.name);return true}})
 assert.match(out,/Verify loading/)
 assert.deepEqual(approved,['list_files'])
 assert.equal(fs.existsSync(path.join(root,'bad.js')),false)
 for(const c of calls)assert(!c.tools.some(t=>['edit_file','run_command'].includes(t.function.name)))
 assert.match(calls[0].messages[0].content,/Planning only/)
})
test('Plan falls back to conversation only when the provider rejects tools',async t=>{
 const bodies=[]
 const app=http.createServer(async(req,res)=>{
  let body=''
  for await(const c of req)body+=c
  const data=JSON.parse(body);bodies.push(data)
  if(data.tools){res.writeHead(422);res.end();return}
  res.end(JSON.stringify({choices:[{message:{content:'1. Confirm scope'}}]}))
 })
 await new Promise(r=>app.listen(0,'127.0.0.1',r))
 t.after(()=>{app.closeAllConnections();app.close()})
 const base='http://127.0.0.1:'+app.address().port+'/v1'
 const out=await require('../codex-chat/provider-agent').run({workspace:{isTrusted:true}},agent(base,'plain'),'',[{role:'user',content:'plan'}],{planning:true,requestText:'plan',cwd:process.cwd(),signal:new AbortController().signal,approve:async()=>assert.fail()})
 assert.match(out,/No workspace access/)
 assert.match(out,/Confirm scope/)
 assert.equal(bodies.length,2)
 assert.equal(bodies[1].tools,undefined)
})
test('Unlimited API chat retains the original task past both round and tool budgets',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-long-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const text=' '.repeat(500)+'chat'
 fs.writeFileSync(path.join(root,'messages.js'),text)
 const v={workspace:{isTrusted:true,openTextDocument:async()=>({getText:()=>text})},Uri:{file:x=>x}}
 let n=0
 const {base,calls}=await server(t,()=>{
  if(n>=144)return {content:'核对完毕'}
  return {tool_calls:Array.from({length:2},()=>({id:'r'+n,type:'function',function:{name:'read_file',arguments:JSON.stringify({path:'messages.js',offset:n++})}}))}
 })
 let approvals=0
 const requestText='切换聊天室 对话框聊天内容没有变 仔细检查'
 const out=await require('../codex-chat/provider-agent').run(v,agent(base,'long'),'',[{role:'user',content:requestText}],{unlimited:true,requestText,cwd:root,signal:AbortSignal.timeout(18000),event:()=>{},approve:async()=>{approvals++;return true}})
 assert.equal(out,'核对完毕')
 assert.equal(calls.length,73)
 assert.equal(approvals,144)
 for(const c of calls){
  assert.equal(c.messages[1].content,requestText)
  assert.ok(c.messages.length<100)
  for(const [i,m] of c.messages.entries())if(m.tool_calls)assert.deepEqual(c.messages.slice(i+1,i+3).map(x=>x.tool_call_id),m.tool_calls.map(x=>x.id))
 }
})
test('Unlimited chat stops identical no-progress loops and honors manual cancellation',async t=>{
 const {base,calls}=await server(t,()=>({tool_calls:[{id:'loop'+calls.length,type:'function',function:{name:'list_files',arguments:'{"path":"."}'}}]}))
 const run=signal=>require('../codex-chat/provider-agent').run({workspace:{isTrusted:true}},agent(base,'test'),'',[{role:'user',content:'inspect'}],{requestText:'inspect',unlimited:true,zh:true,cwd:__dirname,signal,event:()=>{},approve:async()=>true})
 assert.match(await run(AbortSignal.timeout(4500)),/未产生新结果/)
 assert.ok(calls.length<10)
 await assert.rejects(run(AbortSignal.abort()),/abort/i)
})
