const v = require('vscode')
const w = v.window
const ui=require('./ui.json'),L=ui[v.env?.language?.toLowerCase()]||ui.en
const scheme = 'codev-preview'
const previews = new Map()
const showDialog=data=>v.commands.executeCommand('codev.showDialog',{...data,id:require('node:crypto').randomUUID()})
const input=async(title,value='',password=false)=>(await showDialog({title,input:{value,password}}))?.value
function endpoint(value){
 const url = new URL(value)
 if(url.username || url.password || url.search || url.hash ||
 !(url.protocol==='https:' || (url.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname))))
 throw Error(L[38])
 return url.href.replace(/\/+$/,'')+'/chat/completions'
}
async function configure(ctx){
 const old=ctx.globalState.get('service')
 const base=await input(L[36],old?.base||'https://api.openai.com/v1')
 if(!base)return
 const url=endpoint(base.trim())
 const model=await input(L[21],old?.model||'')
 if(!model?.trim())return
 const token=await input(L[37],'',true)
 if(token===undefined)return
 if(token.trim())await ctx.secrets.store(url,token.trim())
 else await ctx.secrets.delete(url)
 const service={base:base.trim(),model:model.trim()}
 await ctx.globalState.update('service',service)
 w.showInformationMessage(L[35]+' · '+new URL(url).host+' · '+model)
 return service
}
async function run(ctx,edit){
 const editor=w.activeTextEditor, doc=editor?.document, range=editor?.selection
 const selected=range&&!range.isEmpty?doc.getText(range):''
 if(edit&&!selected)return w.showInformationMessage(L[24])
 const version=doc?.version
 const service=ctx.globalState.get('service')||await configure(ctx)
 if(!service)return
 const url=endpoint(service.base)
 const prompt=await input(edit?L[25]:L[26]+(selected?' · '+L[27]:''))
 if(!prompt?.trim())return
 if((await showDialog({title:L[20]+' → '+url+'  ·  '+L[39]+' '+selected.length+'?',detail:service.model+' · '+L[34],action:L[20]}))?.value!=='confirm')return
 const token=await ctx.secrets.get(url)
 const result=await w.withProgress({location:v.ProgressLocation.Notification,title:'Codev · '+L[28],cancellable:true},async (_,cancel)=>{
 const ac=new AbortController()
 const sub=cancel.onCancellationRequested(()=>ac.abort())
 const timer=setTimeout(()=>ac.abort(),120000)
 try{
 const res=await fetch(url,{method:'POST',redirect:'error',signal:ac.signal,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({model:service.model,messages:[
 {role:'system',content:edit?'Return only replacement text for the selection, without markdown fences. Preserve indentation.':'You are a coding assistant. Respond in the language of the question.'},
 {role:'user',content:prompt+(selected?'\n\nSelection:\n'+selected:'')}]})})
 if(!res.ok)throw Error('HTTP '+res.status+' · '+L[33])
 const answer=(await res.json()).choices?.[0]?.message?.content
 if(typeof answer!=='string'||!answer.trim())throw Error(L[31])
 return answer
 }finally{clearTimeout(timer);sub.dispose()}
 })
 if(!edit)return w.showTextDocument(await v.workspace.openTextDocument({content:result,language:'markdown'}),{viewColumn:v.ViewColumn.Beside,preview:false})
 const replacement=result.replace(/^```[^\n]*\n([\s\S]*?)\r?\n```\s*$/,'$1')
 const stale=()=>doc.isClosed||doc.version!==version
 if(stale())throw Error(L[29])
 const key=scheme+':/'+require('crypto').randomUUID()+'/'+encodeURIComponent(require('path').basename(doc.fileName))
 const uri=v.Uri.parse(key)
 const original=doc.getText()
 previews.set(uri.toString(),original.slice(0,doc.offsetAt(range.start))+replacement+original.slice(doc.offsetAt(range.end)))
 await v.commands.executeCommand('vscode.diff',doc.uri,uri,'Codev · '+L[22])
 if(await w.showInformationMessage(L[30],L[18],L[19])===L[18]){
 if(stale())throw Error(L[29])
 const change=new v.WorkspaceEdit()
 change.replace(doc.uri,range,replacement)
 if(!await v.workspace.applyEdit(change))throw Error(L[32])
 await w.showTextDocument(doc)
 }
}
function activate(ctx){
 const command=(id,fn)=>ctx.subscriptions.push(v.commands.registerCommand('codev.'+id,async()=>{try{await fn()}catch(e){w.showErrorMessage('Codev · '+(e.name==='AbortError'?L[23]:e.message))}}))
 ctx.subscriptions.push(v.workspace.registerTextDocumentContentProvider(scheme,{provideTextDocumentContent:u=>previews.get(u.toString())}),v.workspace.onDidCloseTextDocument(d=>previews.delete(d.uri.toString())))
 command('config',()=>configure(ctx))
 command('edit',()=>run(ctx,true))
 command('ask',()=>run(ctx,false))
 command('agent',()=>{const t=w.createTerminal({name:'Codev · Codex',shellPath:require('./cli.js')()});t.show()})
 command('home',async()=>{
 const actions=['vscode.openFolder','workbench.action.files.newUntitledFile','codev.ask','codev.edit','codev.agent','codev.config']
 const chosen=await w.showQuickPick(['folder-opened','new-file','comment-discussion','diff','terminal','settings-gear'].map((icon,i)=>'$('+icon+')  '+L[i+11]).map((label,i)=>({label,id:actions[i]})),{title:'Codev   /   '+L[17]})
 if(chosen)await v.commands.executeCommand(chosen.id)
 })
 const item=w.createStatusBarItem(v.StatusBarAlignment.Left,10000)
 item.text='$(code) Codev';item.tooltip=L[17];item.command='codev.home';item.show();ctx.subscriptions.push(item)
}
module.exports={activate,endpoint}
