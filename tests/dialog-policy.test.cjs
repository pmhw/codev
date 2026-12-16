'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
test('Codev extensions use the shared modal UI',()=>{
 for(const dir of ['assistant','codex-chat']){
  for(const name of fs.readdirSync(path.join(__dirname,'..',dir))){
   if(!name.endsWith('.js')||['marked.js','purify.js'].includes(name))continue
   const source=fs.readFileSync(path.join(__dirname,'..',dir,name),'utf8')
   assert.doesNotMatch(source,/showInputBox\s*\(|\bmodal\s*:\s*true\b/,dir+'/'+name)
  }
 }
})
