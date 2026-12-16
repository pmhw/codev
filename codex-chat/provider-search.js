'use strict'
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process')
function binary(appRoot){
 if(!appRoot)return
 const exe=process.platform==='win32'?'rg.exe':'rg'
 for(const dir of ['node_modules.asar.unpacked','node_modules']){
  for(const pkg of ['ripgrep-universal/bin/'+process.platform+'-'+process.arch,'ripgrep/bin']){
   const file=path.join(appRoot,dir,'@vscode',pkg,exe)
   if(fs.existsSync(file))return file
  }
 }
}
async function search(bin,cwd,query,signal){
 signal.throwIfAborted()
 const args=['--no-config','--no-follow','--no-heading','--color','never','--line-number','--with-filename','--fixed-strings','--ignore-case','--max-count','6','--max-columns','350','--max-columns-preview','--max-filesize','1M',
 '--type-add','codev:*.{ts,tsx,js,jsx,mjs,cjs,vue,svelte,html,css,scss,less,go,py,rs,java,kt,cs,cpp,c,h,swift,dart,rb,php,sql,json,xml,yaml,yml,md}','--type','codev',
 '-g','!**/{node_modules,dist,build,vendor,coverage,target,out,.git}/**','-g','!**/.*','-g','!**/*.min.*','-g','!**/*lock.json','--iglob','!**/*{secret,credential,password,private_key}*','--',query,'.']
 return new Promise((resolve,reject)=>execFile(bin,args,{cwd,signal,windowsHide:true,timeout:7000,maxBuffer:1024*1024},(err,out)=>{
  if(signal.aborted)return reject(signal.reason)
  if(err?.code===1)return resolve('No source match. Try a different visible label or identifier.')
  if(err&&err.code!=='ERR_CHILD_PROCESS_STDIO_MAXBUFFER')return reject(Error('Search interrupted. Narrow the directory or query.'))
  const rows=out.trim().split(/\r?\n/)
  resolve(rows.slice(0,40).join('\n').slice(0,7500)+(rows.length>40||out.length>7500?'\n[partial results; narrow search]':''))
 }))
}
module.exports={binary,search}
