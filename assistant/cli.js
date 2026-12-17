const fs=require('fs'),path=require('path')
function resolveMac(home,env,override='',io=fs,resources=''){
 const p=path.posix
 const usable=file=>{
  try{if(!p.isAbsolute(file)||!io.statSync(file).isFile())return false
   io.accessSync(file,fs.constants.X_OK);return true
  }catch{return false}
 }
 if(override){
  const file=override.replace(/^~\//,home+'/')
  if(usable(file))return file
  throw Error('请检查 codev.codexPath，文件不存在或不可执行 / Invalid Codex executable')
 }
 const candidates=[]
 for(const dir of ['/Applications',home+'/Applications'])for(const app of ['Codex','ChatGPT'])
  candidates.push(dir+'/'+app+'.app/Contents/Resources/codex')
 const dirs=[...(env.PATH||'').split(':'),'/opt/homebrew/bin','/usr/local/bin',
  ...['.local/bin','.npm-global/bin','.volta/bin','.bun/bin','.asdf/shims','.local/share/mise/shims','.codex/bin'].map(d=>home+'/'+d)]
 for(const dir of dirs)if(p.isAbsolute(dir))candidates.push(p.join(dir,'codex'))
 for(const root of [(env.NVM_DIR||home+'/.nvm')+'/versions/node',home+'/.local/share/fnm/node-versions']){
  try{for(const ver of io.readdirSync(root).sort((a,b)=>b.localeCompare(a,'en',{numeric:true})))
   candidates.push(p.join(root,ver,root.endsWith('node-versions')?'installation/bin/codex':'bin/codex'))
  }catch{}
 }
 candidates.push(p.join(home,'Library/Application Support/Codev/runtime/bin/codex'))
 if(resources)candidates.push(p.join(resources,'CodevCLI/bin/codex'))
 const exe=candidates.find(usable)
 if(exe)return exe
 const err=Error('未找到 Codex。请安装 Codex 桌面版或 CLI，或在用户设置 codev.codexPath 指定可执行文件。 / Install Codex or set codev.codexPath.')
 err.code='CODEV_NO_CODEX'
 throw err
}
module.exports=()=>{
 if(process.platform==='darwin'){
  const config=require('vscode').workspace.getConfiguration('codev').inspect('codexPath')
  const resources=path.resolve(require('vscode').env.appRoot,'../../../..')
  return resolveMac(require('os').homedir(),process.env,config?.globalValue||process.env.CODEV_CODEX_PATH,fs,resources)
 }
 if(process.platform!=='win32')return ['/Applications/Codex.app/Contents/Resources/codex','/Applications/ChatGPT.app/Contents/Resources/codex','/opt/homebrew/bin/codex','/usr/local/bin/codex'].find(p=>fs.existsSync(p))||'codex'
 const dir=path.join(process.env.LOCALAPPDATA,'OpenAI','Codex','bin')
 try{
 const list=fs.readdirSync(dir).map(n=>path.join(dir,n,'codex.exe')).filter(f=>fs.existsSync(f)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs)
 if(list.length)return list[0]
 }catch{}
 return 'codex.exe'
}
module.exports.resolveMac=resolveMac
