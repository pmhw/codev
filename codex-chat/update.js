const fs=require('fs'),p=require('path'),crypto=require('crypto'),cp=require('child_process'),os=require('os')
const repo='pmhw/codev',loaded=require('./package.json').version
function newerThan(candidate,base){
 return candidate.split('.').map((n,i)=>Number(n)-Number(base.split('.')[i])).find(Boolean)>0
}
// An older extension host can survive installation. Compare releases to the installed payload.
function installedVersion(app,profile,platform=process.platform){
 const root=platform==='darwin'?p.join(app,'Contents','Resources'):app
 try{
  const pkg=JSON.parse(fs.readFileSync(p.join(root,'codex-chat','package.json'),'utf8'))
  if(pkg.publisher==='codev'&&pkg.name==='codex-chat'&&/^\d+\.\d+\.\d+$/.test(pkg.version))return pkg.version
 }catch{}
 try{
  const item=JSON.parse(fs.readFileSync(p.join(profile,'extensions','extensions.json'),'utf8')).find(x=>x.identifier?.id==='codev.codex-chat')
  if(/^\d+\.\d+\.\d+$/.test(item?.version)&&fs.existsSync(p.join(profile,'.codev-'+item.version)))return item.version
 }catch{}
 return loaded
}
function parse(data,platform=process.platform,arch=process.arch,current=loaded){
 const latest=/^v(\d+\.\d+\.\d+)$/.exec(data.tag_name)?.[1]
 if(!latest||data.draft||data.prerelease||!['win32','darwin'].includes(platform))throw Error('Invalid Codev release')
 const name='Codev-'+latest+'-'+(platform==='win32'?'Windows':'macOS')+'-'+arch+'.zip'
 const url='https://github.com/'+repo+'/releases/download/v'+latest+'/'+name
 const file=data.assets.find(a=>a.name===name&&a.browser_download_url===url)
 if(!file||!/^sha256:[a-f0-9]{64}$/.test(file.digest)||file.size<1)throw Error('Missing verified package: '+name)
 return {latest,newer:newerThan(latest,current),file}
}
async function download(file,dest,report,signal){
 const res=await fetch(file.browser_download_url,{signal})
 if(!res.ok||!res.url.startsWith('https://'))throw Error('GitHub HTTP '+res.status)
 const hash=crypto.createHash('sha256')
 let n=0,last=-1
 const handle=await fs.promises.open(dest,'wx')
 try{
  for await(const chunk of res.body){
   n+=chunk.length
   if(n>file.size)throw Error('Invalid package size')
   hash.update(chunk);await handle.writeFile(chunk)
   const pct=Math.floor(n/file.size*100);if(pct!==last){report(pct);last=pct}
  }
 }finally{await handle.close()}
 if(n!==file.size||'sha256:'+hash.digest('hex')!==file.digest)throw Error('SHA-256 mismatch')
}
// Reuse only immutable release bytes, never a previously unpacked staging directory.
async function cachedDownload(file,dest,report,signal,profile){
 if(!profile||!/^sha256:[a-f0-9]{64}$/.test(file.digest))return download(file,dest,report,signal)
 const cache=p.join(profile,'update-cache'),key=file.digest.slice(7)
 const saved=p.join(cache,key)
 try{
  if((await fs.promises.lstat(saved)).isFile()){
   await fs.promises.copyFile(saved,dest,fs.constants.COPYFILE_EXCL)
   const hash=crypto.createHash('sha256')
   for await(const chunk of fs.createReadStream(dest,{signal}))hash.update(chunk)
   if(hash.digest('hex')===key&&fs.statSync(dest).size===file.size){report(100);return}
   await fs.promises.unlink(dest)
   await fs.promises.unlink(saved)
  }
 }catch(e){if(e.code!=='ENOENT')throw e}
 await download(file,dest,report,signal)
 try{
  await fs.promises.mkdir(cache,{recursive:true})
  for(const name of await fs.promises.readdir(cache)){
   if(name!==key&&/^[a-f0-9]{64}$/.test(name))await fs.promises.unlink(p.join(cache,name))
  }
  await fs.promises.copyFile(dest,saved,fs.constants.COPYFILE_EXCL)
 }catch(e){console.warn('Codev update cache',e.code)}
}
function recordAttempt(profile,result){
 const path=p.join(profile,'update-result.json'),tmp=path+'.'+crypto.randomUUID()
 fs.writeFileSync(tmp,JSON.stringify(result),{flag:'wx'})
 fs.renameSync(tmp,path)
}
function paused(profile,latest){
 try{
  const r=JSON.parse(fs.readFileSync(p.join(profile,'update-result.json'),'utf8'))
  return r.target===latest&&!r.ok
 }catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return false;throw e}
}
async function prepare({release,file,current,latest,app,temp,signal,report,profile}){
 const win=process.platform==='win32',stage=p.join(temp,'stage')
 const exec=require('util').promisify(cp.execFile)
 const {selectDelta,assemble}=require('./delta')
 const patch=selectDelta(release,file,current)
 const validate=async()=>{
  const payload=win?stage:p.join(stage,'Codev.app/Contents/Resources')
  const pkg=JSON.parse(await fs.promises.readFile(p.join(payload,'codex-chat/package.json'),'utf8'))
  if(pkg.version!==latest||pkg.name!=='codex-chat'||pkg.publisher!=='codev')throw Error('Version mismatch')
  await fs.promises.access(p.join(payload,win?'engine/VSCodium.exe':'VSCodium.app'))
  if(!win)await exec('/usr/bin/codesign',['--verify',p.join(stage,'Codev.app')],{signal})
 }
 if(patch){
  try{
   const dest=p.join(temp,'update.gz')
   report('delta',0,patch)
   await cachedDownload(patch,dest,n=>report('delta',Math.floor(n*.55),patch),signal,profile)
   signal.throwIfAborted()
   if(!win)await fs.promises.mkdir(stage)
   await assemble(dest,app,win?stage:p.join(stage,'Codev.app'),current,latest,signal,
    n=>report('assemble',55+Math.floor(n*.39),patch))
   await validate()
   return 'delta'
  }catch(e){
   signal.throwIfAborted()
   if(['ENOSPC','EACCES','EPERM'].includes(e.code))throw e
   console.warn('Codev incremental update failed, using full package',e.message)
   await fs.promises.rm(stage,{force:true,recursive:true,maxRetries:3})
  }
 }
 const zip=p.join(temp,'desktop.zip')
 await fs.promises.mkdir(stage)
 report('download',0,file)
 await cachedDownload(file,zip,n=>report('download',Math.floor(n*.9),file),signal,profile)
 report('extract',94,file)
 await exec(win?p.join(process.env.SystemRoot,'System32','tar.exe'):'/usr/bin/ditto',win?['-xf',zip,'-C',stage]:['-x','-k',zip,stage],{windowsHide:true,signal})
 await validate()
 return 'full'
}
function alive(pid){
 if(!Number.isSafeInteger(pid)||pid<=0||pid>2147483647)return false
 try{process.kill(pid,0);return true}catch(e){return e.code!=='ESRCH'}
}
function lockInfo(lock){
 try{
  const age=Date.now()-fs.statSync(lock).mtimeMs
  const raw=fs.readFileSync(lock,'utf8').trim()
  let data
  try{data=JSON.parse(raw)}catch{}
  if(data?.token){
   const running=alive(data.pid)
   return {...data,stale:!running||(!data.installing&&age>3600000)}
  }
  // Legacy installers kept the extension host PID for up to two minutes after quit.
  const running=alive(Number(raw))
  return {stale:age>(running?3600000:150000),grace:!running?Math.ceil((150000-age)/1000):0}
 }catch(e){if(e.code!=='ENOENT')throw e}
}
function acquire(lock){
 const token=crypto.randomUUID(),guard=lock+'.recovery'
 const write=(phase,percent,pid=process.pid)=>JSON.stringify({token,pid,phase,percent,installing:phase==='restart'&&pid!==process.pid})
 const create=()=>{try{fs.writeFileSync(lock,write('download',0),{flag:'wx'});return true}catch(e){if(e.code!=='EEXIST')throw e;return false}}
 if(!create()){
  if(!lockInfo(lock)?.stale)return
  try{fs.writeFileSync(guard,String(process.pid),{flag:'wx'})}catch(e){
   if(e.code!=='EEXIST')throw e
   if(lockInfo(guard)?.stale)fs.rmSync(guard,{force:true})
   return
  }
  try{
   if(lockInfo(lock)?.stale)fs.rmSync(lock,{force:true})
   if(!create())return
  }finally{fs.rmSync(guard,{force:true})}
 }
 return {
  update(phase,percent,pid){
   if(lockInfo(lock)?.token!==token)throw Error('Update lock lost')
   fs.writeFileSync(lock,write(phase,percent,pid))
  },
  release(){if(lockInfo(lock)?.token===token)fs.rmSync(lock,{force:true})}
 }
}
// Only the restarted host can confirm that both the app and its extension were upgraded.
function reconcile(profile,app,running=loaded){
 const file=p.join(profile,'update-pending.json')
 if(!fs.existsSync(file))return
 const lock=lockInfo(p.join(profile,'update.lock'))
 if(lock&&!lock.stale)return
 const {target,started,root}=JSON.parse(fs.readFileSync(file,'utf8'))
 if(!/^\d+\.\d+\.\d+$/.test(target)||!Number.isFinite(started))return
 const current=installedVersion(app,profile)
 const ok=!newerThan(target,current)&&!newerThan(target,running)
 let reason=''
 if(!ok){
  const log=p.join(profile,'update.log')
  if(root!==app)reason='Different Codev installation: '+app
  else if(!newerThan(target,current))reason='Restart required'
  else if(process.platform==='win32'&&fs.existsSync(log)&&fs.statSync(log).mtimeMs>=started){
   const line=fs.readFileSync(log,'utf8').trim().split('\n')[0]
   if(line!=='OK')reason=line.slice(0,400)
  }
 }
 const result={target,current,running,ok,reason}
 const claim=file+'.'+process.pid
 try{fs.renameSync(file,claim)}catch(e){if(e.code==='ENOENT')return;throw e}
 recordAttempt(profile,result)
 fs.rmSync(claim,{force:true})
 return result
}
function updater(ctx,blocked,save){
 const v=require('vscode'),zh=v.env.language.startsWith('zh'),t=(a,b)=>zh?a:b
 const win=process.platform==='win32',profile=p.dirname(p.dirname(ctx.extensionPath))
 const app=win?p.resolve(v.env.appRoot,'../../..'):p.resolve(v.env.appRoot,'../../../../../..')
 let current=installedVersion(app,profile)
 const changed=new v.EventEmitter(),status={current,latest:'',newer:false}
 function syncVersion(){
  current=installedVersion(app,profile)
  status.current=current
  status.newer=/^\d+\.\d+\.\d+$/.test(status.latest)&&newerThan(status.latest,current)
  return status.newer
 }
 const version=()=>{syncVersion();return {...status,running:loaded,restartRequired:newerThan(current,loaded),title:t('当前版本 ','Current ')+current+t('  ·  最新版本 ','  ·  Latest ')+(status.latest||t('检查中','Checking'))+(newerThan(current,loaded)?t(' · 重启生效',' · Restart required'):'')+(status.percent==null?'':' · '+status.percent+'%')}}
 const emit=()=>changed.fire(version())
 const marker=p.join(profile,'window-'+process.pid+'.json'),lock=p.join(profile,'update.lock')
 const busy=()=>blocked()||v.workspace.textDocuments.some(d=>d.isDirty)||v.workspace.notebookDocuments.some(d=>d.isDirty)
 function reportOutcome(){
  const result=reconcile(profile,app)
  if(!result)return
  const {target,ok,reason,current}=result
  status.failed=!ok;emit()
  if(ok){v.window.showInformationMessage(t('Codev 已更新至 ','Codev updated to ')+current);return}
  const logs=t('查看日志','View log'),download=t('下载安装包','Download installer')
  const why=reason==='Editor shutdown canceled'||reason.startsWith('Editor shutdown canceled at')?t('窗口未完全退出，请保存后关闭所有窗口再试。','Close all windows and retry.'):
   reason==='Restart required'?t('请完全退出并重新打开 Codev。','Restart Codev.'):reason||t('安装程序中断，请重试。','Installation interrupted. Retry.')
  Promise.resolve(v.window.showWarningMessage(t('Codev 更新未完成，运行版本 ','Codev update incomplete. Running ')+loaded+' → '+target+' · '+why,logs,download)).then(action=>{
   if(action===download)return v.env.openExternal(v.Uri.parse('https://github.com/'+repo+'/releases/tag/v'+target))
   if(action===logs)return v.window.showTextDocument(v.Uri.file(p.join(profile,fs.existsSync(p.join(profile,'update.log'))?'update.log':'update-result.json')))
  }).catch(console.warn)
 }
 function heartbeat(){try{reportOutcome()}catch(e){console.warn('Codev update result',e.message)}
  try{fs.writeFileSync(marker,JSON.stringify({busy:busy(),time:Date.now()}))}catch{}}
 function unsafe(){
  if(busy())return true
  return fs.readdirSync(profile).filter(f=>/^window-\d+\.json$/.test(f)).some(f=>{
   try{const x=JSON.parse(fs.readFileSync(p.join(profile,f)));return x.busy&&Date.now()-x.time<30000}catch{return true}
  })
 }
 let checking=false,last=0
 function otherWindow(){
  const info=lockInfo(lock)
  if(!info||info.stale)return
  if(info.grace>0)return t('旧版更新进程已退出，等待安装程序接管。请稍后重试，剩余 ','Waiting for the legacy installer. Retry in ')+info.grace+'s'
  if(!Number.isFinite(info.percent))return t('其他窗口正在更新','Updating in another window')
  return t('其他窗口更新进度 ','Another window is updating ')+info.percent+'%'
 }
 async function check(manual){
  if(checking)return
  checking=true;status.failed=false;status.phase="checking";emit()
  let owns,handed=false,temp
  try{
   const res=await fetch('https://api.github.com/repos/'+repo+'/releases/latest',{headers:{'User-Agent':'Codev/'+current},signal:AbortSignal.timeout(18000)})
   if(!res.ok)throw Error('GitHub HTTP '+res.status)
   const release=await res.json()
   syncVersion()
   const {file,newer,latest}=parse(release,process.platform,process.arch,current)
   Object.assign(status,{latest,newer});emit()
   if(!newer){if(manual)v.window.showInformationMessage(version().title);return}
   if(!manual&&!v.workspace.getConfiguration('codev').get('autoUpdate',true))return
   if(!manual&&!v.window.state.focused){last=0;return}
   if(unsafe()){
    if(manual)v.window.showWarningMessage(t('请先保存文件、处理草稿并等待任务结束，再点击更新。','Save all files, resolve drafts and finish tasks before updating.'))
    return
   }
   owns=acquire(lock)
   if(!owns){if(manual)v.window.showInformationMessage(otherWindow()||t('请稍后重试','Retry shortly'));return}
   if(!syncVersion())return
   // Recheck while holding the inter-window lock. A previous host may have exited mid-download.
   if(!manual&&paused(profile,latest)){status.failed=true;return}
   recordAttempt(profile,{target:latest,current,ok:false,phase:'preparing',started:Date.now()})
   if(!fs.existsSync(p.join(app,win?'Codev.exe':'Contents/MacOS/Codev')))throw Error('Codev installation not found')
   temp=fs.mkdtempSync(p.join(p.dirname(app),'.codev-update-'))
   await v.window.withProgress({location:v.ProgressLocation.Notification,title:t('正在更新 Codev ','Updating Codev ')+latest,cancellable:true},async(progress,cancel)=>{
    const controller=new AbortController()
    cancel.onCancellationRequested(()=>controller.abort())
    const script=win?'install.ps1':'install.sh'
    fs.copyFileSync(p.join(ctx.extensionPath,script),p.join(temp,script))
    const bin=win?p.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'):'/bin/bash'
    const args=win?['-NoProfile','-NonInteractive','-File',p.join(temp,script)]:[p.join(temp,script)]
    if(win){
     try{
      const {stdout}=await require('util').promisify(cp.execFile)(bin,[...args,app,profile,'-Probe'],{cwd:temp,windowsHide:true,timeout:15000,signal:controller.signal})
      if(stdout.trim()!=='Codev-ready')throw Error('Installer probe failed')
     }catch(e){
      if(controller.signal.aborted)throw e
      throw Error(t('Windows 未能启动更新脚本，请使用完整安装包。','Windows could not start the updater. Use the full installer.')+' '+(e.code||''))
     }
    }
    let prev=0
    const labels={delta:t('增量下载','Incremental download'),assemble:t('正在组装并校验','Rebuilding and verifying'),
     download:t('完整包下载','Full download'),extract:t('正在验证并解压','Verifying and extracting')}
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(1200000)])
    await prepare({release,file,current,latest,app,temp,signal,profile,report(phase,percent,asset){
     if(status.percent===percent&&status.phase===phase)return
     status.percent=percent;status.phase=phase
     status.detail=labels[phase]+' · '+(asset.size/1048576).toFixed(1)+' MB'
     owns.update(phase,percent);emit()
     progress.report({increment:percent-prev,message:status.detail+' · '+percent+'%'})
     prev=percent
    }})
    if(controller.signal.aborted)throw Error(t('已取消','Cancelled'))
    if(!syncVersion())return
    if(unsafe())throw Error(t('请先保存文件、处理草稿并等待任务结束，再点击更新。','Save all files, resolve drafts and finish tasks before updating.'))
    await save()
    status.detail=null;status.percent=95;status.phase="restart";emit()
    progress.report({increment:95-prev,message:t('校验完成，正在准备重启安装','Verified. Preparing to restart and install')})
    await new Promise(r=>setTimeout(r,1800))
    if(controller.signal.aborted||unsafe())throw Error(t('已暂缓更新','Update deferred'))
    if(!syncVersion())return
    const proc=cp.spawn(bin,[...args,app,profile,...(win?['-Handshake']:[])],{detached:true,cwd:temp,windowsHide:true,stdio:'ignore'})
    await new Promise((ok,fail)=>{proc.once('spawn',ok);proc.once('error',fail)})
    function handoff(){
     owns.update('restart',97,proc.pid)
     const receipt=p.join(profile,'update-pending.json')
     fs.writeFileSync(receipt,JSON.stringify({root:app,target:latest,started:Date.now()}))
     status.percent=97;emit()
    }
    if(win){
     const deadline=Date.now()+15000
     try{
      while(!fs.existsSync(p.join(temp,'ready'))){
       if(proc.exitCode!==null||Date.now()>deadline)throw Error(t('更新程序未就绪，已保留窗口。请检查 PowerShell 策略或使用安装包。','Installer not ready. Check PowerShell policy or use Setup.'))
       await new Promise(r=>setTimeout(r,100))
      }
      if(controller.signal.aborted||unsafe()||!syncVersion())throw Error(t('已暂缓更新','Update deferred'))
      handoff()
      fs.writeFileSync(p.join(temp,'proceed'),'ok',{flag:'wx'})
     }catch(error){
      if(proc.exitCode===null){const stopped=new Promise(resolve=>proc.once('exit',resolve));proc.kill();await stopped}
      throw error
     }
    }
    if(!win)handoff()
    proc.unref();handed=true
    await v.commands.executeCommand('workbench.action.quit')
   })
  }catch(e){
   try{fs.appendFileSync(p.join(profile,'update.log'),new Date().toISOString()+' '+status.phase+' '+current+' -> '+status.latest+' '+e.message+' '+(e.cause?.code||'')+'\n')}catch{}
   status.failed=true
   if(!status.latest)status.latest=t('暂不可用','Unavailable')
   if(owns&&!handed){
    try{recordAttempt(profile,{target:status.latest,current,ok:false,phase:status.phase,reason:e.message})}catch{}
    const get=t('下载完整安装包','Get full installer')
    const msg=t('本版本已暂停自动重试，可手动检查更新。','Automatic retries paused for this release. Check manually.')
    const url='https://github.com/'+repo+'/releases/'+(win&&process.arch==='x64'?'download/v'+status.latest+'/Codev-'+status.latest+'-Windows-x64-Setup.exe':'tag/v'+status.latest)
    Promise.resolve(v.window.showWarningMessage('Codev · '+e.message+' · '+msg,get)).then(choice=>{
     if(choice===get)return v.env.openExternal(v.Uri.parse(url))
    }).catch(console.warn)
   }else if(manual||owns)v.window.showWarningMessage('Codev · '+e.message)
  }finally{
   if(owns&&!handed){
    try{owns.release()}catch(e){console.warn('Codev update lock',e.message)}
    if(temp)fs.promises.rm(temp,{recursive:true,force:true,maxRetries:5}).catch(e=>console.warn('Codev update cleanup',e.message))
   }
   status.detail=null;status.phase=null;status.percent=null;checking=false;last=status.newer&&!v.window.state.focused?0:Date.now();emit()
  }
 }
 const pulse=setInterval(heartbeat,2000),initial=setTimeout(()=>check(false),3000),timer=setInterval(()=>check(false),4*3600000)
 heartbeat()
 ctx.subscriptions.push(changed,v.commands.registerCommand('codev.version',()=>version()),v.commands.registerCommand('codev.update',()=>check(true)),v.window.onDidChangeWindowState(s=>{if(s.focused&&Date.now()-last>1800000)check(false)}),{dispose(){clearTimeout(initial);clearInterval(timer);clearInterval(pulse);fs.rmSync(marker,{force:true})}})
 return {version,changed}
}
module.exports={cachedDownload,recordAttempt,paused,reconcile,updater,parse,download,installedVersion,acquire,lockInfo,prepare}
