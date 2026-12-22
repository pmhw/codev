const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const root=process.argv[2],out=path.join(root,'out'),prod=path.join(root,'product.json')
const product=JSON.parse(fs.readFileSync(prod))
// Extend the Windows system menu without replacing the OS window controls.
const mainFile=path.join(out,'mainImpl.js')
if(process.platform==='win32'&&fs.existsSync(mainFile)){
 const source=fs.readFileSync(mainFile,'utf8')
 const anchor='(F||oe)&&r&&this._register(P.fromNodeEventEmitter(e,"system-context-menu"'
 if(!source.includes('function installCodevWindowMenu(')){
  if(!source.includes(anchor))throw Error('Missing system menu hook')
  fs.writeFileSync(mainFile,source.replace(anchor,()=>'(F&&r&&('+installCodevWindowMenu.toString()+')(e)),'+anchor))
 }
}
function installCodevWindowMenu(win){
 const install=async()=>{
  try{
   const {execFile}=await import('node:child_process')
   const {resolve}=await import('node:path')
   if(win.isDestroyed())return
   const handle=win.getNativeWindowHandle().readBigInt64LE().toString()
   execFile(resolve(process.execPath,'../../Codev.exe'),['--window-menu',handle],{windowsHide:true},err=>{
    if(err)console.warn('Codev window menu:',err.message)
   })
  }catch(err){console.warn('Codev window menu:',err.message)}
 }
 win.hookWindowMessage(0x112,param=>{
  if((param.readUInt32LE()&0xfff0)===0x1D70&&!win.isDestroyed())
   win.webContents.send('vscode:runAction',{id:'codev.restoreWindow',from:'menu'})
 })
 install()
}
const js='vs/workbench/workbench.desktop.main.js',css='vs/workbench/workbench.desktop.main.css'
const fpCss=fs.readFileSync(path.join(__dirname,'fingerprint.css'),'utf8').trim()
// The Codev button has order -1. Keep the native traffic-light spacer ahead
// of it and let the workbench hide the spacer in full screen.
const macControlsCss=`
.monaco-workbench.mac:not(.web) .part.titlebar .titlebar-left>.window-controls-container{order:-2;margin-right:6px}
.monaco-workbench.mac:not(.web) .part.titlebar .titlebar-container:not(.counter-zoom)>.titlebar-left>.window-controls-container{min-width:calc(70px / var(--zoom-factor,1))}
`
// Keep the SCM view switch discoverable even before the pane is hovered.
const scmCss=`
.monaco-pane-view .pane>.pane-header.expanded>.actions:has(.codicon-list-tree,.codicon-list-flat){display:initial;flex:1;min-width:0;margin-left:6px}
.monaco-pane-view .pane>.pane-header>.actions .action-item:has(>.codicon-list-tree,>.codicon-list-flat){margin-right:auto}
.monaco-pane-view .pane:not(:hover):not(:focus-within)>.pane-header.expanded:not(.actions-always-visible,.focused)>.actions:not(.show-always,.show-expanded):has(.codicon-list-tree,.codicon-list-flat) .action-item:not(:has(.codicon-list-tree,.codicon-list-flat)){visibility:hidden}
`
function exposeScmSwitch(s){
 for(const mode of ['Tree','List']){
  const key='workbench.scm.action.set'+mode+'ViewModeNavigation'
  const start=s.indexOf(key),end=s.indexOf('})',start)
  if(start<0||end<0||end-start>460)throw Error('Missing SCM toolbar action: '+key)
  const action=s.slice(start,end)
  if(!action.includes('.SCMTitle')||!action.includes('isHiddenByDefault:!0'))throw Error('Unexpected SCM toolbar action: '+key)
  s=s.slice(0,start)+action.replace('isHiddenByDefault:!0','isHiddenByDefault:!1')+s.slice(end)
  // The upstream icon shows the current mode. Match the action's accessible label instead.
  const definition=s.indexOf('workbench.scm.action.set'+mode+'ViewMode"')
  const icon=s.indexOf('.list'+(mode==='Tree'?'Flat':'Tree'),definition)
  if(definition<0||icon<definition||icon>definition+240)throw Error('Missing SCM view icon: '+key)
  s=s.slice(0,icon)+'.list'+(mode==='Tree'?'Tree':'Flat')+s.slice(icon+9)
 }
 return s+'\n/* Codev SCM switch */\n'
}
function transform(name,fn){
 const file=path.join(out,name),src=fs.readFileSync(file,'utf8')
 const branded=src.includes('codev-title-update')&&(name===js?src.includes(barSource(src)):src.includes(fpCss)&&src.includes(cardCss)&&src.includes(commitCss)&&src.includes(toastCss))
 let patched=branded?src:fn(src)
 if(name===js&&!patched.includes('/* Codev SCM switch */'))patched=exposeScmSwitch(patched)
 if(name===css&&!patched.includes(scmCss))patched+=scmCss
 if(name===css&&!patched.includes(macControlsCss))patched+=macControlsCss
 if(branded&&patched===src)return
 if(patched===src)throw Error('Unsupported editor: '+name)
 fs.writeFileSync(file,patched)
 product.checksums[name]=crypto.createHash('sha256').update(patched).digest('base64').replace(/=+$/,'')
}
function barSource(s){
 const registry=s.match(/\b(\w+)\.registerCommand\("workbench\.action\./)?.[1]
 if(!registry)throw Error('Command registry unavailable')
 const parser=require('../codex-chat/ssh').parseTarget.toString().replace('net.isIPv6(address)',"(()=>{try{return new URL('http://'+host).hostname.startsWith('[')}catch{return false}})()")
 const menus=s.match(/for\(let \w+ of\[(\w+)\.TitleBarContext,\w+\.TitleBarTitleContext\]\)(\w+)\.appendMenuItem/)
 return addCodevBar.toString().replace('CODEV_FP',()=>'('+require('./fingerprint-ui.cjs').toString()+')').replaceAll('CODEV_MENU_IDS',menus?.[1]||'null').replaceAll('CODEV_MENU_REG',menus?.[2]||'null').replace('CODEV_SSH_PARSER',()=>parser).replaceAll('CODEV_REGISTRY',registry)
}
function addCodevBar(bar,commands){
 const doc=bar.leftContent.ownerDocument
function installDividerWheel(doc){
 function onDividerWheel(e){
  if(!e.deltaY||e.ctrlKey||e.metaKey||e.shiftKey||!e.target.closest?.('.monaco-sash.vertical'))return
  const aux=doc.querySelector('.part.auxiliarybar')?.getBoundingClientRect()
  if(!aux?.width||e.clientY<aux.top||e.clientY>aux.bottom)return
  const x=e.clientX,y=e.clientY
  const edge=Math.abs(x-aux.left)<6?aux.left-22:Math.abs(x-aux.right)<6?aux.right+22:null
  if(edge==null)return
  const area=doc.elementFromPoint(edge,y)?.closest('.part.editor .monaco-editor')
  const target=area?.querySelector('.editor-scrollable')
  if(!target)return
  e.preventDefault()
  const forwarded=new doc.defaultView.WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:edge,clientY:y,deltaMode:e.deltaMode,deltaX:e.deltaX,deltaY:e.deltaY})
  // Monaco reads Chromium's legacy wheel deltas first. Synthetic events invert them.
  for(const key of ['wheelDelta','wheelDeltaX','wheelDeltaY']){
   if(typeof e[key]==='number')Object.defineProperty(forwarded,key,{value:e[key]})
  }
  target.dispatchEvent(forwarded)
 }
 doc.addEventListener('wheel',onDividerWheel,{capture:true,passive:false})
 return ()=>doc.removeEventListener('wheel',onDividerWheel,true)
}

 bar._register({dispose:installDividerWheel(doc)})
 const run=(...args)=>commands.executeCommand(...args)
 const commitMenu=e=>{
  if(!e.target.closest?.('.scm-editor-toolbar .action-label.codicon-sparkle'))return
  e.preventDefault();e.stopImmediatePropagation()
  void run('codev.chooseCommitModel')
 }
 doc.addEventListener('contextmenu',commitMenu,true)
 bar._register({dispose:()=>doc.removeEventListener('contextmenu',commitMenu,true)})
 const logo=bar.appIcon||doc.createElement('button')
 if(!bar.appIcon)bar.leftContent.prepend(logo)
 logo.classList.add('codev-title-update','codev-left')
 const zh=(doc.documentElement.lang||navigator.language).startsWith('zh')
 const update=zh?'检查 Codev 更新':'Check for Codev updates'
 const t=(cn,en)=>zh?cn:en
 // Explorer drags disable iframe hit testing in the workbench. Handle only
 // our sidebar, leaving editor drops and external image drops untouched.
 function installExplorerDrop(){
  let resources=[],hint
  const hide=()=>{hint?.remove();hint=null}
  const reset=()=>{hide();resources=[]}
  function start(e){
   reset()
   if(!e.target.closest?.('.explorer-folders-view'))return
   try{
    const list=e.dataTransfer.getData('text/uri-list')
    const urls=list?list.split(/\r?\n/):JSON.parse(e.dataTransfer.getData('ResourceURLs'))
    if(Array.isArray(urls))resources=urls.filter(x=>typeof x==='string'&&x.startsWith('file:'))
   }catch{}
  }
  function handle(e){
   if(!resources.length)return
   const frame=[...doc.querySelectorAll('iframe.webview[src*="extensionId=codev.codex-chat&"][src*="purpose=webviewView"]')].find(f=>{
    const b=f.getBoundingClientRect()
    return f.checkVisibility()&&e.clientX>=b.left&&e.clientX<b.right&&e.clientY>=b.top&&e.clientY<b.bottom
   })
   if(!frame){if(e.type==='drop')reset();else hide();return}
   e.preventDefault();e.stopImmediatePropagation()
   e.dataTransfer.dropEffect='copy'
   if(e.type==='drop'){
    const urls=resources
    reset()
    void run('codev.dropContext',urls)
    return
   }
   if(!hint){
    hint=doc.createElement('div')
    hint.style.cssText='position:absolute;inset:6px;z-index:20;pointer-events:none;display:grid;place-items:center;border:1px dashed var(--vscode-focusBorder);border-radius:10px;background:var(--vscode-editorGroup-dropBackground,#8883)'
    const label=doc.createElement('span')
    label.style.cssText='padding:8px 14px;background:var(--vscode-editorWidget-background);color:var(--vscode-foreground);border:1px solid var(--vscode-focusBorder);border-radius:8px'
    label.textContent=t('松开以引用到当前对话','Drop to attach to chat')+' · '+resources.length
    hint.append(label);frame.parentElement.append(hint)
   }
  }
  const listeners=[['dragstart',start,false],['dragover',handle,true],['drop',handle,true],['dragend',reset,true],['dragleave',e=>{if(!e.relatedTarget)hide()},true]]
  for(const args of listeners)doc.addEventListener(...args)
  return ()=>{reset();for(const args of listeners)doc.removeEventListener(...args)}
 }
 bar._register({dispose:installExplorerDrop()})
 if(CODEV_MENU_REG&&CODEV_MENU_IDS){
  for(const menu of [CODEV_MENU_IDS.TitleBarContext,CODEV_MENU_IDS.TitleBarTitleContext]){
   bar._register(CODEV_MENU_REG.appendMenuItem(menu,{command:{id:'codev.restoreWindow',title:t('还原历史窗口…','Restore Previous Window…')},group:'1_codev',order:1}))
  }
 }
 const apiButton=doc.createElement('button')
 apiButton.className='codev-api-launch'
 apiButton.title=t('配置第三方模型 API','Configure third-party API')
 apiButton.setAttribute('aria-label',apiButton.title)
 apiButton.setAttribute('aria-haspopup','dialog')
 apiButton.style.cssText='position:relative;z-index:5;align-self:center;display:grid;place-items:center;flex:0 0 28px;height:28px;margin:0 2px 0 auto;padding:0;border:0;border-radius:7px;background:transparent;cursor:pointer;-webkit-app-region:no-drag'
 function vector(parent,name,attrs){
  const el=doc.createElementNS('http://www.w3.org/2000/svg',name)
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
  parent.append(el)
  return el
 }
 const glyph=vector(apiButton,'svg',{viewBox:'0 0 24 24',width:21,height:21,'aria-hidden':'true'})
 const gradient=vector(vector(glyph,'defs',{}),'linearGradient',{id:'cv-prism',x1:'0',y1:'0',x2:'.8',y2:'1'})
 ;['#f3ffff','#76edff','#548bff','#c7a0ff'].forEach((color,i)=>vector(gradient,'stop',{offset:[0,.32,.65,1][i],'stop-color':color}))
 const path=(d,fill,attrs={})=>vector(glyph,'path',{d,fill,...attrs})
 path('M8 7V3m8 4V3M12 17v4','none',{stroke:'url(#cv-prism)','stroke-linecap':'round','stroke-width':2.5})
 path('M4 7Q4 6 5 6H19Q20 6 20 7L19 11Q18 17 12 19Q6 17 5 11Z','url(#cv-prism)',{stroke:'#a7cfff','stroke-width':.65})
 path('M5 7H19L16 9 6 11Z','#ffffff77')
 path('M6 12L12 18 9 12Z','#164cbb88')
 path('M14 8L9 13H12L10 17 16 11H13Z','#fff')
 path('M20 0L21 2.6 24 3.5 21 4.4 20 7 19 4.4 16 3.5 19 2.6Z','#e2faff')
 apiButton.onmouseenter=()=>{apiButton.style.background='#818afa22';glyph.style.filter='drop-shadow(0 0 3px #68adff88)'}
 apiButton.onmouseleave=()=>{apiButton.style.background='transparent';glyph.style.filter='none'}

 apiButton.ondblclick=e=>e.stopPropagation()
 bar.rightContent.prepend(apiButton)
 bar._register({dispose:()=>apiButton.remove()})
 const teamButton=doc.createElement('button')
 teamButton.className='codev-team-launch'
 teamButton.title=t('多智能体协作','Agent team')
 teamButton.setAttribute('aria-label',teamButton.title)
 const teamIcon=vector(teamButton,'svg',{viewBox:'0 0 24 24',width:20,height:20,'aria-hidden':'true'})
 const teamGradient=vector(vector(teamIcon,'defs',{}),'linearGradient',{
  id:'codev-team-gradient',x1:'0',y1:'0',x2:'1',y2:'1'
 })
 vector(teamGradient,'stop',{offset:'0%','stop-color':'#baf7ef'})
 vector(teamGradient,'stop',{offset:'46%','stop-color':'#94bfff'})
 vector(teamGradient,'stop',{offset:'100%','stop-color':'#bc9aff'})
 const teamPaint='url(#codev-team-gradient)'
 vector(teamIcon,'path',{d:'M12 5.4 5.5 16.2 Q5 17 6 17h12q1 0 .5-.8Z',
  fill:teamPaint,'fill-opacity':.14,stroke:teamPaint,'stroke-width':1.4,'stroke-linejoin':'round'})
 for(const [cx,cy] of [[12,5.4],[5.5,17],[18.5,17]]){
  vector(teamIcon,'circle',{cx,cy,r:2.45,fill:'#171c31',stroke:teamPaint,'stroke-width':1.5})
 }
 vector(teamIcon,'path',{d:'M12 9.6q.55 2.8 3.35 3.4Q12.55 13.6 12 16.4q-.55-2.8-3.35-3.4Q11.45 12.4 12 9.6Z',fill:'#eef6ff'})
 apiButton.after(teamButton)
 teamButton.onclick=()=>run('codev.team')
 teamButton.ondblclick=e=>e.stopPropagation()
 bar._register({dispose:()=>teamButton.remove()})
 const chatButton=doc.createElement('button')
 chatButton.className='codev-team-launch codev-chat-launch'
 chatButton.title=t('显示或隐藏聊天','Toggle chat')
 chatButton.setAttribute('aria-label',chatButton.title)
 const chatIcon=vector(chatButton,'svg',{viewBox:'0 0 24 24',width:19,height:19,'aria-hidden':'true'})
 vector(chatIcon,'path',{d:'M4 4h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm16 5h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1v3l-4-3h-3',fill:'none',stroke:'currentColor','stroke-width':1.5,'stroke-linecap':'round','stroke-linejoin':'round'})
 teamButton.after(chatButton)
 chatButton.onclick=()=>run('codev.toggleChat')
 chatButton.ondblclick=e=>e.stopPropagation()
 bar._register({dispose:()=>chatButton.remove()})


 const make=(parent,tag,cls,text)=>{
  const el=doc.createElement(tag)
  el.className=cls
  if(text)el.textContent=text
  parent.append(el)
  return el
 }
 const modal=make(bar.rootContainer.closest('.monaco-workbench')||doc.body,'dialog','codev-provider')
 modal.setAttribute('aria-label',apiButton.title)
 const head=make(modal,'div','cv-api-head')
 head.append(glyph.cloneNode(true))
 make(head,'strong','',t('接口与模型管理','Third-party models'))
 const exit=make(head,'button','cv-api-close','×')
 exit.title=t('关闭','Close');exit.setAttribute('aria-label',exit.title)
 const fields=make(modal,'fieldset','')
 function control(label,tag,id){
  const row=make(fields,'label','')
  make(row,'span','',label)
  const el=make(row,tag,'')
  el.id=id;el.spellcheck=false;return el
 }
 const provider=control(t('服务接口','Provider'),'select','apiProvider')
 const base=control(t('API 地址 · 兼容 OpenAI Chat Completions','API URL · OpenAI Chat Completions'),'input','apiBase')
 base.placeholder='https://api.example.com/v1';base.maxLength=1500
 const model=control(t('模型 ID','Model ID'),'input','apiModel')
 model.placeholder='model-id';model.maxLength=160

 const secret=control('API Key','input','apiSecret')
 fields.insertBefore(secret.parentElement,model.parentElement)
 secret.type='password';secret.autocomplete='new-password';secret.maxLength=4096
 const info=make(fields,'div','cv-api-info');info.setAttribute('role','status')
 const actions=make(fields,'div','cv-api-actions')
 const test=make(actions,'button','',t('测试连接','Test connection'))
 const save=make(actions,'button','cv-api-save',t('保存并加载','Save & load'))
 let catalog=[],sequence=0
 function hint(text,error=false){info.textContent=text;info.classList.toggle('error',error)}
 const manage=make(fields,'section','cv-models')
 fields.insertBefore(manage,model.parentElement)
 const tools=make(manage,'div','cv-model-tools')
 const count=make(tools,'strong','')
 const all=make(tools,'button','',t('全选','All'))
 const none=make(tools,'button','',t('全不选','None'))
 const filter=make(manage,'input','')
 filter.placeholder=t('搜索模型','Search models')
 const rows=make(manage,'div','cv-model-list')
 const reveal=make(fields,'button','cv-key-view',t('查看已保存的密钥','View saved key'))
 fields.insertBefore(reveal,manage)
 const add=make(model.parentElement,'button','cv-add',t('添加','Add'))
 model.placeholder=t('输入额外的模型 ID','Additional model ID')
 const revoke=make(fields,'button','cv-key-view cv-revoke',t('撤销当前工作区的第三方 Agent 授权','Reset workspace API agent permissions'))
 revoke.onclick=async()=>{
  try{
   await run('codev.revokeApiGrants')
   hint(t('已撤销。后续工具调用将重新请求批准。','Permissions reset. Future operations require approval.'))
  }catch{hint(t('撤销失败，请重试','Reset failed. Try again.'),true)}
 }
 const refreshModels=make(actions,'button','cv-detect',t('检测模型','Detect models'))
 actions.prepend(refreshModels)
 let scan=0,delay,ids=[],enabled=new Set(),viewing=false
 function invalidate(){scan++;clearTimeout(delay);save.disabled=false}
 function counts(){count.textContent=t('启用模型','Enabled')+'   '+enabled.size+' / '+ids.length}
 function render(){
  counts();rows.replaceChildren()
  manage.hidden=!ids.length
  filter.hidden=ids.length<6
  const query=filter.value.trim().toLowerCase()
  for(const id of ids){
   if(!id.toLowerCase().includes(query))continue
   const line=make(rows,'label','cv-model-row')
   const name=make(line,'span','',id);name.title=id
   const toggle=make(line,'input','')
   toggle.type='checkbox';toggle.checked=enabled.has(id)
   toggle.onchange=()=>{if(toggle.checked)enabled.add(id);else enabled.delete(id);counts()}
  }
  if(!rows.childElementCount)make(rows,'span','',t('没有匹配的模型','No matches'))
 }
 filter.oninput=render
 all.onclick=()=>{enabled=new Set(ids);render()}
 none.onclick=()=>{enabled.clear();render()}
 function appendModel(){
  const id=model.value.trim()
  if(!id)return
  if(!ids.includes(id))ids.push(id)
  enabled.add(id);model.value='';filter.value='';render();rows.scrollTop=rows.scrollHeight
 }
 add.onclick=appendModel
 model.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();appendModel()}}
 reveal.onclick=async()=>{
  if(viewing||!provider.value)return
  viewing=true;invalidate();secret.value='';modal.close()
  try{await run('codev.providerRequest',{kind:'apiViewKey',provider:provider.value})}
  finally{viewing=false;if(modal.isConnected&&!modal.open)modal.showModal()}
 }
 function select(){
  invalidate()
  const item=catalog.find(p=>p.id===provider.value)
  base.value=item?.base||'';base.readOnly=!!item
  ids=[...(item?.models||[])];enabled=new Set(ids.filter(id=>!item.disabled?.includes(id)))
  model.value='';filter.value='';secret.value='';reveal.hidden=!item?.has
  secret.placeholder=item?.has?t('••••••••    已保存，输入新密钥可替换','••••••••    Saved · enter to replace'):t('可选','Optional')
  render()
  hint(t('启用的模型可在「协作」中选择。停用不影响已绑定的角色。','Enabled models appear in Team. Existing assignments are preserved.'))
 }
 async function detect(){
  clearTimeout(delay)
  const url=base.value.trim(),version=++scan
  if(!url)return hint(t('请填写接口地址','Enter an API URL'),true)
  save.disabled=true
  hint(t('正在读取模型列表…','Loading models…'))
  try{
   const result=await run('codev.providerRequest',{kind:'apiDetect',base:url,secret:secret.value,provider:provider.value})
   if(version!==scan||!modal.open)return
   if(result.error)return hint(result.error,true)
   const known=new Set(ids)
   for(const id of result.providers)if(!known.has(id)){ids.push(id);enabled.add(id)}
   filter.value='';render()
   hint(t('检测到 '+result.providers.length+' 个模型，保存后加载已勾选的模型。',result.providers.length+' models found. Save to load selected models.'))
  }catch{if(version===scan)hint(t('无法检测，可手动填写。','Detection failed. Enter IDs manually.'),true)}
  finally{if(version===scan)save.disabled=false}
 }
 function schedule(){
  invalidate()
  hint(t('填好地址和密钥后将自动检测模型。','Models are detected after you enter the URL and key.'))
  if(base.value.trim()&&secret.value.trim()){save.disabled=true;delay=setTimeout(detect,750)}
 }
 base.oninput=()=>{ids=[];enabled.clear();filter.value='';render();schedule()}
 secret.oninput=schedule
 refreshModels.onclick=detect
 provider.onchange=select
 async function request(kind){
  if(kind==='apiSave')appendModel()
  const address=base.value.trim(),name=model.value.trim()||[...enabled][0]||ids[0]
  if(kind!=='apiList'&&(!address||!name))return hint(t('请填写接口地址和模型 ID','Enter API URL and model ID'),true)
  clearTimeout(delay);scan++
  const token=++sequence
  fields.disabled=true
  hint(kind==='apiTest'?t('正在测试连接…','Connecting…'):t('正在处理…','Working…'))
  try{
   const result=await run('codev.providerRequest',{kind,base:address,model:name,provider:provider.value,secret:secret.value,ids,enabled:[...enabled]})
   if(token!==sequence)return
   if(result.error)return hint(result.error,true)
   if(kind==='apiTest')return hint(t('连接成功','Connected'))
   catalog=result.providers
   provider.replaceChildren()
   make(provider,'option','',t('＋ 添加新接口','＋ New endpoint')).value=''
   for(const p of catalog)make(provider,'option','',p.base+'   ·   '+p.models.length+t(' 个模型',' models')).value=p.id
   provider.value=catalog[0]?.id||''
   select()
   if(kind==='apiSave')hint(t('已保存，已加载 '+enabled.size+' 个模型。','Saved · '+enabled.size+' models loaded.'))
  }catch{if(token===sequence)hint(t('无法连接 Codev 配置服务','Codev configuration unavailable'),true)}
  finally{if(token===sequence){fields.disabled=false;if(kind==='apiList')base.focus()}}
 }
 function openProvider(){
  if(modal.open||viewing)return
  secret.value='';modal.showModal();request('apiList')
 }
 test.onclick=()=>request('apiTest')
 save.onclick=()=>request('apiSave')
 exit.onclick=()=>modal.close()
 modal.onclose=()=>{invalidate();sequence++;secret.value=''}
 modal.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();modal.close()}}
 apiButton.onclick=openProvider
 bar._register(CODEV_REGISTRY.registerCommand('codev.openApiWindow',openProvider))
 bar._register({dispose:()=>modal.remove()})
 // Bind the provider window first. A detector error must not break other title bar controls.
 try{
  const mountFingerprint=CODEV_FP
  const detector=mountFingerprint({modal,make,t,run,actions,providers:()=>catalog,selected:()=>provider.value})
  bar._register(detector)
  bar._register(CODEV_REGISTRY.registerCommand('codev.openFingerprintWindow',async()=>{
   if(!modal.open){
    const response=await run('codev.providerRequest',{kind:'apiList'})
    if(response.error)throw Error(response.error)
    catalog=response.providers
   }
   detector.open()
  }))
 }catch(error){console.error('Codev fingerprint initialization failed',error)}

 const approvals=[]
 let shown=null,closing=false
 function sshDialog(job,box,close){
  const parse=CODEV_SSH_PARSER
  box.classList.add('cv-ssh')
  close.setAttribute('aria-label',t('关闭','Close'))
  const body=make(box,'div','cv-dialog-body')
  function field(parent,label,placeholder,tag='input'){
   const wrap=make(parent,'label','',label)
   const el=make(wrap,tag,'')
   el.placeholder=placeholder;el.spellcheck=false;el.autocomplete='off'
   return el
  }
  const saved=field(body,t('本机连接','Local connections'),'','select')
  make(saved,'option','',t('＋ 新建连接','＋ New connection')).value=''
  const names=new Map(job.data.sshNames||[])
  for(const label of job.data.ssh){
   const name=names.get(label)
   make(saved,'option','',name?name+'  ·  '+label:label).value=label
  }
  const host=field(body,t('主机或 SSH 别名','Host or SSH alias'),t('地址、别名或粘贴 ssh 命令','Address, alias or paste an ssh command'))
  const pair=make(body,'div','cv-ssh-pair')
  const user=field(pair,t('用户名','Username'),t('使用 SSH 默认值','SSH default'))
  const port=field(pair,t('端口','Port'),t('默认 22','Default 22'))
  port.inputMode='numeric'
  const note=field(body,t('备注名称（可选）','Connection name (optional)'),t('例如：生产服务器、测试环境','e.g. Production server'))
  note.maxLength=48
  const info=make(body,'div','cv-api-info')
  info.setAttribute('aria-live','polite')
  const footer=make(box,'div','cv-api-actions')
  const remove=make(footer,'button','cv-ssh-delete')
  const cancel=make(footer,'button','',t('取消','Cancel'))
  const save=make(footer,'button','',t('仅保存','Save only'))
  const connect=make(footer,'button','cv-api-save')
  let confirming=false,target
  function update(){
   confirming=false;remove.hidden=!saved.value
   remove.textContent=t('删除','Delete')
   const h=host.value.trim(),u=user.value.trim(),p=port.value.trim()
   const address=h.includes(':')&&!h.startsWith('[')?'['+h+']':h
   target=/^[\w.-]*$/.test(u)&&/^\d*$/.test(p)&&!/@|\s/.test(h)&&parse((u?u+'@':'')+address+(p?':'+p:''))
   const invalid=!!h&&!target
   info.textContent=invalid?t('请检查主机、用户名及端口（1–65535）。','Check host, username and port (1–65535).'):t('地址和备注仅保存在本机。密钥由系统 SSH 管理，密码在终端中输入。','Addresses and names are saved locally. System SSH handles keys and prompts for passwords in the terminal.')
   info.classList.toggle('error',invalid)
   const same=target&&target.label===saved.value&&note.value.trim()===(names.get(saved.value)||'')
   connect.textContent=same?t('连接','Connect'):t('保存并连接','Save and connect')
   connect.disabled=!target;save.disabled=!target||same
  }
  function fill(item){
   const args=item?.args||[]
   user.value=args.includes('-l')?args[args.indexOf('-l')+1]:''
   port.value=args.includes('-p')?args[1]:''
   host.value=args.at(-1)||''
   update()
  }
  saved.onchange=()=>{note.value=names.get(saved.value)||'';fill(parse(saved.value))}
  host.onpaste=e=>{
   const item=parse(e.clipboardData.getData('text/plain').trim())
   if(item&&item.args.length>2){e.preventDefault();fill(item)}
  }
  note.oninput=host.oninput=user.oninput=port.oninput=update
  const finish=action=>settle(job,{value:JSON.stringify({action,editing:saved.value,label:target?.label,note:note.value.trim()})})
  remove.onclick=()=>{
   if(confirming)return finish('delete')
   confirming=true;remove.textContent=t('确认删除','Confirm delete')
  }
  save.onclick=()=>finish('save')
  connect.onclick=()=>finish('connect')
  close.onclick=cancel.onclick=box.onclose=()=>settle(job,false)
  box.oncancel=e=>{e.preventDefault();settle(job,false)}
  box.onkeydown=e=>{
   e.stopPropagation()
   if(e.isComposing)return
   if(e.key==='Escape'){e.preventDefault();settle(job,false)}
   if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();connect.click()}
  }
  update();box.showModal();(saved.options.length>1?saved:host).focus()
 }
 function showCodevDialog(job,box,title,closeButton){
  const data=job.data
  const body=make(box,'div','cv-dialog-body')
  if(data.summary)make(body,'p','cv-dialog-summary',data.summary)
  if(data.detail)make(body,'div','cv-value',data.detail)
  for(const row of data.rows||[]){
   const item=make(body,'section','cv-dialog-row')
   make(item,'strong','',row.title)
   make(item,'div','cv-value',row.model)
   make(item,'div','cv-origin',row.tools)
  }
  let input
  if(data.input){
   input=make(body,'input','')
   input.type=data.input.password?'password':'text'
   input.value=data.input.value||''
   input.maxLength=data.input.maxLength||4096
   input.setAttribute('aria-label',data.title)
  }
  const footer=make(box,'div','cv-api-actions')
  const yes=make(footer,'button','cv-api-save',data.action||t('确定','OK'))
  const no=data.info?yes:make(footer,'button','cv-deny',t('取消','Cancel'))
  if(!data.info)footer.append(yes)
  const cancel=()=>settle(job,false)
  closeButton.onclick=cancel
  no.onclick=cancel
  yes.onclick=()=>{if(!input||!data.input.required||input.value.trim())settle(job,{value:input?input.value:'confirm'})}
  if(input){
   const validate=()=>{yes.disabled=data.input.required&&!input.value.trim()}
   input.oninput=validate
   validate()
  }
  box.oncancel=e=>{e.preventDefault();cancel()}
  box.onclose=cancel
  box.onkeydown=e=>{
   e.stopPropagation()
   if(e.key==='Escape'){e.preventDefault();cancel()}
   if(e.key==='Enter'&&e.target===input&&!e.isComposing){e.preventDefault();yes.click()}
  }
  box.showModal();(input||no).focus({preventScroll:true})
 }

 function nextApproval(){
  if(shown||closing||!approvals.length)return
  const job=shown=approvals.shift(),data=job.data
  try{
   const box=job.box=make(bar.rootContainer.closest('.monaco-workbench')||doc.body,'dialog','codev-provider cv-approval')
   const title=make(box,'div','cv-api-head')
   if(!data.generic||!data.info&&!data.input&&!data.ssh)make(title,'span','cv-warn','!')
   const heading=make(title,'strong','',data.generic?data.title:data.read?t('允许读取并发送？','Allow reading and sharing?'):data.file?t('批准文件修改？','Allow file changes?'):t('允许运行此命令？','Allow this command?'))
   box.setAttribute('aria-label',heading.textContent)
   const closeButton=make(title,'button','cv-api-close','×')
   closeButton.setAttribute('aria-label',t('拒绝并关闭','Decline and close'))
   if(data.generic&&Array.isArray(data.ssh))return sshDialog(job,box,closeButton)
   if(data.generic)return showCodevDialog(job,box,title,closeButton)
   make(box,'div','cv-origin',(data.service||'Codex')+'  ·  '+data.name)
   const section=(label,value,tag='div')=>{
    if(!value)return
    make(box,'div','cv-field',label)
    const body=make(box,tag,'cv-value',value)
    body.dir='auto'
    if(tag==='pre')body.tabIndex=0
   }
   section(t('工作目录','Working directory'),data.cwd)
   section(t('请求原因','Reason'),data.reason)
   section(data.read?t('读取范围','Read access'):t('请求写入范围','Write access'),data.root)
   section(data.file&&data.service?t('修改前 / 修改后','Before / After'):data.read?t('操作','Operation'):t('完整命令','Command'),data.command,'pre')
   if(!data.command&&data.file&&!data.root)make(box,'div','cv-origin',t('此请求未提供文件清单。','No file list supplied.'))
   let options,more
   if(data.batch){
    options=make(box,'div','cv-grant-options')
    options.hidden=true
    const policy=make(options,'div','cv-grant-note')
    make(policy,'strong','',t('批量授权范围','Batch permissions')+' · '+data.endpoint)
    make(policy,'div','',t('全部允许包括读取、修改文件和运行命令，结果发送至上方接口。命令使用你的系统权限，可能访问项目外的文件。永久授权限当前项目、接口和模型，可从顶部接口管理撤销。','Full access includes reads, edits and commands. Results go to this provider. Commands can access files outside the project with your system privileges. Permanent access applies to this project, endpoint and model. Reset in API settings.'))
   }
   const footer=make(box,'div','cv-api-actions')
   const no=make(footer,'button','cv-deny',t('拒绝','Decline'))
   if(data.batch){
    more=make(footer,'button','cv-grant-more',t('更多授权','More permissions'))
    more.setAttribute('aria-expanded','false')
    const choices=make(options,'div','cv-api-actions cv-grant-choices')
    if(data.read)make(choices,'button','cv-reads',t('永久允许读取','Always allow reads')).onclick=()=>settle(job,'reads')
    make(choices,'button','cv-task',t('本次任务全部允许','Allow all this task')).onclick=()=>settle(job,'task')
    const always=make(choices,'button','cv-always',t('永久全部允许','Always allow all'))
    always.onclick=()=>{
     if(always.dataset.confirm==='yes')return settle(job,'always')
     always.dataset.confirm='yes'
     always.textContent=t('确认永久全部允许','Confirm full access')
     always.classList.add('confirm')
    }
    more.onclick=()=>{
     options.hidden=!options.hidden
     more.setAttribute('aria-expanded',String(!options.hidden))
     if(options.hidden){
      delete always.dataset.confirm
      always.classList.remove('confirm')
      always.textContent=t('永久全部允许','Always allow all')
     }else{
      choices.querySelector('button').focus()
     }
    }
   }
   const yes=make(footer,'button','cv-api-save',t('仅允许这一次','Allow once'))
   no.onclick=closeButton.onclick=()=>settle(job,false)
   yes.onclick=()=>settle(job,true)
   box.oncancel=e=>{e.preventDefault();settle(job,false)}
   box.onclose=()=>settle(job,false)
   box.onkeydown=e=>{
    e.stopPropagation()
    if(e.key!=='Escape')return
    e.preventDefault()
    if(options&&!options.hidden){more.click();more.focus()}
    else settle(job,false)
   }
   box.showModal();no.focus({preventScroll:true})
  }catch{settle(job,false)}
 }
 function settle(job,allow){
  if(job!==shown)return
  shown=null
  if(job.box){job.box.onclose=null;job.box.close();job.box.remove()}
  job.resolve(job.data.generic?allow||undefined:job.data.batch&&['task','reads','always'].includes(allow)?allow:allow===true)
  queueMicrotask(nextApproval)
 }
 bar._register(CODEV_REGISTRY.registerCommand('codev.reviewOperation',(_,data)=>new Promise(resolve=>{
  if(closing||!data?.id)return resolve(false)
  if(data.inlineWorkflow)return resolve(run('codev.workflowReview',data.id))
  approvals.push({data,resolve});nextApproval()
 })))
 bar._register(CODEV_REGISTRY.registerCommand('codev.showDialog',(_,data)=>new Promise(resolve=>{
  if(closing||!data?.id||typeof data.title!=='string')return resolve()
  approvals.push({data:{...data,generic:true},resolve});nextApproval()
 })))
 bar._register(CODEV_REGISTRY.registerCommand('codev.cancelReview',(_,id)=>{
  const i=approvals.findIndex(j=>j.data.id===id)
  if(i>=0)approvals.splice(i,1)[0].resolve(false)
  if(shown&&shown.data.id===id)settle(shown,false)
 }))
 bar._register({dispose(){
  closing=true
  for(const job of approvals.splice(0))job.resolve(false)
  if(shown)settle(shown,false)
 }})

 const card=make(doc.body,'section','codev-version-card')
 card.hidden=true;card.setAttribute('role','region');card.setAttribute('aria-label',t('Codev 版本','Codev versions'))
 const header=make(card,'div','cv-head')
 make(header,'strong','','Codev')
 const badge=make(header,'span','cv-badge','GitHub')
 const dismiss=make(header,'button','cv-close','×')
 dismiss.setAttribute('aria-label',t('收起','Dismiss'))
 function line(title){
  const row=make(card,'div','cv-row')
  make(row,'span','',title)
  return make(row,'b','','—')
 }
 const local=line(t('当前版本','Installed')),latest=line(t('最新版本','Latest release'))
 const box=make(card,'div','cv-status')
 const label=make(box,'span','',t('正在检查…','Checking…'))
 const number=make(box,'b','')
 const check=make(card,'button','cv-check',update)
 const meter=make(card,'progress','cv-meter')
 meter.max=100;meter.hidden=true;meter.setAttribute('aria-label',t('更新进度','Update progress'))
 let timer,hide,visible=false,busy=false,manual=false,ignored=false,loading=false,disposed=false
 function show(){
  const rect=logo.getBoundingClientRect()
  card.style.left=Math.max(6,Math.min(rect.left+5,doc.documentElement.clientWidth-270))+'px'
  card.style.top=(rect.bottom+5)+'px'
  card.hidden=false
 }
 function enter(){clearTimeout(hide);visible=true;ignored=false;show();sync()}
 function leave(){
  clearTimeout(hide)
  hide=setTimeout(()=>{visible=false;if(!busy&&!manual)card.hidden=true},180)
 }
 function close(){visible=false;ignored=true;card.hidden=true}
 function paint(info){
  const pct=info.percent
  busy=Number.isFinite(pct)
  const checking=info.phase==='checking'||!info.latest&&!info.failed
  const valid=/^\d+\.\d+\.\d+$/.test(info.latest)
  local.textContent='v'+info.current
  latest.textContent=valid?'v'+info.latest:checking?t('检查中…','Checking…'):t('暂不可用','Unavailable')
  logo.setAttribute('aria-label',t('打开 Codev 首页','Open Codev Home')+' · '+info.title)
  logo.classList.toggle('available',!!info.newer)
  const state=busy?info.phase==='restart'?t('即将重启并恢复窗口','Restarting and restoring windows'):info.phase==='extract'?t('正在校验并解压','Verifying and extracting'):t('正在下载更新','Downloading update')
   :checking?t('正在检查更新…','Checking for updates…'):info.failed?t('更新未完成','Check failed'):info.newer?t('发现新版','Update available'):!valid?t('检查失败','Check failed'):info.latest===info.current?t('已是最新版本','Up to date'):t('本机版本高于发布版','Ahead of the latest release')
  label.textContent=busy&&info.detail?info.detail:info.restartRequired&&!busy&&!checking&&!info.newer&&!info.failed
   ?t('当前窗口 v','Window v')+info.running+t('，完全退出后重启生效',' · Quit and restart to apply'):state
  check.disabled=busy||checking
  check.textContent=info.newer?t('立即更新','Update now'):update
  badge.textContent=busy?t('更新中','Updating'):'GitHub'
  meter.hidden=!(busy||checking);number.textContent=busy?pct+'%':''
  card.classList.toggle('cv-loading',checking&&!busy)
  if(busy){meter.value=pct;if(!ignored)show()}else meter.removeAttribute('value')
  if(!busy&&!manual&&!visible){card.hidden=true;ignored=false}
 }
 async function sync(){
  if(loading||disposed||!logo.isConnected)return
  clearTimeout(timer);loading=true
  try{paint(await run('codev.version'))}catch{label.textContent=t('正在连接更新服务…','Connecting to updater…')}
  finally{loading=false;if(!disposed)timer=setTimeout(sync,busy||manual||visible?300:1800)}
 }
 logo.removeAttribute('title');logo.tabIndex=0;logo.setAttribute('role','button');logo.setAttribute('aria-label',t('打开 Codev 首页','Open Codev Home'))
 logo.addEventListener('mouseenter',enter);logo.addEventListener('mouseleave',leave)
 logo.addEventListener('focus',()=>{if(logo.matches(':focus-visible'))enter()})
 logo.addEventListener('blur',leave)
 card.addEventListener('mouseenter',enter);card.addEventListener('mouseleave',leave)
 dismiss.onclick=close
 logo.addEventListener('click',e=>{
  e.stopImmediatePropagation();e.preventDefault();close()
  if(e.detail<2)void run('codev.start')
 },true)
 check.addEventListener('click',async e=>{
  e.stopPropagation();e.preventDefault();enter()
  if(manual||busy)return
  manual=true
  try{await run('codev.update')}catch{label.textContent=t('无法检查更新','Check failed')}
  finally{manual=false;sync();if(!logo.matches(':hover')&&!card.matches(':hover'))leave()}
 },true)
 logo.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();logo.click()}})
 const escape=e=>{if(e.key==='Escape'&&!card.hidden)close()}
 doc.addEventListener('keydown',escape)
 bar._register({dispose(){disposed=true;clearTimeout(timer);clearTimeout(hide);card.remove();doc.removeEventListener('keydown',escape)}})
 timer=setTimeout(sync,1300)
}
transform(js,s=>{
 if(s.includes('codev-title-update')){
  const begin=s.indexOf('function addCodevBar(bar,commands){')
  const end=s.indexOf('})(this,this.instantiationService.invokeFunction',begin)
  if(begin<0||end<0)throw Error('Unexpected Codev title bar')
  return s.slice(0,begin)+barSource(s)+s.slice(end+1)
 }
 const command=s.match(/\b(\w+)=\w+\("commandService"\)/)?.[1]
 const anchor='this.dragRegion=IC(this.rootContainer,E("div.titlebar-drag-region"))'
 if(!command||!s.includes(anchor))throw Error('Unexpected title bar layout')
 return s.replace(anchor,()=>anchor+',queueMicrotask(()=>{if(this.rightContent&&!this.isAuxiliary)('+barSource(s)+')(this,this.instantiationService.invokeFunction(a=>a.get('+command+')))})')
})
const cardCss=`/* Codev empty editor mark */
.monaco-workbench .part.editor>.content .editor-group-container>.editor-group-watermark-wrapper .editor-group-watermark .letterpress{
  width:min(100%,104px);max-width:104px;
  filter:saturate(.62);opacity:.83;
}
@media(max-height:620px){
  .monaco-workbench .part.editor>.content .editor-group-container>.editor-group-watermark-wrapper .editor-group-watermark .letterpress{
    width:min(100%,80px);max-width:80px;
  }
}
.codev-chat-launch{color:var(--vscode-titleBar-activeForeground,#c1cbe0)}
.cv-dialog-body{max-height:55vh;overflow:auto;overflow-wrap:anywhere;padding:1px 3px}
.cv-dialog-summary{line-height:1.6;margin:0 0 12px}
.cv-dialog-row{padding:10px 12px;margin-top:8px;border:1px solid #8589cf35;border-radius:8px;background:#8589cf0c}
.cv-dialog-row .cv-origin{margin:3px 0 0}
.codev-team-launch{position:relative;z-index:5;align-self:center;display:grid;place-items:center;flex:0 0 28px;height:28px;margin:0 4px 0 0;padding:0;border:0;border-radius:7px;background:transparent;color:#b9b6ff;cursor:pointer;-webkit-app-region:no-drag}
.codev-team-launch:hover,.codev-team-launch:focus-visible{background:#818afa22}
.codev-team-launch:hover svg,.codev-team-launch:focus-visible svg{filter:drop-shadow(0 0 3px #9baeff66)}
.cv-grant-options[hidden]{display:none!important}
.cv-approval .cv-api-actions.cv-grant-choices{margin-top:10px}
.cv-grant-more::after{content:' ▾'}
.cv-grant-more[aria-expanded="true"]::after{content:' ▴'}
.cv-approval .cv-grant-note{margin:15px 0 0;padding:11px 13px;border-radius:9px;background:#8589cf14;font-size:12px;line-height:1.6}
.cv-approval .cv-grant-note strong{display:block;margin-bottom:4px;color:var(--vscode-textLink-foreground)}
.cv-approval .cv-api-actions button{padding:0 11px}
.cv-approval button.cv-always{color:var(--vscode-editorWarning-foreground,#f2be72)}
.cv-approval button.cv-always.confirm{outline:1px solid currentColor}
.codev-provider button.cv-revoke{display:block;margin:12px auto 0;font-size:12px}
dialog.codev-provider.cv-approval{width:min(690px,94vw);overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}
.cv-approval .cv-warn{display:grid;place-items:center;border:1px solid #e5ad55;border-radius:50%;width:21px;height:21px;color:#edbd77;font-weight:700}
.cv-approval .cv-origin{color:var(--vscode-descriptionForeground);margin:10px 0}
.cv-approval .cv-field{font-size:12px;color:var(--vscode-descriptionForeground);margin:14px 0 4px}
.cv-approval .cv-value{white-space:pre-wrap;unicode-bidi:plaintext;user-select:text;-webkit-user-select:text}
.cv-approval pre.cv-value{background:var(--vscode-editor-background);color:var(--vscode-editor-foreground);font:13px/1.6 var(--vscode-editor-font-family,monospace);border:1px solid #84889f40;padding:13px;margin:0;max-height:38vh;overflow:auto;border-radius:9px;overflow-wrap:anywhere;scrollbar-width:thin}
.cv-approval .cv-api-actions{margin-top:20px;flex-wrap:wrap}
dialog.codev-provider{width:min(550px,94vw)}
.codev-provider .cv-models{margin:14px 0;border-block:1px solid #868fad36;padding:10px 0}
.codev-provider .cv-model-tools,.codev-provider label.cv-model-row{display:flex;align-items:center;gap:8px;margin:0}
.codev-provider .cv-model-tools strong{margin-right:auto}
.codev-provider .cv-model-tools button,.codev-provider button.cv-key-view{padding:0 6px;color:var(--vscode-textLink-foreground);background:none;height:26px}
.codev-provider .cv-model-list{max-height:184px;overflow:auto;margin-top:6px;scrollbar-width:thin}
.codev-provider label.cv-model-row{cursor:pointer;justify-content:space-between;padding:7px;border-radius:6px}
.codev-provider label.cv-model-row:hover{background:var(--vscode-list-hoverBackground)}
.codev-provider .cv-model-row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.codev-provider .cv-model-row input{appearance:none;flex:none;width:32px;height:18px;border:none;border-radius:12px;padding:2px;background:#636b7a;cursor:pointer}
.codev-provider .cv-model-row input:checked{background:#838bdf}
.codev-provider .cv-model-row input:before{content:'';display:block;width:14px;height:14px;border-radius:50%;background:white;transition:transform .15s}
.codev-provider .cv-model-row input:checked:before{transform:translateX(14px)}
.codev-provider label:has(.cv-add){grid-template-columns:minmax(0,1fr) auto}
.codev-provider label:has(.cv-add) span{grid-column:1/-1}
.codev-provider .cv-api-save:disabled{opacity:.5}
.codev-provider [hidden]{display:none!important}
.codev-provider .cv-api-actions{flex-wrap:wrap}
.codev-provider .cv-detect{margin-right:auto}
.codev-provider select option{color:var(--vscode-dropdown-foreground);background:var(--vscode-dropdown-background)}
dialog.codev-provider{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(550px,94vw);max-height:92vh;padding:24px;border-radius:15px;border:1px solid var(--vscode-widget-border,#404759);box-shadow:0 18px 70px #0007;background:var(--vscode-editorWidget-background,#191d28);color:var(--vscode-foreground,#e7ebf4);font:13px/1.55 var(--vscode-font-family,system-ui);overflow:auto;-webkit-app-region:no-drag}
.codev-provider::backdrop{background:#05081299;backdrop-filter:blur(3px)}
.codev-provider .cv-api-head,.codev-provider .cv-api-actions{display:flex;align-items:center;gap:10px}
.codev-provider .cv-api-head{font-size:17px;margin-bottom:18px}
.codev-provider fieldset{margin:0;padding:0;border:none;min-width:0}
.codev-provider label{display:grid;gap:5px;margin-bottom:14px}
.codev-provider input,.codev-provider select{box-sizing:border-box;width:100%;min-width:0;height:36px;padding:0 10px;font:inherit;background:var(--vscode-input-background);color:var(--vscode-input-foreground);border:1px solid var(--vscode-input-border,#41495a);border-radius:7px;user-select:text;-webkit-user-select:text}
.codev-provider .cv-api-info{opacity:.85;overflow-wrap:anywhere;font-size:12px;margin:6px 0 20px}
.codev-provider .cv-api-info.error{color:var(--vscode-errorForeground)}
.codev-provider .cv-api-actions{justify-content:flex-end}
.codev-provider button{border:0;border-radius:7px;height:34px;padding:0 15px;background:var(--vscode-button-secondaryBackground);color:var(--vscode-button-secondaryForeground);cursor:pointer}
.codev-provider button.cv-api-save{background:var(--vscode-button-background);color:var(--vscode-button-foreground)}
.codev-provider button.cv-api-close{margin-left:auto;background:none;color:inherit;padding:0;width:28px;font-size:21px}
.codev-provider button:hover{filter:brightness(1.2)}
.codev-provider fieldset:disabled{opacity:.65}
.codev-version-card{position:fixed;z-index:10000;box-sizing:border-box;width:min(262px,calc(100vw - 12px));padding:14px 16px;border-radius:13px;border:1px solid #393d4b;background:#1e2028;color:#eaecf5;box-shadow:0 10px 34px #03061166;font:13px/1.5 "Segoe UI","Microsoft YaHei UI",sans-serif;-webkit-app-region:no-drag;user-select:none;text-align:left}
.codev-version-card [hidden],.codev-version-card[hidden]{display:none!important}
.codev-version-card .cv-head,.codev-version-card .cv-row,.codev-version-card .cv-status{display:flex;align-items:center;justify-content:space-between;gap:9px}
.codev-version-card .cv-head{margin-bottom:13px;font-size:16px;letter-spacing:-.3px}
.codev-version-card .cv-badge{margin-right:auto;background:#303346;color:#bfc5fa;font:11px/19px "Segoe UI",sans-serif;letter-spacing:0;padding:1px 8px;border-radius:9px}
.codev-version-card .cv-close{background:transparent;border:none;color:#acb1bf;font:18px/22px sans-serif;width:22px;padding:0;border-radius:6px;cursor:pointer}
.codev-version-card .cv-check{display:block;width:100%;margin-top:10px;border:0;border-radius:6px;background:#36394d;color:#e4e6ff;padding:6px;cursor:pointer}
.codev-version-card .cv-check:hover{background:#454961}
.codev-version-card .cv-check:disabled{opacity:.5;cursor:default}
.codev-version-card .cv-close:hover{background:#343846;color:white}
.codev-version-card .cv-row{margin-top:7px;color:#b2b6c5}
.codev-version-card b{font:600 13px/20px Consolas,monospace;color:#eef0fc}
.codev-version-card .cv-status{margin-top:13px;padding-top:11px;border-top:1px solid #363a46;color:#b7bff7;font-size:12px}
.codev-version-card.cv-loading .cv-status span:first-child{display:inline-flex;align-items:center;gap:8px;animation:cv-pulse 1.1s ease-in-out infinite}
.codev-version-card.cv-loading .cv-status span:first-child::before{content:"";width:13px;height:13px;border:2px solid #3c4357;border-top-color:#a6adfa;border-radius:50%;animation:cv-spin .75s linear infinite}
.codev-version-card .cv-meter{display:block;appearance:none;width:100%;height:6px;margin-top:10px;border:none;border-radius:5px;overflow:hidden}
.codev-version-card progress::-webkit-progress-bar{background:#353948}
.codev-version-card progress::-webkit-progress-value{background:#a6adfa;border-radius:5px;transition:width .25s linear}
.codev-version-card progress:indeterminate{appearance:auto;accent-color:#a6adfa}
.codev-version-card.cv-loading progress:indeterminate{appearance:none;background:#353948;background-image:linear-gradient(90deg,#353948 0%,#a6adfa 45%,#353948 90%);background-size:220% 100%;animation:cv-shimmer 1.2s linear infinite}
.codev-version-card.cv-loading progress:indeterminate::-webkit-progress-bar{background:transparent}
@keyframes cv-spin{to{transform:rotate(360deg)}}
@keyframes cv-pulse{50%{opacity:.62}}
@keyframes cv-shimmer{from{background-position:200% 0}to{background-position:-20% 0}}
`
const commitCss=`
.monaco-workbench .scm-editor-toolbar .action-label.codicon-stop-circle{position:relative;color:var(--vscode-progressBar-background,#a9a6ff)!important}
.monaco-workbench .scm-editor-toolbar .action-label.codicon-stop-circle::before{content:""!important;position:absolute;inset:0;margin:auto;width:6px;height:6px;border-radius:1.5px;background:currentColor}
.monaco-workbench .scm-editor-toolbar .action-label.codicon-stop-circle::after{content:"";position:absolute;inset:0;margin:auto;width:16px;height:16px;box-sizing:border-box;border:1.5px solid color-mix(in srgb,currentColor 24%,transparent);border-top-color:currentColor;border-right-color:currentColor;border-radius:50%;pointer-events:none;animation:cv-commit-spin 1s linear infinite}
.monaco-workbench .scm-editor-toolbar .action-label.codicon-stop-circle:hover{color:var(--vscode-foreground)!important}
@keyframes cv-commit-spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.monaco-workbench .scm-editor-toolbar .action-label.codicon-stop-circle::after{animation:none}}
.monaco-workbench.monaco-reduce-motion .scm-editor-toolbar .action-label.codicon-stop-circle::after{animation:none}
`
const toastCss=`
dialog.codev-provider.cv-approval.cv-ssh{width:min(510px,94vw)}
.cv-ssh .cv-ssh-pair{display:grid;grid-template-columns:minmax(0,2fr) minmax(90px,1fr);gap:12px}
.cv-ssh .cv-api-actions{flex-wrap:wrap}
.cv-ssh .cv-api-actions button:disabled{opacity:.45;cursor:default}
.cv-ssh .cv-api-actions .cv-ssh-delete{margin-right:auto;background:transparent;color:var(--vscode-errorForeground)}
.cv-ssh .cv-dialog-body label{min-width:0}
@media(prefers-reduced-motion:no-preference){.cv-ssh[open]{animation:cvSshIn .16s ease-out}@keyframes cvSshIn{from{opacity:0;transform:translateY(5px) scale(.99)}}}
/* Codev workbench notifications */
.monaco-workbench>.notifications-toasts{
 left:50%!important;right:auto!important;top:min(48px,10vh)!important;bottom:auto!important;
 transform:translateX(-50%);align-items:center;pointer-events:none
}
.monaco-workbench>.notifications-toasts .notification-toast-container>.notification-toast{
 pointer-events:auto;transform-origin:top center;border-radius:10px;
 transition:transform 260ms cubic-bezier(.2,.78,.22,1),opacity 180ms ease-out,box-shadow 150ms ease
}
.monaco-workbench>.notifications-toasts .notification-toast-container>.notification-toast:not(.notification-fade-in):not(.notification-fade-in-done){
 transform:translateY(-12px) scale(.985);pointer-events:none
}
.monaco-workbench>.notifications-toasts .notification-toast-container>.notification-toast.notification-fade-in-done{
 transition:box-shadow 150ms ease
}
.monaco-workbench>.notifications-toasts .notification-toast:is(:hover,:focus-within){
 box-shadow:0 5px 18px #0003,0 0 0 1px var(--vscode-focusBorder)
}
.monaco-workbench>.notifications-toasts .notification-toast-container .notification-toast :is(.notifications-list-container,.monaco-scrollable-element,.monaco-list-row){border-radius:10px}
.monaco-workbench.monaco-reduce-motion>.notifications-toasts .notification-toast{transition:none!important}
@media(prefers-reduced-motion:reduce){.monaco-workbench>.notifications-toasts .notification-toast{transition:none!important}}
`
transform(css,s=>s+(s.includes(cardCss)?'':cardCss)+(s.includes(fpCss)?'':fpCss)+(s.includes(commitCss)?'':commitCss)+toastCss+(s.includes('codev-title-update')?'':`
.monaco-workbench .part.titlebar .codev-title-update{background:transparent url("../../media/code-icon.svg") center/28px 28px no-repeat!important;border:0!important;position:relative;z-index:5;cursor:pointer!important;width:40px!important;height:100%;padding:0;flex:none;order:-1;-webkit-app-region:no-drag!important}
.monaco-workbench .part.titlebar .codev-title-update.codev-left{background-size:24px 24px!important}
.monaco-workbench .part.titlebar .codev-title-update:hover{background-color:#878bd023!important}
.codev-title-update.available:after{content:"";width:7px;height:7px;position:absolute;right:3px;top:4px;border-radius:100%;background:#b9bbff;box-shadow:0 0 0 2px #17181c}
`))
product.extensionEnabledApiProposals??={}
const codevProposals=product.extensionEnabledApiProposals['codev.codex-chat']||[]
product.extensionEnabledApiProposals['codev.codex-chat']=[...new Set([...codevProposals,'contribSourceControlInputBoxMenu','workspaceTrust'])]
fs.writeFileSync(prod,JSON.stringify(product,null,2))
const img=fs.readFileSync(path.resolve(__dirname,'../codex-chat/brand.png')).toString('base64')
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128"><image width="128" height="128" href="data:image/png;base64,'+img+'"/></svg>'
for(const sub of ['media','vs/workbench/browser/media','vs/workbench/browser/parts/editor/media']){
 const dir=path.join(out,sub)
 if(fs.existsSync(dir))for(const f of fs.readdirSync(dir))if(/^(vscode-icon|code-icon|letterpress-.*)\.svg$/.test(f))fs.writeFileSync(path.join(dir,f),svg)
}

 // Electron can omit empty inherited environment values on Windows.
 // Drop only an incomplete command-line Git config block.
 const gitExtension=path.join(root,'extensions','git','dist','main.js')
 if(fs.existsSync(gitExtension)){
  const content=fs.readFileSync(gitExtension,'utf8')
  const anchor='let n=ja.spawn(this.path,e,t)'
  const repair='/* codev-git-config */if(t.env.GIT_CONFIG_COUNT){const count=Number(t.env.GIT_CONFIG_COUNT);if(!Number.isInteger(count)||count<0||count>1024||Array.from({length:count},(_,i)=>i).some(i=>t.env["GIT_CONFIG_KEY_"+i]==null||t.env["GIT_CONFIG_VALUE_"+i]==null)){for(const k of Object.keys(t.env))if(/^GIT_CONFIG_(COUNT|KEY_[0-9]+|VALUE_[0-9]+)$/i.test(k))delete t.env[k]}}'
  if(!content.includes('/* codev-git-config */')){
   if(!content.includes(anchor))throw Error('Unexpected bundled Git spawn implementation')
   fs.writeFileSync(gitExtension,content.replace(anchor,repair+anchor))
  }
 }
