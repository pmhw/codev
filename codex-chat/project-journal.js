'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {mask}=require('./commands')
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
function load(file){return JSON.parse(fs.readFileSync(file,'utf8'))}
function write(file,data){
 const tmp=file+'.'+crypto.randomUUID()
 fs.writeFileSync(tmp,JSON.stringify(data),{flag:'wx',mode:0o600})
 fs.renameSync(tmp,file)
}
// Only index text already saved through the editor. Never crawl unrelated files.
function modulesFor(tasks){
 const latest=new Map()
 for(const task of tasks){
  if(task.reverted)continue
  for(const change of task.changes){
   if(latest.has(change.name)||!change.after||change.pending!==undefined||change.after===change.before)continue
   const dependencies=new Set()
   if(/\.[cm]?[jt]sx?$/.test(change.name)){
    for(const match of change.after.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\(\s*)['"]([@.\w/-]{1,150})['"]/g)){
     dependencies.add(match[1])
     if(dependencies.size===12)break
    }
   }
   latest.set(change.name,{file:change.name,imports:[...dependencies]})
   if(latest.size>=40)return [...latest.values()]
  }
 }
 return [...latest.values()]
}
function project(storage,cwd){
 const root=fs.realpathSync(cwd),dir=path.join(storage,'agent-history',hash(root))
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const config=path.join(dir,'project.json')
 const settings=()=>fs.existsSync(config)?load(config):{notes:'',sharing:[]}
 const list=()=>fs.readdirSync(dir).filter(x=>/^\d+-[\da-f-]+\.json$/.test(x)).sort().reverse()
 const records=()=>list().map(x=>load(path.join(dir,x)))
 function resolve(name){
  const file=path.resolve(root,name)
  if(path.isAbsolute(name)||path.relative(root,file)!==name||name.split(path.sep).includes('..')||fs.realpathSync(path.dirname(file))!==path.dirname(file))throw Error('Invalid snapshot path')
  if(fs.existsSync(file)){
   const stat=fs.lstatSync(file)
   if(!stat.isFile()||stat.nlink!==1||fs.realpathSync(file)!==file)throw Error('Unsafe snapshot target')
  }
  return file
 }
 function start(goal,scope){
  const id=Date.now()+'-'+crypto.randomUUID(),file=path.join(dir,id+'.json')
  const task={id,goal:mask(goal).slice(0,1600),scope,changes:[],at:Date.now()}
  const persist=()=>write(file,task)
  return {
   task,
   before(target,before,after){
    const name=path.relative(root,target)
    if(resolve(name)!==target||before!==null&&fs.readFileSync(target,'utf8')!==before)throw Error('File changed before snapshot')
    let entry=task.changes.find(x=>x.name===name)
    if(entry&&entry.after!==before)throw Error('Intervening edit. Start another task.')
    if(!entry){entry={name,before,after:before};task.changes.push(entry)}
    entry.pending=after
    persist()
    return disk=>{
     if(disk!==after)throw Error('Snapshot mismatch')
     entry.after=disk;delete entry.pending;persist()
    }
   },
   finish(summary,plan){
    task.summary=mask(summary).slice(0,1200)
    task.plan=plan
    if(task.changes.length||plan)persist()
    for(const old of list().slice(30)){
     const p=path.join(dir,old),r=load(p)
     if(r.summary!==undefined)fs.unlinkSync(p)
    }
   }
  }
 }
 function revert(id,dirty){
  if(!list().includes(id))throw Error('Snapshot unavailable')
  const file=path.join(dir,id),task=load(file)
  if(task.reverted)throw Error('Already reverted')
  const files=[]
  for(const c of task.changes){
   const target=resolve(c.name)
   if(dirty(target))throw Error('Unsaved changes · '+c.name)
   const disk=fs.existsSync(target)?fs.readFileSync(target,'utf8'):null
   if(c.pending!==undefined&&disk!==c.after)throw Error('Unverified write · '+c.name)
   if(c.before===c.after&&c.pending!==undefined&&disk===c.before)continue
   if(disk!==c.after||disk===null)throw Error('File changed · '+c.name)
   if(c.before!==c.after)files.push({...c,target})
  }
  const applied=[]
  try{
   for(const c of files){
    if(resolve(c.name)!==c.target||fs.readFileSync(c.target,'utf8')!==c.after)throw Error('Conflict · '+c.name)
    if(c.before===null)fs.unlinkSync(c.target)
    else fs.writeFileSync(c.target,c.before)
    applied.push(c)
   }
   task.reverted=true;write(file,task)
  }catch(error){
   for(const c of applied.reverse()){
    if(c.before===null)fs.writeFileSync(c.target,c.after,{flag:'wx'})
    else if(fs.readFileSync(c.target,'utf8')===c.before)fs.writeFileSync(c.target,c.after)
   }
   throw error
  }
  return files.length
 }
 function recall(scope){
  const cfg=settings()
  if(!scope||!cfg.sharing.includes(scope))return ''
  const recent=records().filter(r=>r.scope===scope&&!r.reverted&&r.summary).slice(0,5)
  return JSON.stringify({notes:cfg.notes,modules:modulesFor(recent).slice(0,8).map(m=>({...m,imports:m.imports.slice(0,5)})),previous:recent.map(r=>({goal:r.goal.slice(0,350),files:r.changes.filter(c=>c.pending===undefined&&c.before!==c.after).map(c=>c.name).slice(0,10),result:r.summary.slice(0,450)}))})
 }
 return {dir,start,records,modules:()=>modulesFor(records()),settings,configure:cfg=>write(config,cfg),recall,revert}
}
module.exports={project,hash}
