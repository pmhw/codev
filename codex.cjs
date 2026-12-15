const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {DatabaseSync}=require('node:sqlite')
const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')
function query(file,sql){
 const db=new DatabaseSync(path.join(home,file),{readOnly:true})
 try{return db.prepare(sql).all()}finally{db.close()}
}
function read(){
 const filename=fs.readdirSync(home).filter(x=>/^state_\d+\.sqlite$/.test(x)).sort((a,b)=>parseInt(b.slice(6))-parseInt(a.slice(6)))[0]
 let threads
 try{
  threads=query(filename,"SELECT t.id,t.name,t.cwd,r.path AS root FROM threads t LEFT JOIN project_roots r ON r.project_id=t.project_id AND r.position=0 AND (SELECT count(*) FROM project_roots x WHERE x.project_id=t.project_id)=1 WHERE t.archived=0 ORDER BY t.updated_at DESC LIMIT 500")
 }catch{threads=query(filename,'SELECT id, name, cwd FROM threads WHERE archived=0 ORDER BY updated_at DESC LIMIT 500')}
 let selected=''
 try{
  const routes=query('.codex-global-state.sqlite',"SELECT value FROM settings WHERE key='desktop-last-route-v1'")
  if(routes.length===1)selected=JSON.parse(routes[0].value).route.match(/^\/local\/([a-f0-9-]{36})(?:[/?#]|$)/i)?.[1]
 }catch{}
 const rows=[]
 for(const t of threads){
  let folder=path.normalize(t.cwd.replace(/^\\\\\?\\/,''))
  if(t.root){
   const base=path.normalize(t.root.replace(/^\\\\\?\\/,''))
   const rel=path.relative(base,folder)
   if(rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel))folder=base
  }
  if(!/^[A-Za-z]:\\/.test(folder)||/["\r\n]/.test(folder))continue
  rows.push({folder,name:(t.name||path.basename(folder)).replace(/[\r\n\t]/g,' ').slice(0,90),active:t.id===selected})
 }
 return rows
}
if(require.main===module){
 try{for(const r of read())console.log([+r.active,r.folder,r.name].join('\t'))}catch{process.exitCode=1}
}
module.exports=read
