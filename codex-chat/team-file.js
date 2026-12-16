'use strict'
const fs=require('node:fs/promises'),path=require('node:path')

// Keep a snapshot of the explicit selection. Never use model-provided paths.
async function snapshot(ws,root,uri){
 if(!ws.isTrusted||!root||uri.scheme!=='file'||!ws.workspaceFolders?.some(f=>f.uri.scheme==='file'&&!path.relative(root,f.uri.fsPath)))throw Error('请先信任并打开当前项目 / Open a trusted project')
 const realRoot=await fs.realpath(root),file=await fs.realpath(uri.fsPath)
 const rel=path.relative(realRoot,file)
 if(!rel||rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel))throw Error('请选择当前项目中的文件 / Choose a file inside this project')
 const stat=await fs.stat(file)
 if(!stat.isFile()||stat.size>1000000)throw Error('请选择小于 1 MB 的文本文件 / Choose a text file under 1 MB')
 const text=(await ws.openTextDocument(uri)).getText()
 if(text.includes('\0')||!text.trim()||text.length>20000)throw Error('请选择非空文本文件，最多 20,000 字符 / Select nonempty text up to 20,000 characters')
 return {name:rel,root,text}
}
function bindFile(tools,shared,scope,ws){
 if(!shared){delete tools.file;return}
 if(!tools.file||!scope||!ws.isTrusted||path.relative(scope,shared.root))throw Error('共享文件与当前项目不匹配 / Shared file outside this project')
 tools.file.spec.description='Read the single project text file explicitly attached by the user to this task. Always returns the same snapshot.'
 tools.file.run=(_,signal)=>{
  signal.throwIfAborted()
  if(!ws.isTrusted)throw Error('Workspace trust required')
  return shared.text
 }
}
module.exports={snapshot,bindFile}
