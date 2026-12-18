const fs=require('fs'),path=require('path'),os=require('os')
const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')
function selectedRoute(rows){
 const ids=new Set()
 for(const row of rows){
  let value
  try{value=JSON.parse(row.value)}catch{continue}
  const route=typeof value==='string'?value:value?.route
  const id=typeof route==='string'&&route.match(/^\/local\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})(?:[/?#]|$)/i)?.[1]
  if(id)ids.add(id.toLowerCase())
 }
 // Multiple desktop scopes may mirror the same chat. Never guess between distinct chats.
 if(ids.size===1)return ids.values().next().value
}
function active(){
 let db
 try{
  const {DatabaseSync}=require('node:sqlite')
  db=new DatabaseSync(path.join(home,'.codex-global-state.sqlite'),{readOnly:true})
  const r=db.prepare("SELECT value FROM settings WHERE key='desktop-last-route-v1'").all()
  return selectedRoute(r)
 }catch{}finally{db?.close()}
}
function lastEvent(t){
 if(!t.path)return false
 let fd
 try{
  fd=fs.openSync(t.path,'r')
  const stat=fs.fstatSync(fd)
  if(Date.now()-stat.mtimeMs>3600000)return false
  let end=stat.size,rest=''
  while(end>0&&stat.size-end<16777216){
   const len=Math.min(end,131072),buf=Buffer.alloc(len);end-=len
   fs.readSync(fd,buf,0,len,end)
   const lines=(buf.toString('utf8')+rest).split('\n')
   rest=end?lines.shift():''
   for(const line of lines.reverse()){
    if(!line.includes('"event_msg"')||!/(task_started|task_complete|turn_aborted)/.test(line))continue
    let m
    try{m=JSON.parse(line)}catch{continue}
    if(m.type==='event_msg'&&['task_started','task_complete','turn_aborted'].includes(m.payload?.type))return m.payload
   }
  }
 }catch{}finally{if(fd!=null)fs.closeSync(fd)}
 return false
}
function turnState(t){
 const turn=t.turns?.at(-1),event=lastEvent(t)
 const same=!!turn?.id&&event?.turn_id===turn.id
 const stopped=['interrupted','failed','completed'].includes(turn?.status)
 // A log event can precede thread/read, but cannot cancel another turn.
 if(event?.type==='task_started'&&(!same||!stopped))return 'running'
 if(same&&event.type==='turn_aborted')return 'interrupted'
 if(turn?.status==='inProgress'||t.status?.type==='active')return 'running'
 return turn?.status==='interrupted'?'interrupted':'idle'
}
function running(t){return turnState(t)==='running'}
function inlineImages(text,cwd,gallery){
 if(!gallery||!cwd||!text.includes('!['))return []
 const images=[]
 for(const match of text.matchAll(/!\[([^\]\n]*)\]\(<?([^<>\n)]+?)>?\)/g)){
  try{
   const ref=decodeURIComponent(match[2])
   if(!/\.(png|jpg|jpeg|webp|gif)$/i.test(ref)||/^(?:[a-z]{2,}:|[\\/]{2})/i.test(ref))continue
   const base=fs.realpathSync(cwd),file=path.resolve(base,ref)
   const inside=f=>{const r=path.relative(base,f);return !!r&&r!=='..'&&!r.startsWith('..'+path.sep)&&!path.isAbsolute(r)}
   if(!inside(file)||!inside(fs.realpathSync(file)))continue
   const pic=gallery.register({type:'localImage',path:file})
   if(pic)images.push({...pic,name:match[1]||pic.name})
  }catch{}
 }
 return images
}
function asItem(i,gallery,started=false,cwd,details){
 const itemId=i.id
 if(i.type==='userMessage'){
  let text=(i.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n')
  if(/^\s*# Files mentioned/.test(text)&&text.includes('## My request:'))text=text.slice(text.indexOf('## My request:')+14)
  const images=(i.content||[]).filter(x=>['image','localImage'].includes(x.type)).map(x=>gallery?.register(x)||{name:'Image'})
  const mentions=i.content.filter(c=>c.type==='mention'||c.type==='skill').map(c=>c.name)
  if(text.trim()||images.length||mentions.length)return {type:'user',itemId,text:text.trim(),images,mentions}
  return
 }
 if(i.type==='agentMessage'||i.type==='plan')return {type:i.type==='plan'?'plan':i.phase==='commentary'?'note':'answer',itemId,text:i.text||'',images:inlineImages(i.text||'',cwd,gallery)}
 if(i.type==='imageGeneration'&&i.status==='completed'){
  const input=i.savedPath?{type:'localImage',path:i.savedPath}:{type:'image',url:'data:image/png;base64,'+(i.result||'')}
  const image=gallery?.register(input)
  if(image)return {type:'generated',itemId,images:[image]}
 }
 const task={type:'tool',itemId,tool:i.type,state:i.status||(started?'inProgress':'completed'),ms:i.durationMs}
 switch(i.type){
  case 'commandExecution':{
   const act=i.commandActions?.[0]
   task.action=act?.type
   task.label=act?.name||act?.query||act?.path||''
   task.code=i.exitCode
   require("./commands").capture(task,i,details)
   break
  }
  case 'fileChange':task.files=(i.changes||[]).map(f=>f.path);break
  case 'webSearch':task.label=i.query||'';break
  case 'dynamicToolCall':case 'mcpToolCall':case 'collabAgentToolCall':
   task.label=typeof i.arguments?.title==='string'?i.arguments.title:i.tool;break
  case 'imageView':{
   const ref=typeof i.path==='string'?i.path:''
   task.label=path.basename(ref)
   if(task.state==='completed'&&ref&&!/^[\\/]{2}/.test(ref)){
    const file=path.isAbsolute(ref)?ref:cwd?path.resolve(cwd,ref):null
    const image=file&&gallery?.register({type:'localImage',path:file})
    if(image)task.images=[image]
   }
   break
  }
  case 'contextCompaction':case 'imageGeneration':case 'enteredReviewMode':case 'exitedReviewMode':case 'subAgentActivity':case 'sleep':break
  default:return
 }
 if(task.label)task.label=String(task.label).slice(0,240)
 return task
}
function transcript(thread,gallery,details){
 const rows=[]
 for(const turn of thread.turns){
  for(const i of turn.items){
   const row=asItem(i,gallery,false,thread.cwd,details)
   if(row)rows.push(row)
  }
  if(turn.error?.message)rows.push({type:'error',text:turn.error.message})
 }
 return rows
}
module.exports={selectedRoute,active,running,turnState,transcript,asItem}
