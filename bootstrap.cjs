const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const profile=process.argv[2]
if(!profile||!path.isAbsolute(profile))throw Error('Missing profile')
const ext=path.join(profile,'extensions'),data=path.join(profile,'data'),user=path.join(data,'User')
const mark=path.join(profile,'.codev-0.5.10')
if(fs.existsSync(mark)&&fs.existsSync(path.join(ext,'extensions.json'))){
 const current=read(path.join(__dirname,'codex-chat','package.json')).version
 const item=read(path.join(ext,'extensions.json'),[]).find(x=>x.identifier?.id==='codev.codex-chat')
 if(item?.version===current&&item.relativeLocation==='codev.codex-chat-'+current&&
    ['package.json','index.js','update.js'].every(f=>fs.existsSync(path.join(ext,item.relativeLocation,f))))process.exit(0)
}
for(const dir of [user,ext])fs.mkdirSync(dir,{recursive:true})
if(!fs.existsSync(path.join(user,'settings.json')))fs.copyFileSync(path.join(__dirname,'settings.json'),path.join(user,'settings.json'))
function read(f,d){return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):d}
function save(f,d){const tmp=f+'.'+process.pid;fs.writeFileSync(tmp,JSON.stringify(d));fs.renameSync(tmp,f)}
const config=path.join(user,'settings.json')
try{
 const settings=read(config)
 let modified=false
 for(const [key,value] of Object.entries({'editor.wordWrap':'on','editor.wrappingIndent':'same','window.restoreWindows':'all','workbench.startupEditor':'none','window.titleBarStyle':'custom'})){
  if(!(key in settings)){settings[key]=value;modified=true}
 }
 if(modified)save(config,settings)
}catch{}
const file=path.join(ext,'extensions.json'),langs=path.join(data,'languagepacks.json')
let index=read(file,[]),packs=read(langs,{})
for(const sub of ['assistant','codex-chat','languages']){
 const src=path.join(__dirname,sub)
 const pkg=read(path.join(src,'package.json'))
 const id=pkg.publisher+'.'+pkg.name,version=pkg.version,name=id+'-'+version,dest=path.join(ext,name)
 if(fs.existsSync(dest))fs.cpSync(src,dest,{recursive:true})
 else{
  const pending=fs.mkdtempSync(path.join(profile,'.install-'))
  try{fs.cpSync(src,pending,{recursive:true});fs.renameSync(pending,dest)}
  finally{fs.rmSync(pending,{recursive:true,force:true})}
 }
 index=index.filter(x=>x.identifier.id!==id)
 index.push({identifier:{id},version,location:{$mid:1,path:(process.platform==='win32'?'/':'')+dest.replaceAll('\\','/'),scheme:'file'},relativeLocation:name})
 for(const loc of pkg.contributes.localizations||[]){
 const translations=Object.fromEntries(loc.translations.map(t=>[t.id,path.join(dest,t.path)]))
 packs[loc.languageId]={hash:crypto.createHash('md5').update(id+version).digest('hex'),extensions:[{extensionIdentifier:{id},version}],label:loc.localizedLanguageName,translations}
 }
}
save(file,index);save(langs,packs);fs.writeFileSync(mark,'0.5.10')
