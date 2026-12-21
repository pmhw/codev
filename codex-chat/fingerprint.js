'use strict'
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os')
const crypto=require('node:crypto'),zlib=require('node:zlib'),{endpoint}=require('./team-engine')
const source=path.join(__dirname,'node_modules','lmfpd-data')
const bank=require('./node_modules/lmfpd-data/bundle.json')
let loading
// SDK 0.3's local source expects the decoded detector alongside the model index.
async function load(){
 const sdk=await import('lmfpd-sdk')
 const name='shared_detector.bin',file=bank.files[name]
 const chunks=await Promise.all(file.parts.map(part=>fs.readFile(path.join(source,'chunks',part))))
 const raw=zlib.zstdDecompressSync(Buffer.concat(chunks),{maxOutputLength:32*1024*1024})
 if(crypto.createHash('sha256').update(raw).digest('hex')!==file.sha256)throw Error('Invalid reference bank')
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'codev-fp-'))
 try{
  await fs.writeFile(path.join(dir,name),raw)
  await fs.writeFile(path.join(dir,'unified_bank.json'),JSON.stringify(bank))
  return await sdk.loadDetector({source:dir})
 }finally{await fs.rm(dir,{recursive:true,force:true})}
}
async function score(samples){
 loading??=load().catch(e=>{loading=null;throw e})
 const a=(await loading).analyze(samples)
 return {decision:a.decision,used:a.used_outputs,checks:a.diagnostics,top:a.results.slice(0,5).map(r=>({
  name:r.display_name||r.model,family:r.family_name,probability:a.decision==='scored'?r.probability:null,score:r.score
 }))}
}
function create(library,t){
 const pending=new Map(),prompts=new Set()
 return async m=>{
  const id=m.session
  if(m.action==='new'){
   const {generateChallenges}=await import('lmfpd-sdk')
   const batch=generateChallenges(3)
   for(const p of batch)prompts.add(p.prompt)
   while(prompts.size>60)prompts.delete(prompts.values().next().value)
   return {prompts:batch,models:bank.models.map(x=>x.display_name),date:bank.built_at.slice(0,10)}
  }
  if(m.action==='cancel'){pending.get(id)?.abort();return {}}
  if(m.action==='score'){
   if(!Array.isArray(m.samples)||m.samples.length!==3||m.samples.some(s=>!Number.isInteger(s?.expected_count)||s.expected_count<1||s.expected_count>500||typeof s.text!=='string'||s.text.length>16000))throw Error('Invalid samples')
   return score(m.samples.map(({text,expected_count})=>({text,expected_count})))
  }
  if(m.action!=='sample'||typeof id!=='string'||!id||pending.has(id)||!prompts.has(m.prompt))throw Error('Invalid request')
  const c=new AbortController()
  pending.set(id,c)
  try{
   const p=(await library.list()).find(x=>x.id===m.provider)
   if(!p||!p.models.includes(m.model)||p.disabled?.includes(m.model))throw Error(t('请选择已启用的模型','Choose an enabled model'))
   const key=await library.key({source:'api',provider:p.id,base:p.base})
   const headers={'Content-Type':'application/json'}
   if(key)headers.Authorization='Bearer '+key
   const signal=AbortSignal.any([c.signal,AbortSignal.timeout(120000)])
   const r=await fetch(endpoint(p.base),{method:'POST',headers,redirect:'error',signal,
    body:JSON.stringify({model:m.model,stream:false,messages:[{role:'user',content:m.prompt}]})})
   if(!r.ok){await r.body?.cancel();throw Error('HTTP '+r.status)}
   const chunks=[];let size=0
   for await(const chunk of r.body){chunks.push(chunk);size+=chunk.length;if(size>512000)throw Error('Response too large')}
   const data=JSON.parse(Buffer.concat(chunks).toString()),text=data.choices?.[0]?.message?.content
   if(typeof text!=='string'||!text.trim()||text.length>16000)throw Error('Invalid output')
   return {text,reported:typeof data.model==='string'?data.model.slice(0,160):''}
  }catch(e){
   if(/^HTTP \d{3}$/.test(e.message))throw e
   if(e.name==='TimeoutError')throw Error(t('采样超时','Sample timed out'))
   throw Error(t('采样失败，请检查接口与已启用模型','Sampling failed. Check the endpoint and enabled model.'))
  }finally{pending.delete(id)}
 }
}
module.exports={create,score}
