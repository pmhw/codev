const {chromium}=require('../codex-chat/node_modules/playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict')
const base=process.env.CODEV_TEST_APP||'engine/resources/app'
;(async()=>{
 let n=0
 const server=require('node:http').createServer((req,res)=>{
  n++
  const text=Array.from({length:310},(_,i)=>[17,283,49,193,321,74,116,217,51,308,144,89][(i+n)%12]+(i*17%11)).join(',')
  res.end(JSON.stringify({model:'local-fixture',choices:[{message:{content:text}}]}))
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await b.newPage({viewport:{width:620,height:860}})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const list=async()=>[{id:'saved',base:'http://127.0.0.1:'+server.address().port+'/v1',models:['local-fixture']}]
  const handler=require('../codex-chat/fingerprint').create({list,key:async()=>''},a=>a)
  await p.exposeFunction('request',async(_,m)=>({providers:m.kind==='apiList'?await list():await handler(m)}))
  const brand=fs.readFileSync(base+'/out/vs/workbench/workbench.desktop.main.css','utf8')
  const css=brand.slice(brand.indexOf('.codev-provider .cv-models'),brand.indexOf('.codev-version-card{',brand.indexOf('.codev-provider .cv-models')))
  await p.setContent('<style>body{background:#101215;--vscode-input-background:#15171e;--vscode-button-secondaryBackground:#333540;--vscode-button-background:#b5b2fc;--vscode-button-foreground:#171921;--vscode-button-secondaryForeground:#ddd}'+css+fs.readFileSync('src/fingerprint.css','utf8')+'</style><div id="bar"></div>')
  const workbench=fs.readFileSync(base+'/out/vs/workbench/workbench.desktop.main.js','utf8')
  const from=workbench.indexOf('function addCodevBar(')
  const script=workbench.slice(from,workbench.indexOf('})(this,this.instantiationService.invokeFunction',from)+1)
  const registry=script.match(/(\w+)\.registerCommand\('codev.openApiWindow/)[1]
  const menu=script.match(/(\w+)\.appendMenuItem/)[1],ids=script.match(/(\w+)\.TitleBarContext/)[1]
  await p.addScriptTag({content:'window.mount=('+registry+','+menu+','+ids+')=>('+script+')'})
  await p.evaluate(()=>{
   document.documentElement.lang='zh-CN'
   const root=document.querySelector('#bar')
   window.registered={}
   const run=window.mount({registerCommand:(id,fn)=>{window.registered[id]=fn}},{appendMenuItem(){}},{})
   run({rootContainer:root,leftContent:root,rightContent:root,_register(){}},{executeCommand:window.request})
  })
  await p.click('.codev-api-launch')
  await p.waitForSelector('#apiProvider option[value="saved"]',{state:'attached'})
  if(process.argv[2])await p.screenshot({path:process.argv[2]+'/entry.png'})
  await p.click('.cv-fp-launch')
  await p.click('.cv-fp .cv-api-save')
  await p.waitForSelector('.fp-rank')
  assert.equal(n,3)
  assert.equal(await p.locator('.fp-rank').count(),5)
  if(process.argv[2])await p.screenshot({path:process.argv[2]+'/api.png'})
  await p.setViewportSize({width:340,height:620})
  await p.click('.fp-modes button:last-child')
  await p.click('.cv-fp .cv-api-actions button:first-child')
  await p.waitForSelector('.fp-box textarea')
  for(const input of await p.locator('.fp-box textarea').all())await input.fill('1,2')
  await p.click('.cv-fp .cv-api-save')
  await p.getByText(/样本不足/).waitFor()
  assert.equal(n,3)
  assert.ok(await p.locator('.cv-fp').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
  if(process.argv[2])await p.screenshot({path:process.argv[2]+'/manual.png'})
  await p.keyboard.press('Escape')
  await p.locator('.cv-fp').waitFor({state:'hidden'})
  await p.click('dialog[open] .cv-api-close')
  await p.evaluate(()=>window.registered['codev.openFingerprintWindow']())
  await p.waitForSelector('dialog.cv-fp[open]')
  await p.waitForSelector('.cv-fp .fp-item')
  assert.equal(await p.locator('dialog[open]').count(),1)
  assert.deepEqual(errors,[])
  console.log('API, manual, narrow layout and Escape passed')
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
