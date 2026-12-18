'use strict'
const fs=require('node:fs'),path=require('node:path'),net=require('node:net'),os=require('node:os')
const key='codev.ssh.recent.v1'

function parseTarget(input){
 if(typeof input!=='string'||input.length>512||/[\r\n\0]/.test(input))return
 const cmd=input.trim().replace(/^ssh\s+/i,'').match(/^(?:-p\s+(\d{1,5})\s+)?([^\s]+)(?:\s+-p\s+(\d{1,5}))?$/)
 if(!cmd)return
 const match=cmd[2].match(/^(?:([a-zA-Z0-9_][\w.-]*)@)?(\[[\da-fA-F:.]+\]|[a-zA-Z0-9_][\w.-]*)(?::(\d{1,5}))?$/)
 if(!match)return
 const [,user,host,inline]=match
 const ports=[cmd[1],cmd[3],inline].filter(Boolean)
 if(ports.length>1||ports.length&&(+ports[0]<1||+ports[0]>65535))return
 const address=host.startsWith('[')?host.slice(1,-1):host
 if(host.startsWith('[')&&!net.isIPv6(address))return
 const port=ports.length?String(+ports[0]):''
 const label=(user?user+'@':'')+host+(port?':'+port:'')
 return {label,args:[...(port?['-p',port]:[]),...(user?['-l',user]:[]),'--',address]}
}

function register(v,ctx,dialog,tr){
 const icon=new v.ThemeIcon('remote')
 const read=()=>ctx.globalState.get(key,[]).map(parseTarget).filter(Boolean).map(x=>x.label)
 const namesKey='codev.ssh.names.v1'
 const names=()=>new Map(ctx.globalState.get(namesKey,[]))
 async function write(values,labels){
  const unique=[...new Set(values)]
  await ctx.globalState.update(key,unique)
  await ctx.globalState.update(namesKey,unique.filter(x=>labels.get(x)).map(x=>[x,labels.get(x)]))
 }
 async function choose(token){
  const controller=new AbortController()
  const cancel=token?.onCancellationRequested(()=>controller.abort())
  try{
   const entries=read()
   const answer=await dialog.ssh(tr('SSH 远程终端','SSH remote terminal'),entries,controller.signal,[...names()])
   if(!answer||controller.signal.aborted)return
   const {action,label,editing,note}=JSON.parse(answer)
   if(editing&&!entries.includes(editing))return
   if(action==='delete'){
    if(editing)await write(read().filter(x=>x!==editing),names())
    return
   }
   const target=parseTarget(label)
   if(!target||!['save','connect'].includes(action))return
   const labels=names()
   const value=typeof note==='string'?note.replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,48):''
   target.note=value||(!editing||note===undefined?labels.get(editing||target.label):'')
   labels.set(target.label,target.note)
   await write([target.label,...read().filter(x=>x!==editing)],labels)
   if(action==='connect')return target
  }finally{cancel?.dispose()}
 }
 async function options(token){
  if(token?.isCancellationRequested)return
  const shellPath=process.platform==='win32'?path.join(process.env.SystemRoot,'System32','OpenSSH','ssh.exe'):'/usr/bin/ssh'
  if(!fs.existsSync(shellPath)){
   await dialog.info('SSH',tr('未找到系统 SSH 客户端，请先安装 OpenSSH 客户端。','Install the system OpenSSH client first.'))
   return
  }
  const target=await choose(token)
  if(!target||token?.isCancellationRequested)return
  return {name:'SSH · '+(target.note||target.label),shellPath,shellArgs:target.args,iconPath:icon,cwd:os.homedir(),isTransient:true}
 }
 ctx.subscriptions.push(
  v.window.registerTerminalProfileProvider('codev.ssh',{async provideTerminalProfile(token){
   const opts=await options(token)
   if(opts)return new v.TerminalProfile(opts)
  }}),
  v.commands.registerCommand('codev.sshConnect',async()=>{
   const opts=await options()
   if(opts)v.window.createTerminal(opts).show()
  })
 )
}
module.exports={register,parseTarget}
