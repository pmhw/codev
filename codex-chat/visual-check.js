'use strict'
const fs=require('node:fs'),path=require('node:path')
function address(root,input){
 if(/^https?:\/\//i.test(input)){
  const u=new URL(input)
  if(u.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.username||u.password||u.search||u.hash)throw Error('Only local HTTP without credentials or query')
  return {url:u.href,origin:u.origin}
 }
 const file=require('./provider-agent').target(root,input,false)
 if(!/\.html?$/i.test(file))throw Error('Select project HTML')
 return {url:'http://codev.local/'+path.relative(root,file).split(path.sep).map(encodeURIComponent).join('/'),origin:'http://codev.local',static:true}
}
async function run(root,input,click,dir,signal){
 const site=address(root,input)
 const {chromium}=require('playwright-core')
 let browser
 for(const channel of ['msedge','chrome']){
  try{browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,timeout:10000});break}catch{}
 }
 if(!browser)throw Error('请安装 Edge 或 Chrome / Install Edge or Chrome')
 const stop=()=>browser.close().catch(()=>{})
 signal.addEventListener('abort',stop,{once:true})
 const reports=[]
 try{
  for(const width of [1440,390]){
   signal.throwIfAborted()
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',acceptDownloads:false})
   let errors=0,blocked=0
   await context.routeWebSocket('**/*',socket=>socket.close())
   await context.route('**/*',async route=>{
    try{
     const req=route.request(),u=new URL(req.url())
     if(u.origin!==site.origin||!['GET','HEAD'].includes(req.method())){blocked++;return await route.abort()}
     if(!site.static)return await route.continue()
     const name=decodeURIComponent(u.pathname.slice(1))
     if(!/\.(html?|js|mjs|css|png|svg|jpe?g|gif|webp|ico|woff2?|ttf)$/i.test(name)||/(^|[\\/])\./.test(name))throw Error()
     const file=require('./provider-agent').target(root,name,false),stat=fs.statSync(file)
     if(!stat.isFile()||stat.nlink!==1||stat.size>12000000)throw Error()
     await route.fulfill({path:file})
    }catch{blocked++;await route.abort().catch(()=>{})}
   })
   const page=await context.newPage()
   page.on('pageerror',()=>errors++)
   page.on('response',r=>{if(r.status()>=400)errors++})
   page.setDefaultTimeout(5500)
   const res=await page.goto(site.url,{waitUntil:'domcontentloaded',timeout:15000})
   if(!res?.ok())throw Error('Page unavailable · '+(res?.status()||input))
   let clicked=false
   if(click){
    try{await page.getByText(click,{exact:true}).filter({visible:true}).click({timeout:2500});clicked=true}catch{}
   }
   await page.waitForTimeout(400)
   const info=await page.evaluate(()=>({
    overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
    empty:!document.body.innerText.trim()&&!document.querySelector('canvas,svg,img,video'),
    unlabeled:[...document.querySelectorAll('button,a[href],input:not([type=hidden])')].filter(x=>x.getClientRects().length&&!x.innerText.trim()&&!x.labels?.length&&!['aria-label','aria-labelledby','title','alt','placeholder'].some(k=>x.getAttribute(k))).length
   }))
   const file=path.join(dir,width+'.png')
   await page.screenshot({path:file,animations:'disabled'})
   reports.push({width,...info,errors,blocked,clicked,file})
   await context.close()
  }
  return reports
 }finally{signal.removeEventListener('abort',stop);await stop()}
}
module.exports={address,run}
