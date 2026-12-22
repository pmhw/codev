'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {pathToFileURL,fileURLToPath}=require('node:url')
const {references}=require('../codex-chat/explorer-drop')
test('Explorer references keep project scope, do not upload a directory and preserve workflow selection limits',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'codev-ref-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const file=path.join(root,'a #.js'),dir=path.join(root,'示例')
 fs.mkdirSync(dir);fs.writeFileSync(file,'const foo=1');fs.writeFileSync(path.join(dir,'private.txt'),'not attached')
 const workspace={isTrusted:true,workspaceFolders:[{uri:{scheme:'file',fsPath:root}}],openTextDocument:async()=>({getText:()=> 'editor snapshot'})}
 const v={workspace,Uri:{parse:url=>({scheme:'file',fsPath:fileURLToPath(url)})}}
 const drop=(paths,team=false)=>references(v,root,paths.map(p=>pathToFileURL(p).href),team,(_,en)=>en)
 const items=await drop([file,dir,file])
 assert.equal(items.length,2)
 assert.equal(items[0].input.path,file)
 assert.equal(items[0].input.type,'mention')
 assert.equal(items[1].directory,true)
 assert.match(items[1].input.text,/示例/)
 assert.doesNotMatch(items[1].input.text,/private|not attached/)
 assert.equal((await drop([file],true))[0].shared.text,'editor snapshot')
 assert.match((await drop([dir],true))[0].shared.text,/示例/)
 await assert.rejects(drop([file,dir],true),/one project/)
 await assert.rejects(drop([path.dirname(root)]),/current project/)
 workspace.isTrusted=false
 await assert.rejects(drop([dir]),/trusted/)
})
