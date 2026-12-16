'use strict'
const path=require('node:path'),fs=require('node:fs')
const {target}=require('./provider-agent')
function merge(rows,prior){
 const local=prior.filter(r=>r.flowAt!==undefined)
 if(!local.length)return rows
 const ids=new Set(rows.map(r=>r.itemId).filter(Boolean))
 const groups=new Map()
 for(const r of local){
  const key=ids.has(r.flowAt)?r.flowAt:''
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(r)
 }
 const result=groups.get('')||[]
 for(const r of rows){
  result.push(r)
  if(groups.has(r.itemId)){result.push(...groups.get(r.itemId));groups.delete(r.itemId)}
 }
 return result
}
function describe(template){
 const roles=template.agents.filter(a=>a.enabled)
 return {id:template.id,name:template.name,count:roles.length,members:roles.map(a=>({role:a.role,model:a.model,source:a.source==='codex'?'Codex':'API'}))}
}
const source=/\.(?:[cm]?[jt]sx?|vue|svelte|html?|css|scss|less|py|go|rs|java|kt|swift|dart|rb|php|c|cpp|h|hpp|cs|md|json|xml|sql|toml|ya?ml)$/i
// Diagnostics are live workspace data, independent of the editor snapshot used for edits.
function diagnosticTool({v,root,editor,changed,approve,event}){
 const ws=v.workspace,base=fs.realpathSync(root)
 const active=editor?.document.uri.scheme==='file'?editor.document.uri.fsPath:undefined
 const {visible}=require('./project-index')
 const unavailable='Diagnostics unavailable. Continue with approved source inspection. Do not claim checks passed.'
 return {
  spec:{description:'Current editor diagnostics for one project-relative source path. Omit path for the most recently changed file or original editor file. Empty diagnostics are not proof of passing tests.',parameters:{type:'object',properties:{path:{type:'string'}},additionalProperties:false}},
  async run(args,signal,agent){
   signal.throwIfAborted()
   const project=agent.tools.includes('files')
   const fallback=(project&&changed().at(-1))||active
   const name=args?.path??(fallback&&path.relative(base,fallback))
   if(!ws.isTrusted||typeof name!=='string'||!source.test(name)||!visible(name.split('\\').join('/')))return unavailable
   let file
   try{file=target(base,name,false)}catch{return unavailable}
   const uri=v.Uri.file(file)
   if(!ws.getWorkspaceFolder(uri)||!project&&file!==active)return unavailable
   if(!await approve({file,agent,signal}))return 'Diagnostics sharing declined. Do not retry.'
   signal.throwIfAborted()
   try{
    if(!ws.isTrusted||!ws.getWorkspaceFolder(uri)||target(base,name,false)!==file)return unavailable
    const diagnostics=v.languages.getDiagnostics(uri).slice(0,60).map(d=>({line:d.range.start.line+1,severity:d.severity,message:d.message.slice(0,500)}))
    event({type:'tool',name:'✓ '+name+' · '+diagnostics.length+' diagnostics'})
    return JSON.stringify({path:name,diagnostics,scope:'Current editor diagnostics only, not a build or test.'})
   }catch{return unavailable}
  }
 }
}
function projectTools({tools,agents,root,ws,approve,event,edit,perRead=false}){
 const enabled=agents.filter(a=>a.enabled&&a.tools.includes('files'))
 if(!enabled.length)return
 if(!root||!ws.isTrusted)throw Error('Open a trusted project')
 const base=fs.realpathSync(root)
 const hashes=new Map()
 const hash=text=>require("node:crypto").createHash("sha256").update(text).digest("hex")
 let permission
 const {visible}=require('./project-index')
 tools.read_project={
  spec:{description:'Read one source file from the current project using a relative path from files. Use offset (character index) to continue and query to locate text inside a large file. Use the returned next offset until the relevant section is verified. If declined do not retry.',parameters:{type:'object',properties:{path:{type:'string'},offset:{type:'integer',minimum:0},query:{type:'string'}},required:['path'],additionalProperties:false}},
  async run(args,signal,agent){
   signal.throwIfAborted()
   const name=args.path
   if(!ws.isTrusted||typeof name!=='string'||!source.test(name)||!visible(name.split('\\').join('/')))return 'Restricted file.'
   let file
   try{file=target(base,name,false)}catch{return 'Invalid or missing project file.'}
   if(perRead)permission=Promise.resolve(approve(file,agent,signal))
   else permission??=Promise.resolve(approve())
   if(!await permission||!ws.isTrusted)return 'Source sharing declined. Do not retry.'
   signal.throwIfAborted()
   try{
    if(target(base,name,false)!==file)return 'File changed.'
    const stat=await fs.promises.stat(file)
    if(!stat.isFile()||stat.size>5000000)return 'Not a text file under 5 MB.'
    if(target(base,name,false)!==file)return 'File changed.'
    const text=await fs.promises.readFile(file,'utf8')
    signal.throwIfAborted()
    if(!ws.isTrusted||text.includes('\0'))return 'Restricted or binary file.'
    hashes.set(file,hash(text))
    let start=Number.isSafeInteger(args.offset)&&args.offset>=0?args.offset:0
    if(args.query){
     const hit=text.indexOf(String(args.query),start)
     if(hit<0)return 'No match at or after offset '+start
     start=Math.max(start,hit-1500)
    }
    const size=args.compact?(args.query?5200:10000):18500
    const end=Math.min(text.length,start+size)
    if(start>=text.length)return 'End of file.'
    const range=text.length>size?' ['+start+'–'+end+' / '+text.length+']':''
    event({type:'tool',name:'✓ '+path.relative(base,file)+range})
    return text.slice(start,end)+(end<text.length?'\n[more: read_project offset='+end+']':'')
   }catch{signal.throwIfAborted();return 'File unavailable.'}
  }
 }
 for(const a of enabled)a.tools.push('read_project')
 if(!edit)return
 tools.edit_project={
  spec:{description:'Apply one exact replacement to an existing project source file after read_project and user review. Use a unique before block and the complete replacement after block. Do not retry a refusal.',parameters:{type:'object',additionalProperties:false,required:['path','before','after'],properties:{path:{type:'string'},before:{type:'string'},after:{type:'string'}}}},
  async run({path:name,before,after},signal,agent){
   signal.throwIfAborted()
   if(!ws.isTrusted||!agent?.tools.includes('edit_project')||typeof name!=='string'||!source.test(name)||!visible(name.split('\\').join('/')))return 'Restricted file.'
   if(!before||typeof before!=='string'||typeof after!=='string'||before===after||before.length+after.length>60000)return 'Invalid replacement.'
   let file
   try{file=target(base,name,false)}catch{return 'Invalid project path.'}
   const valid=text=>ws.isTrusted&&hashes.get(file)===hash(text)&&target(base,name,false)===file
   if(!hashes.has(file))return 'Read this file first with read_project.'
   const result=await edit({file,before,after,valid,signal,agent})
   if(result.saved){
    hashes.delete(file)
    event({type:'tool',name:'✓ '+result.message})
   }
   return result.message
  }
 }
}
module.exports={merge,describe,projectTools,diagnosticTool}
