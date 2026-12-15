'use strict'
const {endpoint,secretId}=require('./team-engine')
const crypto=require('node:crypto')
const catalogKey='codev.connections.v1'
module.exports=function catalog(ctx){
 const all=()=>ctx.globalState.get(catalogKey,[])
 const keyFor=p=>secretId(p.id,p.base)
 const lookup=a=>all().find(p=>p.id===a.provider&&endpoint(p.base)===endpoint(a.base))
 async function list(){
  return Promise.all(all().map(async p=>({...p,has:!!await ctx.secrets.get(keyFor(p))})))
 }
 async function bind(agents){
  const records=all().map(p=>({...p,models:[...p.models]}))
  for(const a of agents){
   if(a.source==='codex'||!a.base)continue
   const url=endpoint(a.base)
   let record=records.find(p=>p.id===a.provider&&endpoint(p.base)===url)
   if(!record&&!a.provider){
    const legacy=await ctx.secrets.get(secretId(a.id,a.base))
    for(const candidate of records.filter(p=>endpoint(p.base)===url)){
     const existing=await ctx.secrets.get(keyFor(candidate))
     if(!legacy||legacy===existing){record=candidate;break}
    }
    if(!record&&legacy)record={id:a.id,base:a.base,models:[]}
   }
   if(!record)record={id:crypto.randomUUID(),base:a.base,models:[]}
   if(!records.includes(record))records.push(record)
   if(a.model&&!record.models.includes(a.model))record.models.push(a.model)
   a.provider=record.id
  }
  await ctx.globalState.update(catalogKey,records)
 }
 async function key(a){
  if(a.source==='codex')return
  const record=lookup(a)
  if(record)return ctx.secrets.get(keyFor(record))
  if(!a.provider&&a.base){
   const item=all().find(p=>endpoint(p.base)===endpoint(a.base))
   if(item)return ctx.secrets.get(keyFor(item))
  }
 }
 async function set(a,value){
  const record=lookup(a)
  if(!record)throw Error('Save connection first')
  if(value)await ctx.secrets.store(keyFor(record),value)
  else await ctx.secrets.delete(keyFor(record))
 }
 async function saveModels(a,ids,enabled,secret){
  const records=all().map(p=>({...p,models:[...p.models]}))
  let p=records.find(p=>p.id===a.provider&&endpoint(p.base)===endpoint(a.base))
  if(!p){
   if(a.provider||records.some(x=>endpoint(x.base)===endpoint(a.base)))throw Error('Select the saved endpoint')
   p={id:crypto.randomUUID(),base:a.base,models:[]}
   records.push(p)
  }
  const valid=x=>typeof x==='string'&&x.trim()&&x.length<=160
  const known=new Set(ids.filter(valid).map(x=>x.trim()))
  if(!known.size)throw Error('Missing model ID')
  const on=new Set(enabled.filter(valid).map(x=>x.trim()))
  const disabled=new Set(p.disabled||[])
  for(const id of known)if(on.has(id))disabled.delete(id);else disabled.add(id)
  p.models=[...new Set([...p.models,...known])]
  p.disabled=[...disabled]
  if(secret)await ctx.secrets.store(keyFor(p),secret)
  await ctx.globalState.update(catalogKey,[p,...records.filter(x=>x!==p)])
 }
 return {bind,list,key,set,saveModels}
}
