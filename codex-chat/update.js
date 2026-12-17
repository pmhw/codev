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
 const version=()=>{syncVersion();return {...status,title:t('当前版本 ','Current ')+current+t('  ·  最新版本 ','  ·  Latest ')+(status.latest||t('检查中','Checking'))+(status.percent==null?'':' · '+status.percent+'%')}}
 const emit=()=>changed.fire(version())
 const marker=p.join(profile,'window-'+process.pid+'.json'),lock=p.join(profile,'update.lock')
 const busy=()=>blocked()||v.workspace.textDocuments.some(d=>d.isDirty)||v.workspace.notebookDocuments.some(d=>d.isDirty)
 function heartbeat(){try{fs.writeFileSync(marker,JSON.stringify({busy:busy(),time:Date.now()}))}catch{}}
 function unsafe(){
  if(busy())return true
  return fs.readdirSync(profile).filter(f=>/^window-\d+\.json$/.test(f)).some(f=>{
   try{const x=JSON.parse(fs.readFileSync(p.join(profile,f)));return x.busy&&Date.now()-x.time<30000}catch{return true}
  })
 }
 let checking=false,last=0
 async function check(manual){
  if(checking)return
  checking=true;status.failed=false;status.phase="checking";emit()
  let owns=false,handed=false,temp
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
   if(fs.existsSync(lock)&&Date.now()-fs.statSync(lock).mtimeMs>3600000)fs.unlinkSync(lock)
   try{fs.writeFileSync(lock,String(process.pid),{flag:'wx'});owns=true}catch(e){if(e.code!=='EEXIST')throw e;if(manual)v.window.showInformationMessage(t('其他窗口正在更新','Updating in another window'));return}
   if(!syncVersion())return
   if(!fs.existsSync(p.join(app,win?'Codev.exe':'Contents/MacOS/Codev')))throw Error('Codev installation not found')
   temp=fs.mkdtempSync(p.join(p.dirname(app),'.codev-update-'))
   const zip=p.join(temp,'desktop.zip'),stage=p.join(temp,'stage')
   fs.mkdirSync(stage)
   await v.window.withProgress({location:v.ProgressLocation.Notification,title:t('正在更新 Codev ','Updating Codev ')+latest,cancellable:true},async(progress,cancel)=>{
    const controller=new AbortController()
    cancel.onCancellationRequested(()=>controller.abort())
    let prev=0;status.percent=0;status.phase="download";emit()
    await download(file,zip,n=>{status.percent=Math.floor(n*.9);emit();progress.report({increment:(n-prev)*.9,message:status.percent+'%'});prev=n},AbortSignal.any([controller.signal,AbortSignal.timeout(1200000)]))
    status.percent=94;status.phase='extract';emit()
    progress.report({increment:4,message:t('正在验证并解压','Verifying and extracting')})
    const exec=require('util').promisify(cp.execFile)
    await exec(win?p.join(process.env.SystemRoot,'System32','tar.exe'):'/usr/bin/ditto',win?['-xf',zip,'-C',stage]:['-x','-k',zip,stage],{windowsHide:true})
    const payload=win?stage:p.join(stage,'Codev.app/Contents/Resources')
    if(JSON.parse(fs.readFileSync(p.join(payload,'codex-chat/package.json'))).version!==latest)throw Error('Version mismatch')
    if(!fs.existsSync(p.join(payload,win?'engine/VSCodium.exe':'VSCodium.app')))throw Error('Missing editor')
    if(controller.signal.aborted)throw Error(t('已取消','Cancelled'))
    if(!syncVersion())return
    if(unsafe())throw Error(t('请先保存文件、处理草稿并等待任务结束，再点击更新。','Save all files, resolve drafts and finish tasks before updating.'))
    await save()
    status.percent=100;status.phase="restart";emit()
    progress.report({increment:6,message:t('即将重启并恢复窗口','Restarting and restoring windows')})
    await new Promise(r=>setTimeout(r,1800))
    if(controller.signal.aborted||unsafe())throw Error(t('已暂缓更新','Update deferred'))
    if(!syncVersion())return
    const script=win?'install.ps1':'install.sh'
    fs.copyFileSync(p.join(ctx.extensionPath,script),p.join(temp,script))
    const bin=win?p.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'):'/bin/bash'
    const args=win?['-NoProfile','-NonInteractive','-File',p.join(temp,script)]:[p.join(temp,script)]
    const proc=cp.spawn(bin,[...args,app,profile],{detached:true,cwd:temp,windowsHide:true,stdio:'ignore'})
    await new Promise((ok,fail)=>{proc.once('spawn',ok);proc.once('error',fail)})
    proc.unref();handed=true
    await v.commands.executeCommand('workbench.action.quit')
   })
  }catch(e){
   status.failed=true
   if(!status.latest)status.latest=t('暂不可用','Unavailable')
   if(manual||owns)v.window.showWarningMessage('Codev · '+e.message)
  }finally{
   if(owns&&!handed){fs.rmSync(lock,{force:true});if(temp)fs.rmSync(temp,{recursive:true,force:true})}
   status.phase=null;status.percent=null;checking=false;last=status.newer&&!v.window.state.focused?0:Date.now();emit()
  }
 }
 const pulse=setInterval(heartbeat,2000),initial=setTimeout(()=>check(false),3000),timer=setInterval(()=>check(false),4*3600000)
 heartbeat()
 ctx.subscriptions.push(changed,v.commands.registerCommand('codev.version',()=>version()),v.commands.registerCommand('codev.update',()=>check(true)),v.window.onDidChangeWindowState(s=>{if(s.focused&&Date.now()-last>1800000)check(false)}),{dispose(){clearTimeout(initial);clearInterval(timer);clearInterval(pulse);fs.rmSync(marker,{force:true})}})
 return {version,changed}
}
module.exports={updater,parse,download,installedVersion}
