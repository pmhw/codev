// Run after branding. Exercise the packaged CSS against the desktop titlebar DOM.
const {chromium}=require('../codex-chat/node_modules/playwright-core')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const app=process.argv[2]||'engine/resources/app'
const css=fs.readFileSync(path.join(app,'out/vs/workbench/workbench.desktop.main.css'),'utf8')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  await page.setContent(`<body style="margin:0"><div class="monaco-workbench mac">
   <div class="part titlebar" style="height:36px"><div class="titlebar-container has-center">
    <div class="titlebar-left"><button class="codev-title-update codev-left" aria-label="Codev"></button><div class="window-controls-container"></div></div>
    <div class="titlebar-center"></div><div class="titlebar-right"></div>
   </div></div></div></body>`)
  await page.addStyleTag({content:css})
  const measure=()=>page.evaluate(()=>{
   const logo=document.querySelector('.codev-left').getBoundingClientRect()
   const controls=document.querySelector('.window-controls-container').getBoundingClientRect()
   return {x:logo.x,width:logo.width,end:controls.right}
  })
  for(const width of [340,1024]){
   await page.setViewportSize({width,height:120})
   for(const zoom of [.8,1,1.5])for(const counter of [true,false]){
    await page.evaluate(({zoom,counter})=>{
     document.body.style.zoom=zoom
     document.body.style.setProperty('--zoom-factor',zoom)
     document.querySelector('.titlebar-container').classList.toggle('counter-zoom',counter)
    },{zoom,counter})
    const normal=await measure()
    assert.ok(normal.end>=69.9&&normal.x>=normal.end+4&&normal.width>0,JSON.stringify(normal))
    await page.locator('.codev-left').click({timeout:1500})
    await page.locator('.monaco-workbench').evaluate(e=>e.classList.add('fullscreen'))
    assert.equal((await measure()).x,0)
    await page.locator('.monaco-workbench').evaluate(e=>e.classList.remove('fullscreen'))
    assert.deepEqual(await measure(),normal)
   }
  }
  await page.locator('.monaco-workbench').evaluate(e=>e.className='monaco-workbench windows')
  assert.equal((await measure()).x,0)
  console.log('Mac layout: 12 width/zoom combinations, full screen, restore, click and Windows position passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
