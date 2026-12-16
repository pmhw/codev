'use strict'
const fs=require('node:fs'),path=require('node:path')
const {target,command}=require('./provider-agent')
function find(root,file){
 const base=fs.realpathSync(root)
 for(let cwd=path.dirname(file);;cwd=path.dirname(cwd)){
  const rel=path.relative(base,cwd)
  if(path.isAbsolute(rel)||rel==='..'||rel.startsWith('..'+path.sep))return
  const name=path.join(rel,'package.json')
  if(fs.existsSync(path.join(base,name))){
   try{
    const manifest=target(base,name,false)
    if(fs.statSync(manifest).size>500000)return
    const {scripts}=JSON.parse(fs.readFileSync(manifest,'utf8'))
    const key=['typecheck','type-check','test','build'].find(k=>typeof scripts?.[k]==='string'&&!scripts[k].includes('no test specified'))
    if(!key)return
    const detail=['pre'+key,key,'post'+key].filter(k=>scripts[k]).map(k=>k+' → '+scripts[k]).join('\n')
    if(detail.length>3000)return
    return {cwd,cmd:'npm run '+key,detail}
   }catch{return}
  }
  if(!rel)return
 }
}
async function verify(root,files,request,ws,t,run=command){
 const {signal}=request
 signal.throwIfAborted()
 if(!ws.isTrusted||!files.length)return
 const jobs=files.map(file=>find(root,file))
 const job=jobs[0]
 if(!job||jobs.some(j=>j?.cwd!==job.cwd))return
 const {cmd,cwd,detail}=job
 const choice=await request.ask({decision:true,command:true,role:t('验证更改','Verify edits'),question:cwd+'\n'+cmd+'\n'+detail+'\n'+t('将以当前用户权限运行项目脚本。日志仅留在本机。','Runs project scripts with your account. Logs stay local.'),options:[t('仅运行本次','Run once'),t('跳过验证','Skip verification')]},signal)
 signal.throwIfAborted()
 if(choice?.index!==0||!ws.isTrusted||JSON.stringify(find(root,files[0]))!==JSON.stringify(job))return
 const log=name=>request.event({type:'tool',name})
 log(cmd)
 let result
 try{result=await run(cwd,cmd,signal,()=>{})}catch(e){result={code:-1,text:e.message}}
 signal.throwIfAborted()
 const message=cmd+(result.code===0?t(' 通过',' passed'):t(' 未通过，退出码 ',' failed, exit ')+result.code)
 log(message)
 if(result.code!==0)log(result.text.slice(-1800)||message)
 return {message,failed:result.code!==0}
}
module.exports={find,verify}
