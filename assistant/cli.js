const fs=require('fs'),path=require('path')
module.exports=()=>{
 if(process.platform!=='win32')return ['/Applications/Codex.app/Contents/Resources/codex','/Applications/ChatGPT.app/Contents/Resources/codex','/opt/homebrew/bin/codex','/usr/local/bin/codex'].find(p=>fs.existsSync(p))||'codex'
 const dir=path.join(process.env.LOCALAPPDATA,'OpenAI','Codex','bin')
 try{
 const list=fs.readdirSync(dir).map(n=>path.join(dir,n,'codex.exe')).filter(f=>fs.existsSync(f)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs)
 if(list.length)return list[0]
 }catch{}
 return 'codex.exe'
}
