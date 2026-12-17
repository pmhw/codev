const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),p=require('node:path'),os=require('node:os'),z=require('node:zlib'),crypto=require('node:crypto')
const {assemble,selectDelta}=require('../codex-chat/delta')
const {build}=require('../src/build-delta.cjs')
const {prepare}=require('../codex-chat/update')
function fixture(t){
 const root=fs.mkdtempSync(p.join(os.tmpdir(),'codev-test-'))
 t.after(()=>fs.promises.rm(root,{recursive:true,force:true,maxRetries:4}))
 const base=p.join(root,'base'),target=p.join(root,'target'),patch=p.join(root,'patch.gz')
 for(const dir of [base,target]){
  fs.mkdirSync(p.join(dir,'nested'),{recursive:true})
  fs.writeFileSync(p.join(dir,'nested','same'),'unmodified')
  fs.writeFileSync(p.join(dir,'changed'),dir===base?'old':'new')
 }
 fs.writeFileSync(p.join(base,'removed'),'x')
 fs.writeFileSync(p.join(target,'added'),'')
 return {base,target,patch,root}
}
test('rebuild only changed content and reject altered base or traversal',async t=>{
 const {base,target,patch,root}=fixture(t)
 const result=await build(base,target,'1','2',patch)
 assert.equal(result.changed,2)
 const dest=p.join(root,'dest')
 await assemble(patch,base,dest,'1','2')
 assert.equal(fs.readFileSync(p.join(dest,'changed'),'utf8'),'new')
 assert.ok(fs.existsSync(p.join(dest,'added')))
 assert.ok(!fs.existsSync(p.join(dest,'removed')))
 assert.ok(fs.existsSync(p.join(base,'removed')))
 await assert.rejects(assemble(patch,base,p.join(root,'wrong'),'3','2'),/header/)
 fs.writeFileSync(p.join(base,'nested','same'),'corrupt')
 await assert.rejects(assemble(patch,base,p.join(root,'bad'),'1','2'),/hash mismatch/)
 fs.writeFileSync(patch,z.gzipSync(JSON.stringify({format:1,from:'1',to:'2',entries:[['../escaped','d',493]]})))
 await assert.rejects(assemble(patch,base,p.join(root,'unsafe'),'1','2'),/path/)
 assert.ok(!fs.existsSync(p.join(root,'escaped')))
})
test('match only exact delta URL, version, digest and smaller size',()=>{
 const file={name:'app.zip',browser_download_url:'https://github.com/app.zip',size:200}
 const patch={name:'app-from-1.2.3.delta.gz',browser_download_url:'https://github.com/app-from-1.2.3.delta.gz',size:20,digest:'sha256:'+'a'.repeat(64)}
 const find=(props={},version='1.2.3')=>selectDelta({assets:[{...patch,...props}]},file,version)
 assert.deepEqual(find(),patch)
 for(const props of [{size:180},{digest:''},{browser_download_url:'https://other.invalid/app-from-1.2.3.delta.gz'}])assert.equal(find(props),undefined)
 assert.equal(find({},'1.2.2'),undefined)
})
test('failed delta verification retries full download once, cancellation never retries',async t=>{
 const {base,root}=fixture(t),old=global.fetch
 t.after(()=>{global.fetch=old})
 const file={name:'app.zip',browser_download_url:'https://github.com/app.zip',size:1000}
 const data=Buffer.from('incorrect')
 const patch={name:'app-from-1.2.3.delta.gz',browser_download_url:'https://github.com/app-from-1.2.3.delta.gz',size:data.length,digest:'sha256:'+crypto.createHash('sha256').update('different').digest('hex')}
 for(const cancel of [false,true]){
  const controller=new AbortController(),requests=[]
  global.fetch=async url=>{
   requests.push(url)
   if(url===file.browser_download_url)throw Error('full requested')
   if(cancel)controller.abort()
   return {ok:true,url,body:[data]}
  }
  await assert.rejects(prepare({release:{assets:[patch]},file,app:base,temp:fs.mkdtempSync(p.join(root,'tmp')),current:'1.2.3',latest:'2.0.0',signal:controller.signal,report(){}}),cancel?/abort/i:/full requested/)
  assert.deepEqual(requests,cancel?[patch.browser_download_url]:[patch.browser_download_url,file.browser_download_url])
 }
})
test('large scripts reuse their matching prefix and suffix',async t=>{
 const {base,target,root,patch}=fixture(t)
 const script=s=>'a'.repeat(50000)+s+'b'.repeat(50000)
 fs.writeFileSync(p.join(base,'script'),script('prior'))
 fs.writeFileSync(p.join(target,'script'),script('replacement'))
 const result=await build(base,target,'1','2',patch)
 assert.equal(result.bytes,'newreplacement'.length)
 const dest=p.join(root,'merged')
 await assemble(patch,base,dest,'1','2')
 assert.equal(fs.readFileSync(p.join(dest,'script'),'utf8'),script('replacement'))
})
