'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const key='codev.commitModel.v1'

function preferences(ws,ctx,dir=path.join(os.homedir(),'.codev','commit-models')){
 function location(){
  const uri=ws.workspaceFile||(ws.workspaceFolders?.length===1&&ws.workspaceFolders[0].uri)
  if(uri?.scheme!=='file')return
  const name=path.resolve(uri.fsPath)
  return path.join(dir,hash(process.platform==='win32'?name.toLowerCase():name)+'.json')
 }
 function persist(file,choice){
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const tmp=file+'.'+crypto.randomUUID()
  const value=choice?{id:choice.id,endpoint:hash(choice.base)}:{codex:true}
  fs.writeFileSync(tmp,JSON.stringify(value),{mode:0o600,flag:'wx'})
  try{fs.renameSync(tmp,file)}finally{fs.rmSync(tmp,{force:true})}
 }
 function read(){
  const file=location(),old=ctx.workspaceState.get(key)
  if(file){
   try{
    const data=JSON.parse(fs.readFileSync(file,'utf8'))
    if(data.codex===true)return
    if(typeof data.id==='string'&&typeof data.endpoint==='string')return data
    return {unavailable:true}
   }catch(err){
    if(err.code!=='ENOENT')return {unavailable:true}
    if(old?.id&&old.base)try{persist(file,old)}catch{}
   }
  }
  return old
 }
 async function save(opt){
  const choice=opt?{id:opt.id,base:opt.base}:undefined
  const file=location()
  if(file)persist(file,choice)
  await ctx.workspaceState.update(key,choice)
 }
 return {read,save}
}
function resolve(choice,options,records){
 if(!choice?.id)return
 const matching=options.filter(o=>choice.endpoint?hash(o.base)===choice.endpoint:o.base===choice.base)
 const exact=matching.find(o=>o.id===choice.id)
 if(exact)return exact
 // Only recover a regenerated provider ID, never bypass a disabled model.
 if(records.some(r=>choice.id.startsWith('api:'+r.id+':')))return
 const model=choice.id.slice(choice.id.lastIndexOf(':')+1)
 const candidates=matching.filter(o=>encodeURIComponent(o.label)===model)
 if(candidates.length===1)return candidates[0]
}
module.exports={preferences,resolve}
