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
function projectTools({tools,agents,root,ws,approve,event}){
 const enabled=agents.filter(a=>a.enabled&&a.tools.includes('files'))
 if(!enabled.length)return
 if(!root||!ws.isTrusted)throw Error('Open a trusted project')
 const base=fs.realpathSync(root)
 let permission
 const seen=new Map()
 tools.read_project={
  spec:{description:'Read one source file from the current project using a relative path from files. The user must approve project source sharing for this task. If declined do not retry.',parameters:{type:'object',properties:{path:{type:'string'}},required:['path'],additionalProperties:false}},
  async run(args,signal){
   signal.throwIfAborted()
   const name=args.path
   if(!ws.isTrusted||typeof name!=='string'||!source.test(name)||/(^|[\\/])(?:\.|node_modules[\\/]|dist[\\/]|build[\\/]|.*(?:secret|credential|password|private[-_]?key))/i.test(name))return 'Restricted file.'
   let file
   try{file=target(base,name,false)}catch{return 'Invalid or missing project file.'}
   if(seen.has(file)){event({type:'tool',name:'✓ '+path.relative(base,file)});return seen.get(file)}
   if(seen.size>=10)return 'Source read limit reached.'
   permission??=Promise.resolve(approve())
   if(!await permission||!ws.isTrusted)return 'Source sharing declined. Do not retry.'
   signal.throwIfAborted()
   try{
    if(seen.size>=10)return 'Source read limit reached.'
    if(target(base,name,false)!==file)return 'File changed.'
    const stat=fs.statSync(file)
    if(!stat.isFile()||stat.size>1000000)return 'Not a text file under 1 MB.'
    const text=fs.readFileSync(file,'utf8')
    if(text.includes('\0'))return 'Binary file.'
    const result=text.length>19800?text.slice(0,19800)+'\n[truncated]':text
    seen.set(file,result)
    event({type:'tool',name:'✓ '+path.relative(base,file)})
    return result
   }catch{return 'File unavailable.'}
  }
 }
 for(const a of enabled)a.tools.push('read_project')
}
module.exports={merge,describe,projectTools}
