'use strict'
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto')
const {endpoint}=require('./team-engine')
const key='codev.workflowReads.v1'
function scope(root,agents){
 const recipients=agents.filter(a=>a.enabled).map(a=>JSON.stringify([a.source==='codex'?'codex':endpoint(a.base),a.provider||'',a.model])).sort()
 return crypto.createHash('sha256').update(JSON.stringify([fs.realpathSync(root),recipients])).digest('hex')
}
function access(store,root,agents){
 const id=scope(root,agents)
 return {
  allowed:()=>[true,'full'].includes(store.get(key,{})[id]),
  mode:()=>({true:'read',full:'full'})[store.get(key,{})[id]]||'ask',
  async set(on){
   const grants={...store.get(key,{})}
   if(on)grants[id]=on==='full'?'full':true
   else delete grants[id]
   await store.update(key,grants)
  }
 }
}
function visible(name){
 return !!name&&!path.isAbsolute(name)&&!/(^|\/)(?:\.|node_modules(?:\/|$)|dist\/|build\/|coverage\/|vendor\/|.*(?:secret|credential|password|private[-_]?key)|.*\.(?:pem|p12|pfx|key|keystore)$)/i.test(name)
}
function fileIndex(v,root){
 const ws=v.workspace
 let list
 const load=async()=>{
  const uris=await ws.findFiles(new v.RelativePattern(root,'**/*'),'**/{.git,node_modules,dist,build,coverage,vendor,.env*,.ssh}/**')
  return uris.filter(u=>u.scheme==='file').map(u=>path.relative(root,u.fsPath).split(path.sep).join('/')).filter(visible).sort()
 }
 return {
  spec:{description:'Search the full project file index by case-insensitive filename or path substring. Use empty query for all. Continue at next offset.',parameters:{type:'object',properties:{query:{type:'string'},offset:{type:'integer',minimum:0}},additionalProperties:false}},
  async run({query='',offset=0}={},signal){
   signal.throwIfAborted()
   if(!ws.isTrusted)throw Error('Workspace trust required')
   const all=await (list??=load())
   signal.throwIfAborted()
   if(!ws.isTrusted)throw Error('Workspace trust required')
   const q=String(query).toLowerCase()
   const matches=q?all.filter(f=>f.toLowerCase().includes(q)):all
   const start=Number.isSafeInteger(offset)&&offset>=0?offset:0
   let text='',i=start
   while(i<matches.length&&text.length+matches[i].length<18500)text+=matches[i++]+'\n'
   return '['+matches.length+' files'+(i<matches.length?' | next offset='+i:'')+']\n'+text.trimEnd()
  }
 }
}
module.exports={access,key,fileIndex,visible}
