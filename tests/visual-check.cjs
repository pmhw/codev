'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const {address,run}=require('../codex-chat/visual-check')
const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'codev-visual-')))
console.log(root)
const html='<meta charset="UTF-8"><title>Example</title><button onclick="document.querySelector(\'div\').hidden=false">详情</button><div hidden style="width:800px;background:#afa">详情</div><input><img src="https://example.invalid/test.png">'
async function verify(){
 assert.throws(()=>address(root,'https://example.org'))
 assert.throws(()=>address(root,'http://localhost:8080/?key=1'))
 assert.throws(()=>address(root,'../index.html'))
 for(const stage of ['before','after']){
  fs.writeFileSync(path.join(root,'index.html'),stage==='before'?html:html.replace('800px','100%').replace('<input>','<input aria-label="Name">'))
  const dir=path.join(root,stage)
  fs.mkdirSync(dir)
  const rows=await run(root,'index.html','详情',dir,AbortSignal.timeout(45000))
  console.log(stage,rows)
  assert.ok(rows.every(x=>x.clicked&&x.blocked&&fs.statSync(x.file).size>500))
  assert.equal(rows[0].overflow,0)
  assert.equal(rows[1].overflow>0,stage==='before')
  assert.equal(rows[1].unlabeled,stage==='before'?1:0)
 }
}
verify().catch(e=>{console.error(e);process.exitCode=1})
