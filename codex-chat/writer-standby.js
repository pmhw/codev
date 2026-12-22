'use strict'
const fs=require('node:fs')

// Keep at most one initialized, unbound process. Never park a used writer:
// the desktop must be able to resume the thread as soon as a turn ends.
function standby(Server,ttl=90000){
 let spare
 function discard(){
  const item=spare
  if(!item)return
  spare=null
  clearTimeout(item.timer)
  item.server.dispose()
 }
 function prepare(){
  if(spare?.server.closed)discard()
  if(spare)return
  const item={}
  item.server=new Server((...args)=>item.notify?.(...args),
   (...args)=>item.approve?.(...args)??{decision:'decline'})
  spare=item
  item.timer=setTimeout(discard,ttl)
  item.timer.unref?.()
  item.server.ready.catch(()=>{if(spare===item)discard()})
 }
 function take(notify,approve){
  prepare()
  const item=spare
  spare=null
  clearTimeout(item.timer)
  item.notify=notify;item.approve=approve
  return item.server
 }
 return {prepare,take,discard}
}

function stamp(file){
 if(!file)return
 try{
  const stat=fs.statSync(file,{bigint:true})
  return [file,stat.dev,stat.ino,stat.size,stat.mtimeNs,stat.ctimeNs].join('|')
 }catch{}
}
// Cache only a stable completed head from the normal refresh. Resume still
// checks the authoritative thread, working directory and active turn.
function completed(thread,prior){
 const turn=thread.turns?.at(-1)
 if(!prior||turn?.status!=='completed'||!turn.id||prior!==stamp(thread.path))return
 return {stamp:prior,expires:Date.now()+5000,head:{id:thread.id,path:thread.path,turns:[{id:turn.id,status:turn.status}]}}
}
function reuse(snapshot,id){
 if(snapshot&&snapshot.head.id===id&&Date.now()<snapshot.expires&&snapshot.stamp===stamp(snapshot.head.path))return snapshot.head
}
module.exports={standby,stamp,completed,reuse}
