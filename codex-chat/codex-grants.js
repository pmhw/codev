'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
function inside(root,dir){
 const rel=path.relative(root,fs.realpathSync(dir))
 return !path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)
}
function projectFile(root,name){
 if(!name||typeof name!=='string')return false
 let file=path.resolve(root,name)
 for(;;){
  try{fs.lstatSync(file);return inside(root,file)}
  catch(e){
   if(e.code!=='ENOENT'||path.dirname(file)===file)return false
   file=path.dirname(file)
  }
 }
}
module.exports=function grants(v,state,ask){
 const epochs=new Map(),queues=new Map()
 function scope(cwd){
  try{
   if(!cwd||!v.workspace.isTrusted)return
   const folder=v.workspace.getWorkspaceFolder(v.Uri.file(cwd))
   const root=fs.realpathSync(cwd)
   if(folder?.uri.scheme!=='file'||!inside(fs.realpathSync(folder.uri.fsPath),root))return
   return 'codev.codexGrants.v1.'+crypto.createHash('sha256').update(root).digest('hex')
  }catch{return}
 }
 const epoch=key=>epochs.get(key)||0
 function mode(key,writer){
  if(key&&state.get(key)===true)return 'full'
  return key&&writer?.taskGrant===key&&writer.grantEpoch===epoch(key)?'task':'ask'
 }
 async function manage(a,cwd){
  const key=scope(cwd)
  if(!key)return false
  const choice=await ask(a,{codex:true,manage:true,cwd,mode:mode(key,a.writer)})
  if(scope(cwd)===key&&['full','ask'].includes(choice)){
   epochs.set(key,epoch(key)+1)
   await state.update(key,choice==='full'?true:undefined)
  }
  return true
 }
 function review(tab,writer,p,file){
  const cwd=writer.project
  const eligible=()=>{
   try{
    if(writer.readOnly||p.networkApprovalContext||p.additionalPermissions)return
    const key=scope(cwd)
    if(!key||!inside(fs.realpathSync(cwd),p.cwd||cwd)||p.grantRoot&&!inside(fs.realpathSync(cwd),p.grantRoot))return
    if(file&&p.files?.some(name=>!projectFile(fs.realpathSync(cwd),name)))return
    return key
   }catch{return}
  }
  const key=eligible(),slot=key||writer
  const live=()=>v.workspace.isTrusted&&tab().writer===writer&&!writer.closed&&!writer.stopping&&
   writer.ownedId===p.threadId&&(!tab().turn||!p.turnId||tab().turn===p.turnId)
  const run=async()=>{
   if(!live()||eligible()!==key)return false
   if(key&&mode(key,writer)!=='ask')return true
   const generation=epoch(key)
   const choice=await ask(tab(),{codex:true,cwd,file,remember:!!key,command:p.command,reason:p.reason,
    root:p.grantRoot||p.cwd,files:p.files,extra:p.additionalPermissions||p.networkApprovalContext},writer.cancel.signal)
   if(!live()||generation!==epoch(key)||eligible()!==key)return false
   if(choice==='once')return true
   if(!key)return false
   if(choice==='task'){writer.taskGrant=key;writer.grantEpoch=generation;return true}
   if(choice!=='full')return false
   await state.update(key,true)
   return live()&&generation===epoch(key)&&eligible()===key
  }
  const pending=(queues.get(slot)||Promise.resolve()).then(run).catch(()=>false)
  queues.set(slot,pending)
  return pending.finally(()=>{if(queues.get(slot)===pending)queues.delete(slot)})
 }
 return {review,manage}
}
