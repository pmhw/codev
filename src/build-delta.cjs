'use strict'
const fs=require('node:fs'),io=fs.promises,path=require('node:path'),os=require('node:os')
const {execFileSync}=require('node:child_process')
const {hash,assemble,maxPatch}=require('../codex-chat/delta')
const {download,parse}=require('../codex-chat/update')

async function build(base,target,from,to,out){
 const entries=[]
 let bytes=0,changed=0
 async function walk(dir){
  for(const part of (await io.readdir(path.join(target,dir))).sort()){
   const name=dir?dir+'/'+part:part
   const file=path.join(target,name),stat=await io.lstat(file),mode=stat.mode&511
   if(stat.isDirectory()){
    entries.push([name,'d',mode])
    await walk(name)
   }else if(stat.isSymbolicLink()){
    entries.push([name,'l',mode,null,await io.readlink(file)])
   }else if(stat.isFile()){
    const digest=await hash(file),old=path.join(base,name)
    let same=false,prev
    try{
     prev=await io.lstat(old)
     same=prev.isFile()&&stat.size===prev.size&&digest===await hash(old)
    }catch(e){if(!['ENOENT','ENOTDIR'].includes(e.code))throw e}
    let data=null
    if(!same){
     if(stat.size>maxPatch)throw Error('Large engine change: full update required')
     changed++
     const next=await io.readFile(file)
     let head=0,tail=0
     if(stat.size>65536&&prev?.isFile()&&prev.size<=maxPatch){
      const prior=await io.readFile(old),limit=Math.min(prior.length,next.length)
      while(head<limit&&prior[head]===next[head])head++
      while(tail<limit-head&&prior[prior.length-1-tail]===next[next.length-1-tail])tail++
     }
     bytes+=stat.size-head-tail
     if(bytes>maxPatch)throw Error('Large engine change: full update required')
     const middle=next.toString('base64',head,next.length-tail)
     data=head||tail?[head,tail,middle]:middle
    }
    entries.push([name,'f',mode,digest,data])
   }else throw Error('Unsupported file type')
  }
 }
 await walk('')
 const payload=require('node:zlib').gzipSync(JSON.stringify({format:1,from,to,entries}),{level:9})
 await io.writeFile(out,payload,{flag:'wx'})
 return {from,to,entries:entries.length,changed,bytes,download:payload.length}
}

async function main(arch){
 const win=process.platform==='win32',platform=win?'Windows':'macOS'
 const to=require('../codex-chat/package.json').version
 const zip=path.resolve('Codev-'+to+'-'+platform+'-'+arch+'.zip')
 const headers={'User-Agent':'Codev-builder'}
 if(process.env.GH_TOKEN)headers.Authorization='Bearer '+process.env.GH_TOKEN
 async function lookup(version){
  if(version&&!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid version')
  const res=await fetch('https://api.github.com/repos/pmhw/codev/releases/'+(version?'tags/v'+version:'latest'),{headers,signal:AbortSignal.timeout(20000)})
  if(!res.ok)throw Error('Release lookup: '+res.status)
  const data=parse(await res.json(),process.platform,arch)
  if(version&&data.latest!==version)throw Error('Unexpected release tag')
  return data
 }
 const previous=process.env.CODEV_DELTA_FROM
 const {latest:from,file}=await lookup(previous)
 if(from===to)throw Error('No previous version')
 if(previous){
  const release=await lookup(to)
  await download(release.file,zip,()=>{},AbortSignal.timeout(240000))
 }
 const work=await io.mkdtemp(path.join(os.tmpdir(),'codev-delta-'))
 try{
  const source=path.join(work,'old.zip')
  await download(file,source,()=>{},AbortSignal.timeout(240000))
  async function extract(input,dir){
   const folder=path.join(work,dir)
   await io.mkdir(folder)
   if(win)execFileSync('tar.exe',['-xf',input,'-C',folder])
   else execFileSync('/usr/bin/ditto',['-x','-k',input,folder])
   return win?folder:path.join(folder,'Codev.app')
  }
  const base=await extract(source,'old'),target=await extract(zip,'new')
  const patch=path.join(work,'update.gz'),dest=path.join(work,win?'check':'Codev.app')
  console.log(await build(base,target,from,to,patch))
  await assemble(patch,base,dest,from,to)
  if(!win)execFileSync('codesign',['--verify',dest])
  await io.copyFile(patch,zip.replace(/\.zip$/,'-from-'+from+'.delta.gz'))
 }finally{await io.rm(work,{recursive:true,force:true,maxRetries:5})}
}
module.exports={build}
if(require.main===module)main(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1})
