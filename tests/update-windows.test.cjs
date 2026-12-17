const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
test('Two live windows compare with the currently installed version and do not re-download',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'codev-version-'))
 t.after(()=>fs.rmSync(root,{force:true,recursive:true}))
 const profile=path.join(root,'profile'),app=path.join(root,'app')
 const mac=process.platform==='darwin',payload=mac?path.join(app,'Contents','Resources'):app
 const appRoot=path.join(payload,mac?'VSCodium.app/Contents/Resources/app':'engine/resources/app')
 const file=path.join(payload,'codex-chat','package.json')
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.mkdirSync(profile)
 const install=version=>fs.writeFileSync(file,JSON.stringify({name:'codex-chat',publisher:'codev',version}))
 install('0.5.2')
 const {updater}=require('../codex-chat/update')
 const cli=require('node:module'),orig=cli._load
 let warnings=0
 const noop=()=>({dispose(){}})
 const vscode={env:{appRoot,language:'zh'},workspace:{textDocuments:[],notebookDocuments:[]},commands:{registerCommand:noop},
  EventEmitter:class{fire(){}dispose(){}},window:{showInformationMessage(){},showWarningMessage(){warnings++},onDidChangeWindowState:noop}}
 cli._load=function(k,...args){return k==='vscode'?vscode:orig.call(this,k,...args)}
 const oldFetch=global.fetch
 t.after(()=>{cli._load=orig;global.fetch=oldFetch})
 const windowFor=version=>{
  const ctx={extensionPath:path.join(profile,'extensions','codev.codex-chat-'+version),subscriptions:[]}
  const commands={}
  vscode.commands.registerCommand=(key,handler)=>{commands[key]=handler;return noop()}
  const api=updater(ctx,()=>false,()=>{})
  t.after(()=>ctx.subscriptions.forEach(x=>x.dispose()))
  return {...api,check:commands['codev.update']}
 }
 const old=windowFor('0.5.2')
 assert.equal(old.version().current,'0.5.2')
 install('0.5.3')
 const fresh=windowFor('0.5.3')
 const name='Codev-0.5.3-'+(mac?'macOS':'Windows')+'-'+process.arch+'.zip'
 let requests=0
 global.fetch=async()=>{requests++;return {ok:true,json:async()=>({tag_name:'v0.5.3',assets:[{name,browser_download_url:'https://github.com/pmhw/codev/releases/download/v0.5.3/'+name,size:10,digest:'sha256:'+'a'.repeat(64)}]})}}
 if(mac||process.platform==='win32'){
  await Promise.all([old.check(true),fresh.check(true)])
  assert.equal(requests,2)
  assert.equal(warnings,0)
  assert.equal(old.version().newer,false)
  assert.equal(fresh.version().latest,'0.5.3')
 }
 assert.equal(old.version().current,'0.5.3')
 assert.equal(fresh.version().current,'0.5.3')
 assert.equal(fs.existsSync(path.join(profile,'update.lock')),false)
})
