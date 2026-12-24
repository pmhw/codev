'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
const entry=require.resolve('../codex-chat/index.js'),load=require('node:module').createRequire(entry)
const root=path.dirname(entry)
async function setup(t,{empty=false,saved,confirm=false}={}){
 let provider,post,writer,locked=false,prompts=0
 const messages=[],calls=[],threads=new Map(),settings=new Map([['codev.tabs.v1',saved]])
 if(saved)threads.set(saved.homeId,{id:saved.homeId,cwd:root,turns:[]})
 class Server{
  constructor(notify){this.ready=Promise.resolve();this.notify=notify;this.child=new (require('node:events').EventEmitter)()}
  dispose(){this.closed=true}
  async request(method,p){
   calls.push([method,p.threadId])
   if(method==='thread/list')return {data:[...threads.values()]}
   if(method.endsWith('/list'))return {data:[]}
   if(method==='thread/start'||method==='thread/fork'){
    const thread={id:'chat-'+threads.size,cwd:root,turns:[]}
    threads.set(thread.id,thread);return {thread}
   }
   if(method==='thread/resume'&&locked)throw Error('already has an active writer')
   if(method==='turn/start'){
    writer=this
    this.turn={id:'turn-'+calls.length,status:'completed',items:[]}
    threads.get(p.threadId).turns.push(this.turn)
    return {turn:this.turn}
   }
   return {thread:threads.get(p.threadId)}
  }
 }
 const noop=()=>{},v={env:{language:'en'},workspace:{workspaceFolders:empty?[]:[{uri:{scheme:'file',fsPath:root}}],isTrusted:true,getConfiguration:()=>({get:k=>k==='writerConflict'?'continue':false})},
 commands:{registerCommand:noop,executeCommand:async()=>{}},Uri:{joinPath:()=>''},StatusBarAlignment:{Right:1},
 window:{showInformationMessage:noop,registerWebviewViewProvider:(_,p)=>provider=p,createStatusBarItem:()=>({show:noop})}}
 const mocks={vscode:v,'./server':Server,'./dialogs':()=>({confirm:async(_,opts,yes)=>{prompts++;return confirm?yes:undefined}}),'./ssh':{register:noop},'./project-actions':{actions:noop},'./commit-message':noop,'./team':()=>()=>false,'./home':()=>noop,'./update':{updater:noop}}
 const mod={}
 new Function('require','module','setInterval',fs.readFileSync(entry,'utf8'))(k=>mocks[k]||load(k),mod,noop)
 const ctx={extensionPath:root,subscriptions:[],globalState:{get:(k,d)=>k==='shown'||d},workspaceState:{get:k=>settings.get(k),update:(k,val)=>settings.set(k,val)}}
 mod.exports.activate(ctx)
 t.after(()=>ctx.subscriptions.forEach(s=>s?.dispose?.()))
 provider.resolveWebviewView({visible:true,onDidDispose:noop,webview:{asWebviewUri:()=>'',onDidReceiveMessage:f=>post=f,postMessage:m=>messages.push(m)}})
 await post({kind:'ready'})
 const current=()=>messages.findLast(m=>m.kind==='session')
 const send=async(kind='send')=>{
  writer=null
  await post({kind,key:current().key,id:current().id,cwd:root,text:'next'})
  if(writer)writer.notify('turn/completed',{threadId:writer.ownedId,turn:writer.turn})
 }
 return {post,send,current,calls,lock:value=>locked=value,prompts:()=>prompts,turns:()=>calls.filter(c=>c[0]==='turn/start').map(c=>c[1])}
}
test('default sends reuse the same thread, plus starts a separate thread',async t=>{
 const x=await setup(t)
 await x.send();await x.send();await x.send()
 await x.post({kind:'new'});await x.send()
 assert.deepEqual(x.turns(),['chat-0','chat-0','chat-0','chat-1'])
})
test('repeat start-page sends reuse their own thread, independent from default',async t=>{
 const x=await setup(t)
 await x.send();await x.send('homeTask');await x.send('homeTask')
 assert.deepEqual(x.turns(),['chat-0','chat-1','chat-1'])
})
test('default cannot silently fork even with automatic branching enabled',async t=>{
 const x=await setup(t)
 await x.send();x.lock(true);await x.send()
 assert.equal(x.prompts(),1)
 assert.equal(x.calls.some(([k])=>k==='thread/fork'),false)
 x.lock(false);await x.send()
 assert.deepEqual(x.turns(),['chat-0','chat-0'])
})
test('empty window restores its saved default by ID and directory',async t=>{
 const x=await setup(t,{empty:true,saved:{homeId:'saved',homeCwd:root},confirm:true})
 await x.send()
 assert.deepEqual(x.turns(),['saved'])
})
test('confirmed branch stays selected after completion and receives the follow-up',async t=>{
 const x=await setup(t,{confirm:true})
 await x.send();x.lock(true);await x.send()
 x.lock(false)
 await new Promise(resolve=>setTimeout(resolve,1100))
 assert.equal(x.current().id,'chat-1')
 await x.send()
 assert.deepEqual(x.turns(),['chat-0','chat-1','chat-1'])
 assert.equal(x.calls.filter(([k])=>k==='thread/fork').length,1)
})
