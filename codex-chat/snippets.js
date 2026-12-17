'use strict'
const path=require('node:path'),crypto=require('node:crypto')
const normalize=text=>text.replace(/\r\n?/g,'\n')
function looksLikeCode(text){
 return /^\s*(?:(?:export\s+)?(?:const|let|var)\s+[\w$]+\s*(?::[^=\n]+)?=|(?:export\s+)?(?:async\s+)?(?:function|def|func|fn)\s+\w+\s*\(|(?:from\s+[\w.]+\s+import|import\s+.*\s+from)\s+|(?:public|private|protected)\s+(?:static\s+)?\w+\s+\w+\s*[({=]|<[\w-]+(?:\s[^>]*?)?>.*<\/[\w-]+>|[.#][\w-]+\s*\{[^}]*:[^}]*\}|[A-Za-z_$][\w$.]*\([^()\n]*\);)/.test(text)||
  /^\s*[\[{][\s\S]*"[^"\n]+"\s*:[\s\S]*[\]}]\s*$/.test(text)
}
function snippet(text,root,editor,explicit=false){
 if(typeof text!=='string'||!text.trim()||text.length>20000||text.includes('\0'))return
 const raw=normalize(text),doc=editor?.document,sel=editor?.selection
 let source,language='',name
 if(root&&doc?.uri.scheme==='file'&&sel){
  const file=doc.uri.fsPath,rel=path.relative(root,file)
  if(rel&&rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel)){
   const line=sel.start.line
   const selected=sel.isEmpty?doc.lineAt(line).text:doc.getText(sel)
   if(normalize(selected)===raw||sel.isEmpty&&selected+'\n'===raw){
    const last=line+raw.replace(/\n$/,'').split('\n').length
    const range=(line+1)+(last>line+1?'-'+last:'')
    name=rel.replaceAll('\\','/')+':'+range
    language=doc.languageId||''
    source={file,line,last}
   }
  }
 }
 if(!source&&!explicit&&!looksLikeCode(raw))return
 const count=raw.replace(/\n$/,'').split('\n').length
 const fence=String.fromCharCode(96).repeat(Math.max(3,...(raw.match(/\x60+/g)||[]).map(s=>s.length+1)))
 const id=crypto.createHash('sha256').update((name||'')+'\0'+raw).digest('hex')
 const context=(name||'Snippet')+'\n'+fence+language+'\n'+raw+(raw.endsWith('\n')?'':'\n')+fence
 return {name:name||'Snippet · '+count,snippet:{id,raw,count,source},input:{type:'text',text:context,text_elements:[]}}
}
function attach(tab,item){
 if(!item||tab.attached.some(x=>x.snippet?.id===item.snippet.id))return
 if(tab.workflow){
  if(tab.attached.length||!tab.cwd||!item.snippet.source)return
  item.shared={name:item.name,root:tab.cwd,text:item.snippet.raw}
 }
 tab.attached.push(item)
}
module.exports={snippet,attach,looksLikeCode}
