'use strict'
const {randomUUID}=require('node:crypto')

// One queue per writer. Never retry an ambiguous request or start on another thread.
module.exports=function turnQueue({writer,owner,update,accepted,restore,append,next,finish,cancel,tr}){
 const waiting=[]
 let starting=null,stopped=false,pending=false,completion=null,closed=false,interrupting=false
 const threadId=owner.id
 const valid=()=>!closed&&owner.writer===writer&&owner.id===threadId
 const snapshot=()=>({turn:owner.turn,pending:pending||interrupting||stopped,items:waiting.map(x=>({id:x.id,text:x.text.slice(0,200),images:x.files.length,priority:x.priority}))})
 function dispose(){
  if(closed)return
  closed=true
  if(starting)waiting.unshift(starting)
  if(waiting.length)restore(waiting.splice(0))
 }
 function remove(id){
  const i=waiting.findIndex(x=>x.id===id&&!x.priority)
  if(!valid()||i<0)return
  waiting.splice(i,1)
  update()
 }
 async function submit(m){
  const turn=owner.turn
  if(!valid()||!turn||stopped||pending||interrupting||m.id!==threadId||m.turn!==turn)
   throw Error(tr('任务已切换，草稿已保留。','Turn changed. Draft kept.'))
  const files=owner.attached.slice()
  if(typeof m.text!=='string'||(!m.text.trim()&&!files.length)||!['queue','steer','latest'].includes(m.mode))throw Error('Invalid follow-up')
  const input=[...(m.text.trim()?[{type:'text',text:m.text,text_elements:[]}]:[]),...files.map(f=>f.input)]
  const entry={id:randomUUID(),text:m.text,input,files,priority:m.mode==='latest'}
  pending=true
  try{
   if(m.mode==='steer'){
    const response=await writer.request('turn/steer',{threadId,expectedTurnId:turn,input})
    if(response?.turnId!==turn)throw Error(tr('未确认引导，请检查对话后再试。','Steer unconfirmed. Check the conversation.'))
    if(!valid())return
    append(entry)
   }else if(entry.priority){
    await writer.request('turn/interrupt',{threadId,turnId:turn})
    if(!valid())return
    interrupting=true
    cancel()
    waiting.unshift(entry)
   }else waiting.push(entry)
   owner.attached=owner.attached.filter(f=>!files.includes(f))
   if(stopped&&waiting.length)restore(waiting.splice(0))
   accepted()
  }finally{
   pending=false
   if(valid()){
    update()
    if(completion){const result=completion;completion=null;complete(result)}
   }
  }
 }
 function stop(){
  const alreadyStopping=interrupting
  stopped=true;interrupting=false
  if(waiting.length)restore(waiting.splice(0))
  update()
  return alreadyStopping
 }
 function complete(result){
  if(!valid()||result.id!==owner.turn)return
  if(pending){completion=result;return}
  owner.completed=result.status==='completed'
  if(!waiting.length||result.error||(!owner.completed&&!(interrupting&&result.status==='interrupted'))){
   finish(result.error?Error(result.error.message):null)
   return
  }
  interrupting=false
  const entry=starting=waiting.shift()
  owner.turn=null;owner.completed=false
  pending=true
  next(entry).then(turn=>{
   if(!valid())return
   starting=null
   owner.turn=turn.id
   append({...entry,id:turn.id})
   pending=false
   update()
   turn.flush()
  }).catch(e=>{
   if(!valid())return
   finish(e)
  })
 }
 return {snapshot,submit,complete,dispose,stop,remove}
}
