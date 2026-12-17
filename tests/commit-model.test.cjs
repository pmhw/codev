const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path')
test('commit model is scoped, honours enabled providers and protects draft',async t=>{
 const commands={},state=new Map(),errors=[],record={id:'demo',base:'http://127.0.0.1:3333/v1',models:['demo','off'],disabled:['off']}
 const repo={rootUri:{fsPath:process.cwd()},inputBox:{value:''},state:{indexChanges:[{uri:{fsPath:path.resolve('demo.js')}}]},diffIndexWithHEAD:async()=>'+edit'}
 const ctx={subscriptions:[],globalState:{get:()=>[record]},workspaceState:{get:k=>state.get(k),update:(k,v)=>state.set(k,v)},secrets:{get:async()=>'fixture'}}
 let pick=1,calls=0,items
 const v={env:{language:'zh'},workspace:{isTrusted:true},commands:{registerCommand:(k,f)=>commands[k]=f},
  window:{showQuickPick:list=>{items=list;return list[pick]},showErrorMessage:e=>errors.push(e)},
  extensions:{getExtension:()=>({activate:()=>({getAPI:()=>({repositories:[repo]})})})}}
 const original=global.fetch
 t.after(()=>global.fetch=original)
 global.fetch=async(url,opts)=>{
  calls++
  assert.equal(url,record.base+'/chat/completions')
  assert.equal(opts.headers.Authorization,'Bearer fixture')
  const body=JSON.parse(opts.body)
  assert.equal(body.model,'demo')
  assert.ok(body.messages[1].content.includes('+edit'))
  if(calls===2)repo.inputBox.value='my draft'
  return Response.json({choices:[{message:{content:'generated'}}]})
 }
 require('../codex-chat/commit-message')(v,ctx)
 await commands['codev.chooseCommitModel']()
 assert.equal(items.length,3)
 const run=commands['codev.generateCommitMessage']
 await run()
 assert.equal(repo.inputBox.value,'generated')
 await run()
 assert.equal(repo.inputBox.value,'my draft')
 record.disabled.push('demo')
 await run()
 assert.equal(calls,2)
 assert.equal(errors.length,1)
 pick=0
 await commands['codev.chooseCommitModel']()
 assert.equal(state.get('codev.commitModel.v1'),undefined)
})
