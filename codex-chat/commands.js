'use strict'
const fs=require('node:fs')
function mask(value){
 return String(value??'').replace(/\x1b\[[0-9;?]*[a-zA-Z]/g,'')
  .replace(/(\b(?:bearer|basic)\s+)[\w.~+\/=-]+/gi,'$1••••')
  .replace(/((?:api[_-]?key|authorization|(?:access[_-]?|refresh[_-]?)?token|password|passwd|secret|cookie)["']?\s*(?:[:=]\s*|\s+)["']?)(?:[^\s"',;]+)/gi,'$1••••')
  .replace(/\b(?:sk-[\w-]{12,}|gh[pousr]_[\w-]{12,}|github_pat_[\w-]{12,})\b/g,'••••')
  .replace(/(https?:\/\/)[^/\s@]+@/gi,'$1••••@')
}
function unwrap(value){
 const s=String(value??'').trim()
 const match=s.match(/^(?:"[^"]*(?:pwsh|powershell|cmd|bash|zsh|sh)(?:\.exe)?"|(?:\S*[\\/])?(?:pwsh|powershell|cmd|bash|zsh|sh)(?:\.exe)?)\s+(?:(?:-NoProfile|-NonInteractive)\s+)*(?:-Command|-lc|-c|\/c)\s+([\s\S]+)$/i)
 if(!match)return s
 let cmd=match[1]
 if(cmd.startsWith('"')&&cmd.endsWith('"'))cmd=cmd.slice(1,-1).replace(/\\(["\\])/g,'$1')
 else if(cmd.startsWith("'")&&cmd.endsWith("'"))cmd=cmd.slice(1,-1).replace(/'\\''/g,"'")
 return cmd.trim()
}
function capture(row,item,details){
 const old=details?.get(row.itemId)
 const command=mask(unwrap(item.command||item.commandActions?.[0]?.command))||old?.command||''
 const output=mask(item.aggregatedOutput||old?.output||'').slice(-24000)
 row.started=item.startedAtMs||old?.started||(row.state==='inProgress'?Date.now():null)
 row.ms=item.durationMs??(row.started&&item.completedAtMs?Math.max(0,item.completedAtMs-row.started):null)
 row.command=command.slice(0,500)
 row.hasOutput=!!output
 details?.set(row.itemId,{command:command.slice(0,48000),output,started:row.started})
 return row
}
function pending(file){
 if(!file)return []
 let fd
 try{
  fd=fs.openSync(file,'r')
  const stat=fs.fstatSync(fd)
  if(Date.now()-stat.mtimeMs>3600000)return []
  const size=Math.min(stat.size,98304),buf=Buffer.alloc(size)
  fs.readSync(fd,buf,0,size,stat.size-size)
  const lines=buf.toString('utf8').split('\n')
  if(stat.size>size)lines.shift()
  const active=new Map()
  for(const line of lines){
   if(!/custom_tool_call|function_call|task_started|task_complete|turn_aborted|exec_command_begin|exec_command_end/.test(line))continue
   let event
   try{event=JSON.parse(line)}catch{continue}
   const p=event.payload
   if(event.type==='event_msg'&&['task_started','task_complete','turn_aborted'].includes(p.type)){active.clear();continue}
   if(!p.call_id)continue
   if(['custom_tool_call_output','function_call_output','exec_command_end'].includes(p.type)){active.delete(p.call_id);continue}
   let cmd
   if(event.type==='event_msg'&&p.type==='exec_command_begin')cmd=Array.isArray(p.command)?p.command.at(-1):p.command
   if(event.type==='response_item'&&p.type==='function_call'&&p.name==='exec_command'){
    try{cmd=JSON.parse(p.arguments).cmd}catch{}
   }
   if(event.type==='response_item'&&p.type==='custom_tool_call'&&p.name==='exec'){
    // Accept only literal command arguments. Never evaluate expressions from a session.
    const m=p.input?.match(/^\s*(?:(?:text|notify)\s*\(\s*\(?\s*)?(?:await\s+)?tools\.exec_command\s*\(\s*\{\s*["']?cmd["']?\s*:\s*(?:String\.raw)?(["'\x60])((?:\\[\s\S]|(?!\1)[^\\])*)\1\s*[,}]/)
    if(m&&!m[2].includes('${'))cmd=m[2].replace(/\\(["'\x60\\])/g,'$1')
   }
   if(typeof cmd==='string'&&cmd.trim())active.set(p.call_id,{itemId:'pending-'+p.call_id,command:mask(cmd).slice(0,500),started:Date.parse(event.timestamp)||stat.mtimeMs,state:'inProgress',type:'tool',tool:'commandExecution'})
  }
  return [...active.values()].slice(-6)
 }catch{return []}finally{if(fd!=null)fs.closeSync(fd)}
}
module.exports={mask,capture,pending,unwrap}
