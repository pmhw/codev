'use strict'
// Workspace trust is granted exclusively by the editor, never by an agent.
let pending
async function request(v,t){
 const ws=v.workspace
 if(ws.isTrusted)return true
 if(pending)return pending
 pending=(async()=>{
  let listener,timer
  try{
   if(!ws.requestWorkspaceTrust)throw Error('Unavailable')
   const changed=new Promise(resolve=>{listener=ws.onDidGrantWorkspaceTrust?.(()=>resolve(true))})
   const result=await ws.requestWorkspaceTrust({message:t(
    '此操作需要工作区信任。信任后，扩展可在此工作区运行代码。请仅信任来源可靠的项目。',
    'This action requires workspace trust. Extensions can run code in a trusted workspace. Only trust projects from known sources.')})
   if(result===true&&!ws.isTrusted)await Promise.race([changed,new Promise(resolve=>{timer=setTimeout(resolve,2000)})])
   return result!==false&&ws.isTrusted===true
  }catch{
   if(ws.isTrusted)return true
   await v.commands.executeCommand('workbench.trust.manage')
   return false
  }finally{listener?.dispose();clearTimeout(timer)}
 })()
 try{return await pending}finally{pending=undefined}
}
module.exports=request
