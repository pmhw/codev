const v=require('vscode'),fs=require('fs'),path=require('path'),crypto=require('crypto')
const Server=require('./server'),{active,running,transcript,asItem}=require('./session')
const zh=v.env.language.startsWith('zh'),tr=(a,b)=>zh?a:b
const norm=s=>path.normalize((s||'').replace(/^\\\\\?\\/,'')).toLowerCase()
const contains=(base,p)=>p&&base&&(norm(base)===norm(p)||norm(p).startsWith(norm(base)+path.sep))
function folder(){
 const ws=v.workspace.workspaceFolders||[]
 const uri=v.window.activeTextEditor?.document.uri
 const root=(uri&&v.workspace.getWorkspaceFolder?.(uri))||ws[0]
 return root?.uri.scheme&&root.uri.scheme!=='file'?undefined:root?.uri.fsPath
}
function activate(ctx){
 const gallery=require('./images').createGallery()
 const describe=a=>a.attached.map(gallery.describe)
 const present=a=>{if(current===a.key)tell('attachments',{key:a.key,items:describe(a)});strip()}

 let lastRoute,view,reader,ready=false,models=[],pending=[],current='home',initializing=false,sequence=0,projects=[],disposed=false
 const tabs=new Map(),auto=()=>v.workspace.getConfiguration('codev.chat').get('autoFollow',true)
 const tell=(kind,data={})=>{if(ready)view?.webview.postMessage({kind,...data})}
 const get=async(method,args)=>{if(!reader||reader.closed)reader=new Server();return reader.request(method,args)}
 const make=(key,props={})=>{
  const a={key,id:null,name:tr('新对话','New chat'),cwd:folder()||'',projectId:null,rows:[],attached:[],dirty:false,external:false,busy:false,turn:null,epoch:0,error:'',...props}
  tabs.set(key,a);return a
 }
 const home=make('home',{name:'Codex'})
 const selected=()=>tabs.get(current)||home
 const find=id=>id&&[...tabs.values()].find(a=>a.id===id)
 function save(){
  const extra=[...tabs.values()].slice(1).map(({key,id,name,cwd,projectId})=>({key,id,name,cwd,projectId}))
  ctx.workspaceState?.update('codev.tabs.v1',{extra,current,sequence,homeId:home.id})
 }
 function strip(){
  tell('tabs',{current,tabs:[...tabs.values()].map(a=>({key:a.key,name:a.name,cwd:a.cwd,busy:a.busy||a.external,dirty:a.dirty||a.attached.length>0,unread:a.unread}))})
 }
 function show(a,focus=false){
  if(!a||!tabs.has(a.key))return
  if(a.key===current){
   a.unread=false
   tell('session',{key:a.key,id:a.id,name:a.name,cwd:a.cwd,model:a.model,rows:a.rows,external:a.external,following:a===home,attached:describe(a),working:!!a.turn,submitting:a.busy&&!a.turn,error:a.error,focus})
  }
  strip()
 }
 function select(a,focus=true){
  if(!a)return
  current=a.key;show(a,focus);save()
 }
 function fail(a,e){a.error=e.message||String(e);if(current===a.key)tell('failure',{text:a.error,key:a.key});else a.unread=true;strip()}
 async function loadProjects(){
  try{
   const data=[];let cursor=null
   do{const page=await get('project/list',{limit:100,cursor});data.push(...page.data);cursor=page.nextCursor}while(cursor&&data.length<1000)
   projects=data
  }catch{}
 }
 function binding(t){
  const p=projects.find(x=>x.id===t.projectId),roots=p?.roots||[]
  const hit=roots.find(r=>contains(r.path,t.cwd))
  return {cwd:hit?t.cwd:roots.length===1?roots[0].path:t.cwd,projectId:t.projectId||null}
 }
 function newBinding(source){
  const root=folder()||source.cwd||home.cwd||''
  const matches=projects.flatMap(p=>p.roots.filter(r=>contains(r.path,root)).map(r=>({id:p.id,path:r.path}))).sort((a,b)=>b.path.length-a.path.length)
  const preferred=matches.find(r=>r.id===source.projectId&&norm(source.cwd)===norm(root))
  const projectId=preferred?.id||matches[0]?.id||(norm(root)===norm(source.cwd)?source.projectId:null)
  return {cwd:root,projectId}
 }
 async function history(){
  const list=await get('thread/list',{limit:100,currentAccountOnly:true,useStateDbOnly:true})
  return list.data.map(t=>({id:t.id,name:t.name||t.preview?.slice(0,52)||'Codex',...binding(t)}))
 }
 async function refresh(a,force=false){
  if(!a?.id||a.busy||a.loading||disposed)return
  const id=a.id,token=++a.epoch;a.loading=true
  try{
   const {thread:t}=await get('thread/read',{threadId:id,includeTurns:true})
   if(token!==a.epoch||a.busy||a.id!==id||!tabs.has(a.key))return
   const data={...binding(t),name:t.name||t.preview?.slice(0,44)||a.name,model:t.model,rows:transcript(t,gallery),external:running(t)}
   const hash=JSON.stringify(data)
   if(force||hash!==a.last){
    const changed=data.name!==a.name||data.cwd!==a.cwd
    Object.assign(a,data,{last:hash});gallery.prune(tabs);show(a);if(changed)save()
   }
  }finally{if(token===a.epoch)a.loading=false}
 }
 async function openExisting(row,activate=true){
  if(!row)return
  let a=find(row.id)
  if(!a)a=make(crypto.randomUUID(),row)
  if(activate)select(a)
  await refresh(a,true).catch(e=>fail(a,e))
 }
 async function sync(manual){
  const id=active()
  if(!manual&&(!id||id===home.id||home.busy||home.dirty||home.attached.length))return
  await loadProjects()
  const list=await history(),row=list.find(x=>x.id===id)||list.find(x=>norm(x.cwd)===norm(folder()))
  if(!manual&&(current!==home.key||home.busy||home.dirty||home.attached.length))return
  if(!row){if(manual)select(home);return}
  const existing=find(row.id)
  if(existing){if(manual)select(existing);return refresh(existing,true)}
  if(home.dirty||home.attached.length||home.busy||!id){
   if(manual)await openExisting(row)
   return
  }
  if(home.id&&home.id!==row.id){lastRoute=row.id;return openExisting(row)}
  Object.assign(home,row,{rows:[],loading:false,external:false,last:'',error:'',epoch:home.epoch+1})
  if(manual)select(home)
  await refresh(home,true);save()
 }
 async function init(){
  initializing=true
  try{
   const saved=ctx.workspaceState?.get('codev.tabs.v1')
   if(saved&&tabs.size===1){
    sequence=saved.sequence||0
    for(const a of saved.extra||[])if(a.key!=='home'&&!find(a.id))make(a.key,a)
    if(tabs.has(saved.current))current=saved.current
   }
   await loadProjects()
   const list=await history(),route=auto()?active():null
   lastRoute=route;const hit=list.find(x=>x.id===saved?.homeId&&!find(x.id))||list.find(x=>x.id===route&&!find(x.id))||list.find(x=>norm(x.cwd)===norm(folder())&&!find(x.id))
   if(hit&&!home.id)Object.assign(home,hit)
   if(!home.id)Object.assign(home,newBinding(home))
   for(const a of tabs.values())if(!a.id&&!a.projectId)Object.assign(a,newBinding(a))
   if(selected().id&&!selected().busy)await refresh(selected(),true)
   show(selected());save()
  }catch(e){show(selected());fail(selected(),e)}
  finally{initializing=false;for(const a of pending.splice(0))await run(a)}
 }
 async function approve(a,method,p){
  const tid=a.id
  if(method==='item/permissions/requestApproval')return {permissions:{},scope:'turn'}
  if(method==='item/tool/requestUserInput'&&p.threadId===tid){
   const answers={}
   for(const q of p.questions){
    const value=q.options?.length&&!q.isSecret?(await v.window.showQuickPick(q.options,{title:q.header,placeHolder:q.question,ignoreFocusOut:true}))?.label:await v.window.showInputBox({title:q.header,prompt:q.question,password:q.isSecret,ignoreFocusOut:true})
    answers[q.id]={answers:value?[value]:[]}
   }
   return {answers}
  }
  if(!method.startsWith('item/')||!method.endsWith('/requestApproval'))throw Error('unsupported')
  if(!['item/commandExecution/requestApproval','item/fileChange/requestApproval'].includes(method)||p.threadId!==tid)return {decision:'decline'}
  const yes=tr('仅允许这一次','Allow once')
  const answer=await v.window.showWarningMessage(tr('Codex 请求批准操作','Codex requests approval'),{modal:true,detail:[p.cwd,p.command,p.grantRoot,p.reason].filter(Boolean).join('\n')||method},yes)
  return {decision:answer===yes?'accept':'decline'}
 }

 function finish(a,err){
  if(!a.busy)return
  const w=a.writer
  a.busy=false;a.writer=null;a.turn=null;a.loading=false;a.epoch++
  if(current!==a.key)a.unread=true
  if(err)a.error=err.message||String(err)
  show(a);w?.dispose()
  if(a.id)setTimeout(()=>{if(!disposed&&tabs.has(a.key)&&!a.busy)refresh(a,true).catch(e=>fail(a,e))},650)
 }
 async function send(a,m){
  if(a.busy||m.id!==a.id||typeof m.text!=='string'||(!m.text.trim()&&!a.attached.length))return show(a)
  if(!v.workspace.isTrusted)throw Error(tr('请先确认工作区可信。','Workspace trust is required.'))
  a.busy=true;a.epoch++;a.loading=false;a.error='';strip()
  try{
   let cwd=a.cwd||folder()
   if(!cwd){const picked=await v.window.showOpenDialog({canSelectFolders:true,canSelectFiles:false,canSelectMany:false});cwd=picked?.[0]?.fsPath}
   if(!cwd||!fs.statSync(cwd).isDirectory())throw Error(tr('请先打开本地项目文件夹。','Open a local folder first.'))
   if(a.id&&running((await get('thread/read',{threadId:a.id,includeTurns:true})).thread))throw Error(tr('桌面端正在回复，请稍后再发送。','Desktop is working. Please wait.'))
   if(norm(folder())!==norm(cwd)){
    const yes=tr('在此目录继续','Continue here')
    if(await v.window.showWarningMessage(tr('对话目录与当前项目不同','Chat folder differs from the editor'),{modal:true,detail:cwd},yes)!==yes)return finish(a)
   }
   const early=[]
   function notify(method,p){
    if(a.writer!==writer||!a.busy||p.threadId!==a.id)return
    if(!a.turn){early.push([method,p]);return}
    if(p.turnId&&p.turnId!==a.turn)return
    if(method==='item/started'||method==='item/completed'){
     if(!p.item||p.item.type==='userMessage')return
     const row=asItem(p.item,gallery,method==='item/started',a.cwd)
     if(row){
      const idx=a.rows.findLastIndex(r=>r.itemId===row.itemId)
      if(idx>=0){
       if(!row.text&&a.rows[idx].text)row.text=a.rows[idx].text
       a.rows[idx]=row
      }else a.rows.push(row)
      if(current===a.key)tell('item',{key:a.key,row})
     }
     return
    }
    if(method==='turn/plan/updated'){
     const row={type:'checklist',itemId:'plan-'+p.turnId,plan:p.plan||[],text:p.explanation||''}
     const idx=a.rows.findIndex(r=>r.itemId===row.itemId)
     if(idx<0)a.rows.push(row);else a.rows[idx]=row
     if(current===a.key)tell('item',{key:a.key,row})
    }
    if(method==='item/agentMessage/delta'||method==='item/plan/delta'){
     let r=a.rows.findLast(x=>x.itemId===p.itemId)
     if(r?.itemId!==p.itemId){r={type:method==='item/plan/delta'?'plan':'answer',itemId:p.itemId,text:''};a.rows.push(r)}
     r.text+=p.delta
     if(current===a.key)tell('delta',{key:a.key,id:p.itemId,text:p.delta,type:r.type})
    }
    if(method==='turn/completed'&&p.turn.id===a.turn)finish(a,p.turn.error?Error(p.turn.error.message):null)
   }
   const writer=a.writer=new Server(notify,(k,p)=>approve(a,k,p))
   writer.child.on('exit',()=>{if(a.writer===writer)finish(a,Error(tr('Codex 已断开','Codex disconnected')))})
   const params={cwd,approvalPolicy:'on-request',sandbox:m.readOnly?'read-only':'workspace-write'}
   if(models.some(x=>x.id===m.model))params.model=m.model
   const fresh=!a.id
   if(fresh&&a.projectId)params.projectId=a.projectId
   const init=await writer.request(fresh?'thread/start':'thread/resume',fresh?params:{...params,threadId:a.id})
   if(a.writer!==writer)return
   if(!fresh&&init.thread.id!==a.id)throw Error('Codex thread mismatch')
   if(fresh&&find(init.thread.id))throw Error('Duplicate thread')
   if(init.cwd&&norm(init.cwd)!==norm(cwd))throw Error(tr('Codex 返回的目录不匹配，已取消发送。','Codex returned a different folder.'))
   a.id=init.thread.id;a.cwd=cwd
   if(fresh){a.name=m.text.trim().split('\n')[0].slice(0,42)||tr('图片对话','Image chat');save()}
   if(fresh&&a.projectId&&init.thread.projectId!==a.projectId)await writer.request('thread/metadata/update',{threadId:a.id,projectId:a.projectId})
   const sent=a.attached.slice()
   const input=[...(m.text.trim()?[{type:'text',text:m.text,text_elements:[]}]:[]),...sent.map(x=>x.input)]
   const result=await writer.request('turn/start',{threadId:a.id,input,cwd})
   if(a.writer!==writer)return
   a.turn=result.turn.id;a.attached.splice(0,sent.length);a.dirty=false
   a.rows.push(asItem({type:'userMessage',id:result.turn.id,content:input},gallery))
   tell('accepted',{key:a.key,id:a.id});show(a);save()
   for(const [k,p] of early)notify(k,p)
  }catch(e){finish(a,e)}
 }
 async function action(m){
  if(m.kind==='ready'){
   ready=true
   get('model/list',{limit:100}).then(r=>{models=r.data.filter(x=>!x.hidden).map(x=>({id:x.model,label:x.displayName}));tell('models',{models})}).catch(e=>fail(home,e))
   await init();return
  }
  if(m.kind==='getImage'){
   const src=await gallery.read(m.ref)
   tell('imageData',{ref:m.ref,src:src||null});return
  }
  if(m.kind==='pasteImages'){
   const dest=tabs.get(m.key)
   try{
    if(!dest||dest.busy&&!dest.turn)return
    const pasted=m.images.map(src=>gallery.pasted(src))
    dest.attached.push(...pasted);dest.error='';present(dest)
   }catch(err){if(dest)fail(dest,err)}
   finally{tell('pasteDone',{key:m.key,token:m.token})}
   return
  }
  if(m.kind==='dirty'){const a=tabs.get(m.key);if(a&&a.dirty!==!!m.value){a.dirty=!!m.value;strip()}return}
  if(m.kind==='select'){
   const a=tabs.get(m.key);if(!a)return
   select(a);return refresh(a,true).catch(e=>fail(a,e))
  }
  if(m.kind==='dismiss'){
   const a=tabs.get(m.key)
   if(!a||a===home)return
   if(a.busy){v.window.showInformationMessage(tr('请先停止此标签中的任务。','Stop this task before closing its tab.'));return}
   if(a.dirty||a.attached.length){
    const discard=tr('放弃草稿','Discard')
    if(await v.window.showWarningMessage(tr('关闭标签并放弃未发送的内容？','Discard this draft?'),{modal:true,detail:a.name},discard)!==discard)return
   }
   if(a.busy)return
   const prev=[...tabs.values()][[...tabs.keys()].indexOf(a.key)-1]
   tabs.delete(a.key);gallery.prune(tabs);tell('removed',{key:a.key})
   if(current===a.key){select(prev||home);await refresh(selected(),true)}else{strip();save()}
   return
  }
  const a=selected()
  if(m.kind==='new'){
   const next=make(crypto.randomUUID(),{...newBinding(a),name:tr('新对话 ','New chat ')+(++sequence),model:a.model})
   select(next);return
  }
  if(m.kind==='sync')return sync(true)
  if(m.kind==='history'){
   const rows=await history()
   const pick=await v.window.showQuickPick(rows.map(r=>({label:r.name,description:r.cwd,id:r.id})),{title:tr('Codex 对话历史','Codex history'),matchOnDescription:true})
   if(pick)await openExisting(rows.find(r=>r.id===pick.id))
   return
  }
  if(m.key&&m.key!==current)return
  if(m.kind==='send')return send(a,m)
  if(m.kind==='stop'&&a.turn&&a.writer)return a.writer.request('turn/interrupt',{threadId:a.id,turnId:a.turn})
  if(m.kind==='copy'&&typeof m.text==='string')return v.env.clipboard.writeText(m.text)
  if(m.kind==='folder')return v.commands.executeCommand('vscode.openFolder',a.cwd?v.Uri.file(a.cwd):undefined,{forceNewWindow:true})
  if(m.kind==='review')return v.commands.executeCommand('workbench.view.scm')
  if(m.kind==='desktop'){
   const uri=a.id&&/^[0-9a-f-]{36}$/i.test(a.id)?'codex://threads/'+a.id:'codex://'
   if(!await v.env.openExternal(v.Uri.parse(uri)))throw Error(tr('无法打开 Codex 桌面端。','Unable to open Codex desktop.'))
   return
  }
  if(m.kind==='settings')return v.commands.executeCommand('workbench.action.openSettings','@ext:codev.codex-chat')
  if(m.kind==='close')return v.commands.executeCommand('workbench.action.closeAuxiliaryBar')
  if(a.busy&&!a.turn)return
  const attached=a.attached
  if(m.kind==='remove'){attached.splice(m.index,1);gallery.prune(tabs)}
  if(m.kind==='context'){
   const e=v.window.activeTextEditor
   if(!e||e.selection.isEmpty)throw Error(tr('请先选中一段代码。','Select code first.'))
   const name=path.basename(e.document.fileName)+':'+(e.selection.start.line+1)
   attached.push({name,input:{type:'text',text:name+'\n'+e.document.getText(e.selection),text_elements:[]}})
  }
  if(m.kind==='attach'){
   const files=await v.window.showOpenDialog({canSelectMany:true,canSelectFolders:false})
   for(const f of files||[]){
    const name=path.basename(f.fsPath)
    attached.push({name,input:/\.(png|jpe?g|webp|gif)$/i.test(name)?{type:'localImage',path:f.fsPath}:{type:'mention',name,path:f.fsPath}})
   }
  }

  present(a)
 }
 async function run(m){
  if(initializing&&m.kind!=='dirty'&&m.kind!=='ready'){pending.push(m);return}
  const a=selected()
  try{await action(m)}catch(e){fail(a,e);if(!a.busy)tell('retry',{key:a.key})}
 }
 const provider={resolveWebviewView(x){
  view=x;ready=false
  const web=x.webview,base=ctx.extensionUri
  web.options={enableScripts:true,localResourceRoots:[base]}
  const asset=f=>web.asWebviewUri(v.Uri.joinPath(base,f)).toString()
  web.onDidReceiveMessage(run)
  x.onDidDispose(()=>{if(view===x){ready=false;view=null}})
  web.html=fs.readFileSync(path.join(ctx.extensionPath,'chat.html'),'utf8').replaceAll('__SOURCE__',web.cspSource).replaceAll('__LANG__',zh?'zh':'en').replaceAll('__NONCE__',crypto.randomBytes(18).toString('hex')).replace(/ASSET\(([^)]+)\)/g,(_,f)=>asset(f))
 }}
 ctx.subscriptions.push(v.window.registerWebviewViewProvider('codev.dialog',provider,{webviewOptions:{retainContextWhenHidden:true}}))
 const focus=()=>v.commands.executeCommand('codev.dialog.focus')
 const reveal=async kind=>{await focus();if(ready)return run({kind});pending.push({kind})}
 for(const [cmd,kind] of Object.entries({newChat:'new',history:'history',sync:'sync',context:'context',toggleChat:'toggle'})){
  ctx.subscriptions.push(v.commands.registerCommand('codev.'+cmd,()=>kind==='toggle'?(view?.visible?v.commands.executeCommand('workbench.action.closeAuxiliaryBar'):focus()):reveal(kind)))
 }

 let lastPoll=0
 const timer=setInterval(async()=>{
  if(!view?.visible||!ready||initializing)return
  if(Date.now()-lastPoll<(selected().external?1100:3000))return
  lastPoll=Date.now()
  const a=selected()
  try{
   if(a===home&&auto()&&active()&&active()!==a.id&&active()!==lastRoute&&!a.busy&&!a.dirty&&!a.attached.length&&!find(active()))await sync(false)
   else await refresh(a)
  }catch(e){if(!reader||reader.closed)fail(a,e)}
 },600)
 ctx.subscriptions.push({dispose(){disposed=true;clearInterval(timer);reader?.dispose();for(const a of tabs.values())a.writer?.dispose()}})
 const button=v.window.createStatusBarItem(v.StatusBarAlignment.Right,500)
 button.command='codev.toggleChat';button.text='$(comment-discussion) Codex';button.tooltip='Codex  ·  Ctrl+L';button.show();ctx.subscriptions.push(button)
 if(!ctx.globalState.get('shown')){ctx.globalState.update('shown',true);focus().catch(()=>{})}
}
module.exports={activate}


