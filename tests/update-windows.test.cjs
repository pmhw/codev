const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
test('Interrupted attempts pause only the failed version and cache bytes are reverified',async t=>{
 const {recordAttempt,paused,cachedDownload}=require('../codex-chat/update')
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'codev-cache-'))
 const old=global.fetch
 t.after(()=>{global.fetch=old;fs.rmSync(profile,{recursive:true,force:true})})
 const target='0.5.9'
 assert.equal(paused(profile,target),false)
 recordAttempt(profile,{target,ok:false,phase:'preparing'})
 assert.equal(paused(profile,target),true)
 assert.equal(paused(profile,'0.5.10'),false)
 recordAttempt(profile,{target,ok:true})
 assert.equal(paused(profile,target),false)
 const data=Buffer.from('release-fixture')
 const key=require('node:crypto').createHash('sha256').update(data).digest('hex')
 const file={digest:'sha256:'+key,size:data.length,browser_download_url:'https://example.invalid/delta.gz'}
 let calls=0
 global.fetch=async url=>{calls++;return {ok:true,url,body:[data]}}
 for(let i=0;i<3;i++){
  if(i===2)fs.writeFileSync(path.join(profile,'update-cache',key),Buffer.alloc(data.length))
  const dest=path.join(profile,'attempt'+i)
  await cachedDownload(file,dest,()=>{},new AbortController().signal,profile)
  assert.deepEqual(fs.readFileSync(dest),data)
  assert.equal(calls,i===2?2:1)
 }
})
test('Windows installer probe is read-only',{skip:process.platform!=='win32'},()=>{
 const result=require('child_process').execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',path.resolve(__dirname,'../codex-chat/install.ps1'),'unused app','unused profile','-Probe'],{encoding:'utf8',windowsHide:true})
 assert.equal(result.trim(),'Codev-ready')
})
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
test('Windows handoff keeps user settings separate and rolls back a failed setup',{skip:process.platform!=='win32'},async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'codev-update-test-'))
 const fixture=path.join(dir,'fixture.ps1')
 fs.copyFileSync(path.join(__dirname,'upgrade-fixture.ps1'),fixture)
 t.after(()=>fs.promises.rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:300}))
 for(const mode of ['ok','fail']){
  const lines=require('child_process').execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',fixture,path.resolve(__dirname,'../codex-chat/install.ps1'),mode],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/)
  assert.match(lines[0],mode==='ok'?/^OK$/:/^Setup failed/)
  assert.deepEqual(lines.slice(1),[mode==='ok'?'stage':'app','personal','original','exit='+(mode==='ok'?0:1)+' marker=False'])
 }
})
test('Update lock tracks progress, survives handoff and recovers abandoned owners',t=>{
 const {acquire,lockInfo}=require('../codex-chat/update')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'codev-lock-')),lock=path.join(dir,'update.lock')
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const first=acquire(lock)
 first.update('download',42)
 assert.equal(lockInfo(lock).percent,42)
 assert.equal(acquire(lock),undefined)
 fs.writeFileSync(lock,JSON.stringify({token:'abandoned',pid:0}))
 const next=acquire(lock)
 assert.ok(next)
 first.release()
 assert.equal(acquire(lock),undefined)
 next.update('restart',100,process.ppid)
 assert.equal(lockInfo(lock).installing,true)
 assert.equal(acquire(lock),undefined)
 next.release()
 for(const legacy of ['0','',String(process.pid)]){
  fs.writeFileSync(lock,legacy)
  assert.equal(acquire(lock),undefined)
  fs.utimesSync(lock,1,1)
  acquire(lock).release()
  assert.equal(fs.existsSync(lock),false)
 }
})

test('Restart checks actual versions, waits for the installer and notifies only one window',t=>{
 const {reconcile,acquire}=require('../codex-chat/update')
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'codev-outcome-'))
 t.after(()=>fs.rmSync(profile,{recursive:true,force:true}))
 const app=path.join(profile,'app'),target='0.5.9'
 const payload=process.platform==='darwin'?path.join(app,'Contents/Resources'):app
 fs.mkdirSync(path.join(payload,'codex-chat'),{recursive:true})
 const install=version=>fs.writeFileSync(path.join(payload,'codex-chat/package.json'),JSON.stringify({name:'codex-chat',publisher:'codev',version}))
 const begin=()=>fs.writeFileSync(path.join(profile,'update-pending.json'),JSON.stringify({target,root:app,started:Date.now()-1000}))
 install('0.5.8')
 begin()
 const lock=acquire(path.join(profile,'update.lock'))
 assert.equal(reconcile(profile,app,'0.5.8'),undefined)
 fs.writeFileSync(path.join(profile,'update.log'),'\ufeffSetup failed at line 42')
 lock.release()
 const failed=reconcile(profile,app,'0.5.8')
 assert.equal(failed.ok,false)
 if(process.platform==='win32')assert.match(failed.reason,/Setup failed/)
 assert.equal(reconcile(profile,app,'0.5.8'),undefined)
 install(target)
 begin()
 assert.equal(reconcile(profile,app,'0.5.8').reason,'Restart required')
 begin()
 assert.equal(reconcile(profile,app,target).ok,true)
 assert.equal(reconcile(profile,app,target),undefined)
})
