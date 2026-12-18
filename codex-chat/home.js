const v=require('vscode'),fs=require('fs'),path=require('path'),crypto=require('crypto')
const zh=v.env.language.startsWith('zh'),t=(a,b)=>zh?a:b
const cmd=(...args)=>v.commands.executeCommand(...args)
const folderOf=x=>x?.scheme==='file'?x.fsPath:null
const valid=p=>{try{return p&&path.isAbsolute(p)&&fs.statSync(p).isDirectory()}catch{return false}}
function recent(rows,selected){
 const all=new Map()
 for(const {dir,at} of rows){
  if(!dir||!path.isAbsolute(dir))continue
  try{
   const stat=fs.statSync(dir,{bigint:true})
   if(!stat.isDirectory())continue
   const key=stat.ino?stat.dev+':'+stat.ino:fs.realpathSync.native(dir)
   const old=all.get(key)
   all.set(key,{dir:dir===selected||!old?dir:old.dir,at:Math.max(old?.at||0,at||0)})
  }catch{}
 }
 const sorted=[...all.values()].sort((a,b)=>b.at-a.at)
 const active=sorted.findIndex(x=>x.dir===selected)
 if(active>=30)sorted.unshift(...sorted.splice(active,1))
 return sorted.slice(0,30)
}
function info(dir,at){
 const has=f=>fs.existsSync(path.join(dir,f))
 const kinds=[['tsconfig.json','TypeScript'],['package.json','Node.js'],['pyproject.toml','Python'],['requirements.txt','Python'],['go.mod','Go'],['Cargo.toml','Rust'],['pom.xml','Java'],['CMakeLists.txt','C++'],['src/Codev.cs','C#'],['src/Codev.m','Objective-C'],['pubspec.yaml','Flutter']]
 const stack=[...new Set(kinds.filter(([file])=>has(file)).map(x=>x[1]))].slice(0,3)
 let branch=''
 try{
  let git=path.join(dir,'.git')
  if(fs.statSync(git).isFile())git=path.resolve(dir,fs.readFileSync(git,'utf8').trim().replace(/^gitdir: /,''))
  const head=fs.readFileSync(path.join(git,'HEAD'),'utf8').trim()
  branch=head.startsWith('ref: refs/heads/')?head.slice(16):head.slice(0,8)
 }catch{}
 return {dir,name:path.basename(dir)||dir,stack:stack.join(' · '),branch,at}
}
module.exports=function(ctx,{get,loadProjects,history,folder,dispatch,version,changed}){
 async function restoreWindow(){
  let workspaces=[]
  try{workspaces=(await cmd('_workbench.getRecentlyOpened')).workspaces||[]}catch{}
  const candidates=workspaces.map(w=>w.folderUri||w.workspace?.configPath).filter(Boolean)
  for(const {dir} of ctx.globalState.get('recent.v1',[]))if(dir)candidates.push(v.Uri.file(dir))
  const seen=new Set(),items=[]
  for(const uri of [v.workspace.workspaceFile,...(v.workspace.workspaceFile?[]:v.workspace.workspaceFolders||[]).map(f=>f.uri),...candidates]){
   if(uri?.scheme!=='file')continue
   const file=v.Uri.from(uri),dir=file.fsPath
   try{
    const stat=await fs.promises.stat(dir,{bigint:true})
    if(!stat.isDirectory()&&!dir.toLowerCase().endsWith('.code-workspace'))continue
    const id=stat.ino?stat.dev+':'+stat.ino:dir
    if(seen.has(id))continue
    seen.add(id)
    if(!candidates.includes(uri))continue
    items.push({label:path.basename(dir)||dir,description:dir,uri:file,iconPath:new v.ThemeIcon(stat.isDirectory()?'folder':'root-folder')})
   }catch{}
   if(items.length>=40)break
  }
  const title=t('还原历史窗口','Restore Previous Window')
  if(!items.length)return require('./dialogs')(v).info(title,t('暂无其他可恢复的本地工作区。','No other local workspaces to restore.'))
  const pick=await v.window.showQuickPick(items,{title,matchOnDescription:true,placeHolder:t('按项目名或路径搜索，在新窗口中打开','Search names or paths to open in a new window')})
  if(pick)await cmd('vscode.openFolder',pick.uri,{forceNewWindow:true})
 }
 ctx.subscriptions.push(v.commands.registerCommand('codev.restoreWindow',restoreWindow))
 let panel,dirty=false
 const remember=()=>{
  const dir=folder()
  if(dir){
   const key=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p)
   const others=ctx.globalState.get('recent.v1',[]).filter(x=>x.dir&&key(x.dir)!==key(dir))
   return ctx.globalState.update('recent.v1',[{dir,at:Date.now()},...others].slice(0,30))
  }
 }
 remember()
 function start(p,state){
  panel=p
  p.iconPath=v.Uri.joinPath(ctx.extensionUri,'brand.png')
  const web=p.webview
  web.options={enableScripts:true,localResourceRoots:[ctx.extensionUri]}
  let projects=[],tasks=[],choices=[],selected=folder()
  const post=(kind,x={})=>web.postMessage({kind,...x})
  const sub=changed.event(x=>post('version',x))
  p.onDidDispose(()=>{sub.dispose();if(panel===p){panel=null;dirty=false}})
  function list(){
   const rows=[...ctx.globalState.get('recent.v1',[]),...tasks.map(x=>({dir:x.cwd,at:x.at})),{dir:selected}]
   projects=recent(rows,selected).map(x=>info(x.dir,x.at))
   post('list',{projects,selected,tasks:tasks.slice(0,12)})
  }
  async function load(){
   list();post('version',version())
   get('model/list',{limit:100}).then(r=>{choices=r.data.filter(x=>!x.hidden).map(x=>({id:x.model,name:x.displayName}));post('models',{choices})}).catch(()=>post('offline'))
   try{await loadProjects();tasks=(await history()).filter(x=>valid(x.cwd));list()}catch{post('offline')}
  }
  const pick=async()=>folderOf((await v.window.showOpenDialog({canSelectFolders:true,canSelectFiles:false,canSelectMany:false}))?.[0])
  web.onDidReceiveMessage(async m=>{
   try{
    if(m.kind==='draft'){dirty=!!m.value;return}
    if(m.kind==='ready')return await load()
    if(m.kind==='update')return await cmd('codev.update')
    if(m.kind==='clone')return await cmd('git.clone')
    if(m.kind==='remote'){
     const commands=await cmd('getCommands',true)
     if(commands.includes('workbench.action.remote.showMenu'))return await cmd('workbench.action.remote.showMenu')
     return await cmd('workbench.extensions.search','remote ssh')
    }
    if(m.kind==='all')return await cmd('codev.history')
    if(m.kind==='more')return await cmd('workbench.action.openRecent')
    if(m.kind==='new'){
     const parent=await pick();if(!parent)return
     const dialog=require('./dialogs')(v)
     let name='', title=t('新项目名称','Project name')
     while(true){
      const answer=await dialog.input(title,{value:name,required:true,maxLength:128})
      if(answer===undefined)return
      name=answer.trim()
      if(name&&!/[\\/:*?"<>|]/.test(name)&&!/^\.+$/.test(name))break
      title=t('请输入有效目录名','Enter a valid folder name')
     }
     const dir=path.join(parent,name.trim());await fs.promises.mkdir(dir)
     return await cmd('vscode.openFolder',v.Uri.file(dir),true)
    }
    if(m.kind==='choose'){const dir=await pick();if(dir){selected=dir;list()}return}
    if(m.kind==='open'){
     const dir=m.dir?projects.find(x=>x.dir===m.dir)?.dir:await pick()
     if(valid(dir))await cmd('vscode.openFolder',v.Uri.file(dir),true)
     return
    }
    if(m.kind==='resume'){
     const row=tasks.find(x=>x.id===m.id)
     if(row)await dispatch({kind:'resumeTask',row})
    }
    if(m.kind==='start'&&typeof m.text==='string'&&m.text.trim()){
     let dir=projects.find(x=>x.dir===m.dir)?.dir
     if(!dir)dir=await pick()
     if(!valid(dir))return
     await dispatch({kind:'homeTask',cwd:dir,text:m.text,model:choices.find(x=>x.id===m.model)?.id||'',readOnly:m.mode==='ask',accepted:()=>post('accepted')})
    }
   }catch(e){v.window.showErrorMessage(e.message)}
   finally{if(panel===p)post('idle',{for:m.kind})}
  })
  const nonce=crypto.randomBytes(16).toString('hex')
  web.html=fs.readFileSync(path.join(ctx.extensionPath,'home.html'),'utf8').replaceAll('__NONCE__',nonce).replace('__CSP__',web.cspSource).replace('__LANG__',zh?'zh':'en').replaceAll('__BRAND__',web.asWebviewUri(v.Uri.joinPath(ctx.extensionUri,'brand.png')).toString())
 }
 const show=(background=false)=>panel?panel.reveal(undefined,background===true):start(v.window.createWebviewPanel('codev.start','Codev',{viewColumn:v.ViewColumn.Active,preserveFocus:background===true},{retainContextWhenHidden:true}))
 ctx.subscriptions.push(v.commands.registerCommand('codev.start',show),v.window.registerWebviewPanelSerializer('codev.start',{deserializeWebviewPanel:async(p,s)=>start(p,s)}))
 returnHome()
 function returnHome(){
 const timer=setTimeout(async()=>{
  if(panel)return
  const tabs=v.window.tabGroups.all.flatMap(g=>g.tabs)
  const welcome=tabs.filter(x=>/^(Welcome|欢迎|歡迎|Willkommen|Bienvenue|Bienvenido|ようこそ|시작|Добро пожаловать|Bem-vindo)$/i.test(x.label)&&!x.input?.uri&&!x.isDirty)
  if(welcome.length)await v.window.tabGroups.close(welcome,true)
  if(!panel&&tabs.length===welcome.length&&!v.workspace.workspaceFile)show(true)
 },800)
 ctx.subscriptions.push({dispose:()=>clearTimeout(timer)})
 }
 return ()=>dirty
}
