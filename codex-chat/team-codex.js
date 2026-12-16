'use strict'
const Server=require('./server'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
async function listModels(){
 const s=new Server()
 try{
  const models=[]
  let cursor
  do{
   const page=await s.request('model/list',{limit:100,cursor})
   for(const x of page.data)if(!x.hidden)models.push({id:x.model,label:x.displayName||x.model,default:!!x.isDefault,levels:(x.supportedReasoningEfforts||[]).map(level=>level.reasoningEffort)})
   cursor=page.nextCursor
  }while(cursor&&models.length<500)
  return models
 }finally{s.dispose()}
}
async function runCodex(a,messages,registry,io,probe=false,Client=Server){
 const controller=new AbortController(),signal=AbortSignal.any([io.signal,controller.signal])
 let timer,started,remaining=(a.timeout||300)*1000,pending=0
 function resume(){
  started=Date.now()
  timer=setTimeout(()=>controller.abort(new DOMException('Timed out','TimeoutError')),Math.max(1,remaining))
  timer.unref()
 }
 signal.throwIfAborted()
 const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'codev-agent-'))
 const names=new Map(a.tools.map(k=>['codev_'+k,k]))
 const dynamicTools=[...names].map(([name,key])=>({type:'function',name,description:registry[key].spec.description,inputSchema:registry[key].spec.parameters}))
 let threadId,turnId,calls=0,resolve,reject
 const outputs=new Map()
 const done=new Promise((yes,no)=>{resolve=yes;reject=no})
 done.catch(()=>{})
 const onAbort=()=>reject(signal.reason)
 signal.addEventListener('abort',onAbort,{once:true})
 function notify(method,p){
  if(!threadId||p.threadId!==threadId)return
  if(method==='item/completed'&&p.item?.type==='agentMessage'&&p.item.text)outputs.set(p.item.id,p.item.text)
  if(method==='item/agentMessage/delta'&&!signal.aborted){
   outputs.set(p.itemId,(outputs.get(p.itemId)||'')+p.delta)
   if(!probe)io.event({type:'delta',text:p.delta})
  }
  if(method==='turn/completed'){
   if(p.turn.status!=='completed')return reject(Error(p.turn.error?.message||'Codex '+p.turn.status))
   const final=p.turn.items?.filter(x=>x.type==='agentMessage'&&x.text).at(-1)?.text||[...outputs.values()].at(-1)
   if(!final?.trim())return reject(Error('Empty Codex response'))
   resolve(final.trim().slice(0,50000))
  }
 }
 async function tool(method,p){
  if(method!=='item/tool/call')return {decision:'decline'}
  const key=names.get(p.tool)
  if(!key||p.threadId!==threadId||signal.aborted||++calls>24)return {success:false,errorMessage:'Tool unavailable'}
  try{
   io.event({type:'tool',name:p.arguments?.path?(key==='edit_project'?'Edit ':'Read ')+String(p.arguments.path).slice(0,300):key,role:a.role})
   if(!pending++){clearTimeout(timer);remaining-=Date.now()-started}
   let result
   try{result=await registry[key].run(p.arguments||{},signal,a)}
   finally{if(!--pending&&!signal.aborted)resume()}
   return {success:true,contentItems:[{type:'inputText',text:String(result).slice(0,20000)}]}
  }catch(e){return {success:false,errorMessage:String(e.message).slice(0,240)}}
 }
 const server=new Client(notify,tool)
 server.child.once('exit',()=>reject(Error('Codex disconnected')))
 try{
  resume()
  const init=await server.request('thread/start',{ephemeral:true,model:a.model,allowProviderModelFallback:false,cwd,sandbox:'read-only',approvalPolicy:'never',dynamicTools,
   config:{'features.shell_tool':false,'features.multi_agent':false,'features.apps':false,web_search:'disabled'},
   developerInstructions:messages[0].content+'\nUse only the explicitly provided codev_ tools. Do not run commands, browse, delegate or access local files directly. Return your deliverable as the final answer.'})
  threadId=init.thread.id
  signal.throwIfAborted()
  if(init.model&&init.model!==a.model)throw Error('Codex returned a different model: '+init.model)
  if(probe)return init.model
  const turn=await server.request('turn/start',{threadId,model:a.model,...(a.effort?{effort:a.effort}:{}),input:[{type:'text',text:messages[1].content,text_elements:[]}]})
  turnId=turn.turn.id
  return await done
 }finally{
  clearTimeout(timer)
  signal.removeEventListener('abort',onAbort)
  if(signal.aborted&&turnId)await Promise.race([server.request('turn/interrupt',{threadId,turnId}).catch(()=>{}),new Promise(r=>setTimeout(r,1200))])
  controller.abort()
  server.dispose()
  try{fs.rmdirSync(cwd)}catch{}
 }
}
module.exports={runCodex,listModels}
