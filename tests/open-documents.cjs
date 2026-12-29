'use strict'
const { _electron }=require('../codex-chat/node_modules/playwright-core'), fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict')
;(async()=>{
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'Codev-open-')),root=path.resolve(__dirname,'..'),engine=path.join(root,'engine/VSCodium.exe')
 const exec=(cmd,args,env=process.env)=>cp.execFileSync(cmd,args,{env,windowsHide:true,timeout:45000})
 const src=fs.readFileSync(path.join(root,'src/Codev.cs'),'utf8')
  .replace('AppDomain.CurrentDomain.BaseDirectory','@"'+root+'"')
  .replace(/static string profile=.*?;/,'static string profile=@"'+tmp+'";')
  .replace('if(first){using(var app=new Codev())','if(false){using(var app=new Codev())')
 fs.writeFileSync(path.join(tmp,'Launcher.cs'),'\ufeff'+src)
 exec(path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),['/nologo','/platform:x64','/target:winexe','/out:'+path.join(tmp,'Codev.exe'),path.join(tmp,'Launcher.cs')])
 exec(engine,[path.join(root,'bootstrap.cjs'),tmp],{...process.env,ELECTRON_RUN_AS_NODE:'1'})
 fs.writeFileSync(tmp+'/data/User/settings.json',JSON.stringify({'codev.autoUpdate':false,'codev.chat.autoFollow':false,'workbench.startupEditor':'none','workbench.editor.enablePreview':false}))
 const folder=path.join(tmp,'测试项目'),names=['文档 #1.md','sample & notes.txt','--test.js']
 fs.mkdirSync(folder)
 const files=names.map((n,i)=>{const file=path.join(folder,n);fs.writeFileSync(file,'codev_sample_'+i);return file})
 const app=await _electron.launch({executablePath:engine,args:['--user-data-dir',tmp+'/data','--extensions-dir',tmp+'/extensions','--disable-workspace-trust','--skip-welcome',folder]})
 try{
  const p=await app.firstWindow()
  await p.locator('.monaco-workbench').waitFor()
  await p.waitForTimeout(4500)
  for(const args of [['--open',files[0]],files.slice(1)]){
   exec(path.join(tmp,'Codev.exe'),args)
   for(const name of args.filter(a=>a!=='--open').map(a=>path.basename(a)))await p.locator('.tab').filter({hasText:name}).first().waitFor({timeout:18000})
  }
  assert.equal(app.windows().length,1)
  console.log('Opened in one window:',await p.locator('.tab').allInnerTexts())
  await p.screenshot({path:tmp+'/verified.png'})
  console.log(tmp)
 }finally{await app.close()}
})()
