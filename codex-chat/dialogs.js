'use strict'
const {randomUUID}=require('node:crypto')
module.exports=function dialogs(v){
 async function open(data,signal){
  if(signal?.aborted)return
  const id=randomUUID()
  const cancel=()=>v.commands.executeCommand('codev.cancelReview',id).catch(()=>{})
  signal?.addEventListener('abort',cancel,{once:true})
  try{
   const result=await v.commands.executeCommand('codev.showDialog',{...data,id})
   if(!signal?.aborted&&result&&typeof result.value==='string')return result.value
  }finally{signal?.removeEventListener('abort',cancel)}
 }
 return {
  ssh:(title,ssh,signal,sshNames)=>open({title,ssh,sshNames},signal),
  confirm:async(title,{detail,summary,rows,signal}={},action)=>
   await open({title,detail,summary,rows,action},signal)==='confirm'?action:undefined,
  info:(title,detail)=>open({title,detail,info:true}),
  input:(title,{value='',password=false,maxLength=4096,required=false,signal}={})=>
   open({title,input:{value,password,maxLength,required}},signal)
 }
}
