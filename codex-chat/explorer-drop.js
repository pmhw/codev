'use strict'
const fs=require('node:fs/promises'),path=require('node:path')
function inside(root,file){
 const rel=path.relative(root,file)
 return rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel)
}
async function references(v,root,urls,workflow,tr){
 const ws=v.workspace
 if(!root||!ws.isTrusted||!ws.workspaceFolders?.some(f=>f.uri.scheme==='file'&&!path.relative(root,f.uri.fsPath)))
  throw Error(tr('请先打开并信任当前项目','Open a trusted project first'))
 const base=await fs.realpath(root),items=[]
 for(const url of new Set(urls)){
  const uri=v.Uri.parse(url,true),file=uri.fsPath
  if(uri.scheme!=='file'||!inside(root,file)||!inside(base,await fs.realpath(file)))
   throw Error(tr('请拖入当前项目内的文件或文件夹','Drop files or folders from the current project'))
  const stat=await fs.stat(file)
  const directory=stat.isDirectory(),name=path.basename(file),relative=path.relative(root,file)||'.'
  if(!directory&&!stat.isFile())throw Error(tr('不支持此文件类型','Unsupported file type'))
  const item={name,relative,directory,sourcePath:file}
  if(workflow){
   if(urls.length!==1)throw Error(tr('协作仅支持一个项目引用','Workflows accept one project reference'))
   item.shared=directory?{root,name:relative,text:'Project directory reference: '+JSON.stringify(relative)}:await require('./team-file').snapshot(ws,root,uri)
   item.input={type:'text'}
  }else if(directory){
   item.input={type:'text',text:'Project directory reference: '+JSON.stringify(relative)+' (use project tools to inspect as needed)',text_elements:[]}
  }else item.input=/\.(png|jpe?g|webp|gif)$/i.test(name)?{type:'localImage',path:file}:{type:'mention',name,path:file}
  items.push(item)
 }
 return items
}
module.exports={references}
