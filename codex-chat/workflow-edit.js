'use strict'
const path=require('node:path'),crypto=require('node:crypto')
module.exports=function createEditor(v,scope,t,review,onSave,journal){
 const ws=v.workspace
 return async({file,before,after,valid,signal,agent})=>{
   const doc=await ws.openTextDocument(v.Uri.file(file)),version=doc.version
   const text=doc.getText()
   if(doc.isDirty||!valid(text))return {message:'Unsaved or changed file. Ask the user to save, then read again.'}
   const eol=doc.eol===v.EndOfLine.CRLF?'\r\n':'\n'
   before=before.replace(/\r?\n/g,eol);after=after.replace(/\r?\n/g,eol)
   const pos=text.indexOf(before)
   if(pos<0||pos!==text.lastIndexOf(before)||before===after)return {message:'Use a unique exact match and a different replacement.'}
   const id=crypto.randomUUID()
   const cancel=()=>v.commands.executeCommand('codev.cancelReview',id).catch(()=>{})
   signal.throwIfAborted()
   signal.addEventListener('abort',cancel,{once:true})
   try{
    const yes=review?await review({file,before,after,agent,signal}):await v.commands.executeCommand('codev.reviewOperation',{id,file:true,name:agent.role,service:agent.model,cwd:scope,root:file,reason:t('将替换以下内容并保存文件','Replace the following text and save the file'),command:'--- '+path.relative(scope,file)+'\n'+before+'\n+++ '+path.relative(scope,file)+'\n'+after})
    signal.throwIfAborted()
    if(yes!==true)return {message:'Denied. Do not retry.'}
    if(doc.isClosed||doc.isDirty||doc.version!==version||!valid(doc.getText())||!valid(await require('node:fs/promises').readFile(file,'utf8')))return {message:'File changed. Read again.'}
    const change=new v.WorkspaceEdit()
    change.replace(doc.uri,new v.Range(doc.positionAt(pos),doc.positionAt(pos+before.length)),after)
    signal.throwIfAborted()
    const commit=journal?.before(file,text,text.slice(0,pos)+after+text.slice(pos+before.length))
    if(!await ws.applyEdit(change)||doc.getText()!==text.slice(0,pos)+after+text.slice(pos+before.length))return {message:'Edit not saved. Check editor.'}
    if(!await doc.save())return {message:'Applied in editor, save failed.'}
    const disk=await require('node:fs/promises').readFile(file,'utf8')
    if(doc.isDirty||disk!==doc.getText()||disk===text)return {message:'Saved change could not be verified. Read again.'}
    commit?.(disk)
    onSave?.(agent,file,text,disk)
    return {saved:true,message:t('已保存 ','Saved ')+path.relative(scope,file)}
   }finally{signal.removeEventListener('abort',cancel)}
  }
}
