'use strict'
const fs=require('node:fs'),io=fs.promises,path=require('node:path'),crypto=require('node:crypto')
const {promisify}=require('node:util'),unzip=promisify(require('node:zlib').gunzip)
const {pipeline}=require('node:stream/promises')
const maxPatch=48*1024*1024

function selectDelta(release,file,current){
 if(!/^\d+\.\d+\.\d+$/.test(current))return
 const suffix='-from-'+current+'.delta.gz'
 const name=file.name.replace(/\.zip$/,suffix)
 return release.assets.find(a=>a.name===name&&a.browser_download_url===file.browser_download_url.replace(/\.zip$/,suffix)&&
  /^sha256:[a-f0-9]{64}$/.test(a.digest)&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<Math.min(maxPatch,file.size*.85))
}
async function hash(file,signal){
 const digest=crypto.createHash('sha256')
 await pipeline(fs.createReadStream(file),digest,{signal})
 return digest.digest('hex')
}
function safe(name){
 if(typeof name!=='string'||name.split('/').some(s=>!s||s==='.'||s==='..'||/[\\:\0]/.test(s)||
  (process.platform==='win32'&&(/[. ]$/.test(s)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s)))))throw Error('Invalid delta path')
 return name
}
// Only build into a new directory. No writes, links or deletes in the running installation.
async function assemble(patch,base,dest,from,to,signal,report=()=>{}){
 const doc=JSON.parse(await unzip(await io.readFile(patch),{maxOutputLength:80*1024*1024}))
 if(doc.format!==1||doc.from!==from||doc.to!==to||!Array.isArray(doc.entries)||!doc.entries.length)throw Error('Invalid delta header')
 await io.mkdir(dest)
 const dirs=new Set(['.']),seen=new Set(),links=[]
 let count=0,last=-1
 for(const [name,kind,mode,digest,data] of doc.entries){
  signal?.throwIfAborted()
  safe(name)
  if(!dirs.has(path.posix.dirname(name))||seen.has(name)||!Number.isInteger(mode)||mode<0||mode>511)throw Error('Invalid delta entry')
  seen.add(name)
  const target=path.join(dest,name)
  if(kind==='d'){
   await io.mkdir(target)
   dirs.add(name)
  }else if(kind==='l'){
   if(process.platform!=='darwin'||typeof data!=='string'||path.isAbsolute(data))throw Error('Invalid link')
   safe(path.posix.normalize(path.posix.join(path.posix.dirname(name),data)))
   links.push([data,target])
  }else if(kind==='f'){
   if(data===null||Array.isArray(data)){
    const source=path.join(base,name)
    const stat=await io.lstat(source)
    if(!stat.isFile())throw Error('Invalid base file')
    if(data===null)await io.copyFile(source,target,fs.constants.COPYFILE_EXCL|fs.constants.COPYFILE_FICLONE)
    else{
     const [head,tail,middle]=data
     if(![head,tail].every(n=>Number.isSafeInteger(n)&&n>=0)||head+tail>stat.size||stat.size>maxPatch)throw Error('Invalid delta range')
     const prior=await io.readFile(source)
     await io.writeFile(target,Buffer.concat([prior.subarray(0,head),Buffer.from(middle,'base64'),prior.subarray(prior.length-tail)]),{flag:'wx'})
    }
   }else await io.writeFile(target,Buffer.from(data,'base64'),{flag:'wx'})
   if(await hash(target,signal)!==digest)throw Error('Delta hash mismatch: '+name)
   if(process.platform==='darwin')await io.chmod(target,mode)
  }else throw Error('Unknown delta entry')
  const pct=Math.floor(++count*100/doc.entries.length)
  if(pct!==last){last=pct;report(pct)}
 }
 for(const [data,target] of links)await io.symlink(data,target)
}
module.exports={selectDelta,assemble,hash,maxPatch}
