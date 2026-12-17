const test=require('node:test'),assert=require('node:assert/strict'),path=require('path')
const {snippet,attach}=require('../codex-chat/snippets')
const root=process.cwd()
function editor(text,file='src/App.tsx',empty=false){
 return {selection:{isEmpty:empty,start:{line:8}},document:{languageId:'typescriptreact',uri:{scheme:'file',fsPath:path.join(root,file)},getText:()=>text,lineAt:()=>({text})}}
}
test('References use the selected snapshot with normalized line endings and exact lines',()=>{
 const value='const a = 1\r\nconst b = 2\r\n'
 const ref=snippet(value.replaceAll('\r',''),root,editor(value))
 assert.equal(ref.name,'src/App.tsx:9-10')
 assert.equal(ref.snippet.source.last,10)
 assert.ok(ref.input.text.includes('typescriptreact\nconst a = 1\nconst b = 2\n'))
 assert(!ref.input.text.includes(root))
 assert.equal(snippet('title\n',root,editor('title',undefined,true)).name,'src/App.tsx:9')
})
test('Unmatched prose stays plain, outside sources cannot supply paths, explicit code supports nested fences',()=>{
 assert(!snippet('如何操作？\n请确认一下',root,editor('other')))
 assert(!snippet('x',root,editor('x','../private.js')))
 assert(!snippet('x'.repeat(20001),root,null,true))
 assert(!snippet('const x=3',root,editor('const x=3','../private.js')).snippet.source)
 assert.match(snippet('function f(){ return 1 }',root).input.text,/function f/)
 const raw='let x = "'+String.fromCharCode(96).repeat(3)+'"'
 assert(snippet(raw,root).input.text.endsWith(String.fromCharCode(96).repeat(4)))
})
test('Repeated selection deduplicates and team mode shares just one selected snapshot',()=>{
 const t={attached:[],cwd:root,workflow:'design'}
 const ref=snippet('x',root,editor('x'))
 attach(t,ref);attach(t,ref);attach(t,snippet('y',root,editor('y')))
 assert.equal(t.attached.length,1)
 assert.deepEqual(t.attached[0].shared,{name:'src/App.tsx:9',root,text:'x'})
 const chat={attached:[]}
 attach(chat,snippet('const a=1'));attach(chat,snippet('const a=1'))
 assert.equal(chat.attached.length,1)
})
