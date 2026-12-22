const api=acquireVsCodeApi(),$=id=>document.getElementById(id),log=$('log'),draft=$('draft'),zh=document.documentElement.lang==='zh'
const t=(a,b)=>zh?a:b,post=(kind,data={})=>api.postMessage({kind,key:tabKey,...data})
function glyph(key){
 const mark=element('i','actionGlyph')
 icon(mark,key)
 return mark
}
const icons={
docFile:'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9ZM14 3v6h6M8 13h8M8 17h5',
diffFile:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM12 4v16M6 12h3m6 0h3m-1.5-1.5v3',
tableFile:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 9h18M3 14.5h18M10 9v11',
saveFile:'M6 3h10l5 5v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM8 3v6h8V3M8 21v-7h8v7',
runOnce:'M8 5.8Q8 4 9.6 5l9.6 6q1.6 1 0 2l-9.6 6Q8 20 8 18.2Z',
skipOnce:'M5 6.5q0-1.5 1.4-.6l8.2 5.3q1.2.8 0 1.6l-8.2 5.3q-1.4.9-1.4-.6ZM19 5.5v13',
chooseItem:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8.5 12l2.4 2.4 4.9-5',
flow:'M12 3 2 8l10 5 10-5-10-5ZM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5',
plug:'M8 3v6m8-6v6M4 9h16M6 9v3a6 6 0 0 0 12 0V9m-6 9v4',
pin:'M14 3l7 7-3 1-4 4-1 4-8-8 4-1 4-4zM9 15l-6 6',
mark:'M9 5 2 12l7 7M15 5l7 7-7 7M14 3l-4 18',external:'M10 3h9a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 9H3v9a2 2 0 0 0 2 2h10v-2',tick:'m5 12 5 5L20 7',
gear:'M9.3 4.9 10.2 2h3.6l.9 2.9 2.1 1.2 2.9-.6 1.8 3.1-2 2.3v2.2l2 2.3-1.8 3.1-2.9-.6-2.1 1.2-.9 2.9h-3.6l-.9-2.9-2.1-1.2-2.9.6-1.8-3.1 2-2.3v-2.2l-2-2.3 1.8-3.1 2.9.6zM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
bubble:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',x:'M6 6l12 12M6 18 18 6',plus:'M12 3v18M3 12h18',history:'M3.3 9a9 9 0 1 1 .2 7M3 4v5h5M12 7v5l4 2',dots:'M4 12h1m6 0h1m6 0h1',panel:'M3 4h18v16H3ZM15 4v16',chev:'m6 9 6 6 6-6',agent:'M12 12c-3-5-5-7-8-5s-3 8 0 10 6 0 8-5 5-7 8-5 3 8 0 10-6 0-8-5Z',clip:'M8 13 16 5a4 4 0 0 1 6 6L11 22a6 6 0 0 1-8-8L15 2M7 14a2.5 2.5 0 0 0 4 3l7-7',send:'M20.6 3.4Q21.4 4.2 21 5.6L16.1 20q-.6 1.7-1.9.5L10 14l-6.5-4.2Q2.3 8.5 4 7.9l14.4-4.9q1.4-.4 2.2.4ZM10 14l6-6',stop:'M8 5h8q3 0 3 3v8q0 3-3 3H8q-3 0-3-3V8q0-3 3-3Z',down:'M12 4v16m-7-7 7 7 7-7',sync:'M4 10a8 8 0 0 1 14-4l2 3m0-5v5h-5M20 14a8 8 0 0 1-14 4l-2-3m0 5v-5h5',folder:'M3 5h7l2 3h9v11H3z',at:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0m0-4v6c0 4 5 2 5-2a9 9 0 1 0-4 7',copy:'M8 8h12v13H8zM4 16H3V3h12v1',back:'M10 6 4 12l6 6M5 12h10a5 5 0 0 1 0 10',fork:'M12 21v-8l7-7m-7 7L5 6m0 5V5h6m2 0h6v6'}
const labels={apiLimits:t('第三方 API 执行限制','API execution limits'),chooseWorkflow:t("协作工作流","Team workflow"),teamApi:t('配置第三方 API','Configure third-party API'),team:t('多智能体协作','Agent team'),desktop:t('在 Codex 桌面端打开','Open in Codex desktop'),settings:t('对话设置','Chat settings'),new:t('新建对话','New chat')+' (Ctrl+Shift+L)',history:t('对话历史','History'),more:t('更多操作','More'),close:t('关闭侧栏','Close sidebar'),folder:t('打开对话目录','Open chat folder'),sync:t('跟随 Codex 桌面窗口','Follow Codex desktop'),review:t('查看源代码管理','Source control'),attach:t('添加文件或图片','Attach files or images'),context:t('添加编辑器选区','Add editor selection'),send:t('发送','Send'),stop:t('停止','Stop'),copy:t('复制','Copy'),back:t('引用到输入框','Reuse message'),down:t('跳至最新消息','Scroll to bottom')}
function icon(el,key){el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg>'}
function title(el,key){el.title=labels[key];el.setAttribute('aria-label',labels[key])}
document.querySelectorAll('[data-i]').forEach(e=>icon(e,e.dataset.i))
document.querySelectorAll('[data-do]').forEach(e=>{title(e,e.dataset.do);if(e.closest('#menu'))e.querySelector('span').textContent=e.title})
$('review').textContent=t('审查','Review')
$('mode').title=t('Agent 可编辑项目，Plan 先规划，Ask 只读','Agent edits, Plan proposes, Ask explains')
$('model').title=t('选择模型','Choose model')
draft.placeholder=t('向 Codex 提问，Ctrl + V 粘贴图片','Ask Codex · Ctrl + V to paste an image')
let session,submitting=false,working=false,external=false,models=[],selection='',liveId,liveNode,notice,stick=true
let standalone=false,dragTab,queuedTabs
let tabKey,service='',workflow=''
const state=api.getState()||{},drafts=state.drafts||{},prefs=state.prefs||{},positions={}
const enableEdits=element('button','enableEdits',t('切换到 Agent 修改项目','Switch to Agent to edit'))
enableEdits.hidden=true
enableEdits.onclick=()=>{
 if(!service||workflow||working||submitting)return
 $('mode').value='agent';syncPicker();remember();draft.focus()
}
$('draft').before(enableEdits)
const intent=element('select','flowIntent')
intent.hidden=true
intent.title=t('任务模式 · 自主开发会自动采用模型推荐方案，文件授权仍单独控制','Task mode · Autonomous accepts recommended decisions. File permissions stay separate.')
intent.setAttribute('aria-label',t('任务模式','Task mode'))
for(const [value,label] of [['auto',t('自动判断','Auto')],['analysis',t('只分析','Analyze')],['plan',t('出方案','Plan')],['develop',t('开发实施','Implement')],['autoDev',t('自主开发','Autonomous')]]){
 const option=element('option','',label)
 option.value=value;intent.append(option)
}
intent.onchange=()=>remember()
$('review').before(intent)
const readsButton=element('button','')
readsButton.dataset.do='manageReads'
const readsIcon=element('i','')
icon(readsIcon,'folder')
readsButton.append(readsIcon,element('span','',t('工作流读写权限…','Workflow permissions…')))
$('menu').append(readsButton)
readsButton.hidden=true
const projectButtons=[
 ['projectMemory','docFile',t('项目记忆…','Project memory…')],
 ['projectVisual','runOnce',t('视觉验收…','Visual check…')],
 ['projectAudit','chooseItem',t('逐项验收需求…','Review requirements…')],
 ['projectUndo','back',t('撤销任务修改…','Undo task edits…')]
].map(([kind,key,label])=>{
 const b=element('button','')
 b.dataset.do=kind;b.append(glyph(key),element('span','',label))
 $('menu').append(b)
 return b
})
const palettes={violet:t('石墨紫','Graphite violet'),jade:t('松石绿','Jade'),apricot:t('暖砂橙','Apricot'),classic:t('经典深蓝','Classic blue')}
function setPalette(value){
 const key=Object.hasOwn(palettes,value)?value:'violet'
 for(const btn of $('menu').querySelectorAll('[data-palette]')){
  const selected=btn.dataset.palette===key
  btn.setAttribute('aria-pressed',String(selected))
  document.body.classList.toggle('palette-'+btn.dataset.palette,selected)
 }
 document.body.classList.toggle('tinted',key!=='classic')
}
$('menu').append(element('div','paletteTitle',t('对话配色','Chat colors')))
for(const [key,label] of Object.entries(palettes)){
 const btn=element('button','palette-'+key),strip=element('span','swatches')
 btn.dataset.palette=key
 strip.setAttribute('aria-hidden','true')
 for(let i=0;i<4;i++)strip.append(element('i',''))
 btn.append(strip,element('span','',label))
 btn.onclick=e=>{e.stopPropagation();setPalette(key);post('chatPalette',{value:key})}
 $('menu').append(btn)
}
setPalette('violet')
function tabState(key){
 return {key,draft:key===tabKey?draft.value:drafts[key]||'',pref:prefs[key],
  position:key===tabKey?(stick?null:log.scrollTop):positions[key],sent:submittedDrafts.get(key)}
}
function remember(){
 if(tabKey)prefs[tabKey]={pastes:prefs[tabKey]?.pastes,intent:intent.value,model:selection,mode:$('mode').value,effort:strength}
 api.setState({drafts,prefs})
 if(standalone&&tabKey)post('floatState',tabState(tabKey))
}
function element(type,cls,text){const e=document.createElement(type);e.className=cls;if(text)e.textContent=text;return e}
function action(key,fn){let b=element('button','');icon(b,key);title(b,key);b.onclick=fn;return b}
function copyButton(text){
 const b=action('copy',()=>{post('copy',{text});icon(b,'tick');b.classList.add('copied');setTimeout(()=>{icon(b,'copy');b.classList.remove('copied')},1250)})
 return b
}
DOMPurify.addHook('uponSanitizeAttribute',(node,attr)=>{
 if(attr.attrName==='class'&&!(node.nodeName==='CODE'&&/^language-[a-z0-9_+#.-]{1,32}$/i.test(attr.attrValue)))attr.keepAttr=false
})
function markdown(e,text,user=false){
 const options={breaks:user,gfm:true}
 if(user){
  const renderer=new marked.Renderer()
  renderer.html=token=>String(token.text??token).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  renderer.image=token=>String(token.text||'').replaceAll('<','&lt;')
  options.renderer=renderer
 }
 const html=marked.parse(text||'',options)
 e.innerHTML=DOMPurify.sanitize(html,{ALLOWED_TAGS:['p','br','a','strong','em','code','pre','table','tr','td','th','thead','tbody','blockquote','h1','h2','h3','h4','h5','h6','ul','ol','li','del','hr'],ALLOWED_ATTR:['href','class'],ALLOWED_URI_REGEXP:/^https?:\/\//i})
 for(const pre of e.querySelectorAll('pre')){
  const code=pre.querySelector('code')
  if(!code)continue
  const bar=element('div','codeTitle')
  bar.append(element('span','',code.className.replace('language-','')||t('代码','Code')),copyButton(code.textContent))
  pre.prepend(bar)
 }
}
const requests=new Map(),cached=new Map(),inflight=new Set(),expanded=new Set()
let attachments=[],visibleRows=[],previousKey='',pasteCounter=0,pasteTimer
const pendingPaste=()=>[...requests.values()].some(k=>k===tabKey)
function localError(msg){$('alert').textContent=msg;$('alert').hidden=false}
function requestImage(ref){
 if(!ref||inflight.has(ref)||cached.has(ref))return
 inflight.add(ref);post('getImage',{ref})
}
function applyImage(img,src){
 if(src){img.src=src;img.onload=()=>{if(img.closest('main'))scroll()}}
 else {img.alt=t('图片不可用','Image unavailable');img.closest('button').disabled=true}
}
function displayImage(r){
 const src=cached.get(r.id)||[...document.querySelectorAll('img[data-ref]')].find(img=>img.dataset.ref===r.id)?.src
 if(!src)return
 $('fullImage').src=src;$('caption').textContent=r.name;$('lightbox').showModal()
}
$('exitImage').onclick=()=>$('lightbox').close()
$('lightbox').onclick=e=>{if(e.target===$('lightbox'))$('lightbox').close()}
$('lightbox').onclose=()=>$('fullImage').removeAttribute('src')
const observer=new IntersectionObserver(list=>{
 for(const item of list)if(item.isIntersecting){
  const img=item.target;observer.unobserve(img)
  if(cached.has(img.dataset.ref))applyImage(img,cached.get(img.dataset.ref))
  else requestImage(img.dataset.ref)
 }
},{rootMargin:'350px'})
function thumbnail(r,small=false){
 const b=element('button','thumbnail'),img=element('img','')
 img.alt=r.name||'Image';b.title=img.alt
 b.append(img);b.onclick=()=>displayImage(r)
 if(!r.id){applyImage(img,null);return b}
 img.dataset.ref=r.id
 if(cached.has(r.id))applyImage(img,cached.get(r.id))
 else if(small)requestImage(r.id)
 else observer.observe(img)
 return b
}
function pictureCopy(image,text=''){
 const button=action('copy',async()=>{
  try{
   const img=[...document.querySelectorAll('img[data-ref]')].find(el=>el.dataset.ref===image.id&&el.naturalWidth)
   if(!img)throw Error('loading')
   const canvas=document.createElement('canvas')
   canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
   canvas.getContext('2d').drawImage(img,0,0)
   const png=new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG')),'image/png'))
   const data={'image/png':png}
   if(text)data['text/plain']=new Blob([text],{type:'text/plain'})
   await navigator.clipboard.write([new ClipboardItem(data)])
   icon(button,'tick');setTimeout(()=>icon(button,'copy'),1400)
  }catch{localError(t('复制图片失败，请等待加载完成或点击「再次使用」。','Could not copy. Wait for the image or use Attach again.'))}
 })
 button.title=text?t('复制文字和首张图片','Copy text and first image'):t('复制图片','Copy image')
 button.setAttribute('aria-label',button.title)
 return button
}
function pictureCard(image){
 const card=element('div','pictureCard'),tools=element('div','pictureTools')
 const reuse=action('back',()=>post('reusePictures',{refs:[image.id]}))
 reuse.title=t('再次使用','Attach again');reuse.setAttribute('aria-label',reuse.title)
 tools.append(pictureCopy(image),reuse)
 card.append(thumbnail(image),tools)
 return card
}

function files(items){
 attachments=items||[]
 $('files').replaceChildren()
 attachments.forEach((f,index)=>{
  const name=typeof f==='string'?f:f.name,box=element('div',f.preview?'attachment photo':'attachment')
  if(f.code){
   box.classList.add('codeChip')
   const label=f.code.linked?name:t('代码片段 · '+f.code.count+' 行','Snippet · '+f.code.count+' lines')
   const chip=element(f.code.linked?'button':'span','snippetName',label)
   chip.title=(f.code.linked?t('转到源码','Go to source')+' · ':'')+label+'\n'+f.code.raw.slice(0,440)
   if(f.code.linked)chip.onclick=()=>post('openSnippet',{id:f.code.id})
   const plain=element('button','asText','Aa')
   plain.title=t('在光标处转为纯文本','Insert as plain text at cursor')
   plain.setAttribute('aria-label',plain.title)
   plain.onclick=()=>{
    draft.setRangeText(f.code.raw,draft.selectionStart,draft.selectionEnd,'end')
    post('remove',{snippet:f.code.id});change();draft.focus({preventScroll:true})
   }
   box.append(chip,plain)
  }else if(f.preview)box.append(thumbnail(f.preview,true))
  else if(f.relative){
   const badge=element('i','refIcon')
   icon(badge,f.directory?'folder':'docFile')
   box.title=f.relative+(f.directory?t(' · 仅引用目录路径',' · Directory path only'):'')
   box.append(badge,element('span','',name))
  }else box.append(element('span','',name))
  const close=action('x',()=>post('remove',{index,snippet:f.code?.id}))
  close.title=t('移除','Remove')+' '+name;close.setAttribute('aria-label',close.title)
  box.append(close);$('files').append(box)
 })
 update()
}
async function pasteImages(files,key){
 if(!files.length||!key)return
 if(workflow)return localError(t('请在普通对话中添加图片，协作支持项目文本文件。','Use regular chat for images. Workflows accept text files.'))
 const token=++pasteCounter;requests.set(token,key);update()
 try{
  const images=await Promise.all(files.map(async f=>{
   if(f.size>20*1024*1024)throw Error(t('单张图片不能超过 20 MB。','Maximum 20 MB per image.'))
   if(!/^image\/(png|jpeg|webp|gif)$/i.test(f.type))throw Error('PNG / JPEG / WebP / GIF')
   const bitmap=await createImageBitmap(f);bitmap.close()
   return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(reader.error);reader.onload=()=>resolve(reader.result);reader.readAsDataURL(f)})
  }))
  post('pasteImages',{key,token,images})
 }catch(e){requests.delete(token);localError(e.message);update()}
}
function imageFiles(d){
 const list=Array.from(d?.items||[]).filter(i=>i.kind==='file'&&i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean)
 return list.length?list:Array.from(d?.files||[]).filter(f=>f.type.startsWith('image/'))
}
async function readClipboard(key){
 try{
  const list=await navigator.clipboard.read()
  const pics=[]
  for(const part of list){
   const mime=part.types.find(t=>t.startsWith('image/'))
   if(mime)pics.push(await part.getType(mime))
  }
  if(pics.length)await pasteImages(pics,key)
 }catch{if(key===tabKey)localError(t('未能读取剪贴板图片。请尝试拖入图片或使用回形针。','Clipboard unavailable. Drop the image or use Attach.'))}
}
// Keep the browser's native paste and undo path until a source match is confirmed.
// Keep pasted text local to each draft. Expand only at the message boundary.
const pasteTray=element('div','pasteTray')
draft.before(pasteTray)
const pasted=(key=tabKey)=>prefs[key]?.pastes||[]
const hasText=()=>!!draft.value.trim()||pasted().some(x=>x.trim())
function outgoing(key=tabKey,value=draft.value){
 return [value,...pasted(key)].filter(Boolean).join('\n\n')
}
function longPaste(text){
 return text.length>=1000||text.split(/\r\n?|\n/,30).length>=30
}
let renderedPastes
function renderPastes(){
 const list=prefs[tabKey]?.pastes
 if(renderedPastes===list)return
 renderedPastes=list
 pasteTray.replaceChildren()
 for(const [i,text] of (list||[]).entries()){
  const card=element('div','pasteCard'),row=element('div','pasteRow')
  const open=element('button','pasteOpen'),preview=element('span','pastePreview'),meta=element('small','')
  const field=element('textarea','pasteEditor')
  field.hidden=true;field.spellcheck=false
  field.setAttribute('aria-label',t('编辑粘贴内容','Edit pasted text'))
  open.setAttribute('aria-expanded','false')
  open.title=t('查看或编辑 · Esc 收起','View or edit · Esc to collapse')
  function describe(value){
   preview.textContent=value.trimStart().split(/\r?\n/,1)[0].slice(0,90)||t('空文本','Empty')
   const n=value.split(/\r\n?|\n/).length,c=[...value].length
   meta.textContent=t('粘贴文本 · '+n+' 行 · '+c+' 字','Pasted · '+n+' lines · '+c+' chars')
  }
  describe(text)
  open.append(preview,meta)
  function toggle(){
   field.hidden=!field.hidden
   open.setAttribute('aria-expanded',String(!field.hidden))
   if(field.hidden)draft.focus()
   else{field.value=list[i];field.focus();field.setSelectionRange(0,0)}
   change()
  }
  open.onclick=toggle
  field.onkeydown=e=>{if(!imeKey(e)&&e.key==='Escape'){e.preventDefault();e.stopPropagation();toggle()}}
  field.oninput=()=>{list[i]=field.value;describe(field.value);change()}
  const copy=action('copy',()=>{post('copy',{text:list[i]});icon(copy,'tick');setTimeout(()=>icon(copy,'copy'),1000)})
  const remove=element('button','pasteRemove','×')
  remove.title=t('移除文本','Remove text');remove.setAttribute('aria-label',remove.title)
  remove.onclick=()=>{prefs[tabKey].pastes=list.filter((_,j)=>i!==j);change();draft.focus()}
  row.append(open,copy,remove);card.append(row,field);pasteTray.append(card)
 }
 pasteTray.scrollTop=pasteTray.scrollHeight
}
function addPaste(text){
 ;(prefs[tabKey]??={}).pastes=[...pasted(),text]
 change()
}
const codePastes=new Map()
let plainUntil=0
function selectedText(){
 const active=document.activeElement
 if(active?.matches('textarea,input')){
  if(active.type==='password')return ''
  if(active.selectionStart!==active.selectionEnd)return active.value.slice(active.selectionStart,active.selectionEnd)
 }
 const sel=getSelection()
 return sel&&!sel.isCollapsed?sel.toString():''
}
document.addEventListener('keydown',e=>{
 if(imeKey(e)||!(e.ctrlKey||e.metaKey)||e.altKey)return
 const key=e.key.toLowerCase()
 if(key==='v'){plainUntil=e.shiftKey?performance.now()+900:0;return}
 if(key==='i'&&e.shiftKey){
  const selection=getSelection(),text=selectedText()
  if(!text||!log.contains(selection?.anchorNode)||!log.contains(selection?.focusNode))return
  e.preventDefault();e.stopPropagation()
  const quote=text.trim().split(/\r?\n/).map(s=>'> '+s).join('\n')
  draft.setRangeText((draft.selectionStart?'\n':'')+quote+'\n\n',draft.selectionStart,draft.selectionEnd,'end')
  change();draft.focus({preventScroll:true});return
 }
 if(key==='a'&&!e.shiftKey&&!e.target.closest('textarea,input,[contenteditable=true]')){
  e.preventDefault();e.stopPropagation()
  const range=document.createRange();range.selectNodeContents(log)
  const sel=getSelection();sel.removeAllRanges();sel.addRange(range);return
 }
 if(key!=='c'||e.shiftKey)return
 const text=selectedText()
 if(!text)return
 e.preventDefault();e.stopPropagation();post('copy',{text})
},true)
document.addEventListener('copy',e=>{
 const text=selectedText()
 if(!text||!e.clipboardData)return
 e.preventDefault()
 e.clipboardData.setData('text/plain',text)
},true)
function finishProbe(token){
 codePastes.delete(token);requests.delete(token);update()
}
function pastedRange(item){
 if(!item||item.key!==tabKey||composing||submitting)return false
 return draft.value.startsWith(item.prefix+item.text)
}
function detectPaste(e){
 if(e.target!==draft||submitting||composing||!tabKey||draft.selectionStart!==draft.selectionEnd)return
 const text=e.clipboardData?.getData('text/plain')?.replace(/\r\n?/g,'\n')
 if(!text?.trim()||text.length>20000)return
 const token=++pasteCounter
 const prefix=draft.value.slice(0,draft.selectionStart)
 codePastes.set(token,{prefix,text,key:tabKey})
 requests.set(token,tabKey)
 const code=Array.from(e.clipboardData.types).includes('vscode-editor-data')||!!e.clipboardData.getData('text/html')?.match(/<pre\b[^>]*>\s*<code\b/i)
 post('probeCode',{token,text,code})
 setTimeout(()=>{if(codePastes.has(token))finishProbe(token)},3000)
}
document.addEventListener('paste',e=>{
 clearTimeout(pasteTimer)
 if(performance.now()<plainUntil){plainUntil=0;return}
 const pics=imageFiles(e.clipboardData)
 if(e.target.closest?.('.pasteEditor'))return
 if(!pics.length){
  const raw=e.clipboardData?.getData('text/plain')
  if(e.target===draft&&tabKey&&!composing&&!submitting&&raw?.trim()&&longPaste(raw)){
   const editor=e.clipboardData.types.includes('vscode-editor-data')||/<pre\b[^>]*>\s*<code\b/i.test(e.clipboardData.getData('text/html'))
   if(!editor||raw.length>20000||draft.selectionStart!==draft.selectionEnd){
    e.preventDefault()
    if(draft.selectionStart!==draft.selectionEnd)draft.setRangeText('',draft.selectionStart,draft.selectionEnd,'end')
    addPaste(raw);return
   }
  }
  detectPaste(e)
 }
 if(pics.length){
  e.preventDefault();e.stopPropagation()
  if(!submitting){
   draft.focus()
   const plain=e.clipboardData.getData('text/plain')
   if(plain&&longPaste(plain))addPaste(plain)
   else if(plain){draft.setRangeText(plain,draft.selectionStart,draft.selectionEnd,'end');change()}
   pasteImages(pics,tabKey)
  }
 }else if(!e.clipboardData?.types?.length&&document.activeElement===draft&&e.isTrusted)readClipboard(tabKey)
},true)
draft.addEventListener('keydown',e=>{
 if(!imeKey(e)&&e.isTrusted&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='v'&&!e.altKey&&!e.shiftKey&&!submitting){
  const key=tabKey;clearTimeout(pasteTimer)
  pasteTimer=setTimeout(()=>{if(tabKey===key&&document.activeElement===draft)readClipboard(key)},350)
 }
})
draft.addEventListener('input',()=>clearTimeout(pasteTimer))
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('composer').classList.add('drag')}})
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('composer').classList.remove('drag')})
document.addEventListener('drop',e=>{
 $('composer').classList.remove('drag')
 if(e.dataTransfer.types.includes('Files')){
  e.preventDefault()
  const pics=imageFiles(e.dataTransfer)
  if(pics.length&&!submitting){draft.focus();pasteImages(pics,tabKey)}
 }
})
function toolName(s){
 const labels={
  commandExecution:t('运行命令','Run command'),fileChange:t('编辑文件','Edit files'),webSearch:t('搜索网页','Search web'),
  imageView:t('查看图片','View image'),imageGeneration:t('生成图片','Generate image'),subAgentActivity:t('子任务','Subtask'),
  contextCompaction:t('压缩上下文','Compact context'),enteredReviewMode:t('开始审查','Start review'),exitedReviewMode:t('结束审查','Finish review'),
  sleep:t('等待','Wait'),read:t('读取文件','Read file'),listFiles:t('列出文件','List files'),search:t('搜索','Search')
 }
 return [labels[s.action]||labels[s.tool],s.label,s.files?.map(x=>x.split(/[\\/]/).pop()).join(', ')].filter(Boolean).join(' · ')||t('调用工具','Use tool')
}
const openedCommands=new Set()
function elapsed(ms){
 const sec=Math.max(0,Math.round(ms/1000))
 return sec<60?sec+'s':Math.floor(sec/60)+'m '+sec%60+'s'
}
function commandLine(step){
 const run=step.state==='inProgress',failed=step.state==='failed'||step.code!=null&&step.code!==0
 const stopped=['declined','interrupted','cancelled'].includes(step.state)
 const id=step.itemId,key=tabKey+':'+id
 const pane=element('details','cmdRow'+(run?' executing':failed?' failed':''))
 pane.dataset.item=id
 const summary=element('summary','cmdLine'),terminal=element('i')
 terminal.innerHTML='<svg viewBox="0 0 20 20"><rect x="1.6" y="2.7" width="16.8" height="14.6" rx="3.2"/><path d="m5 7 3 3-3 3m5-1h4"/></svg>'
 const text=element('span','cmdText'),prefix=element('span','cmdState')
 const duration=step.ms!=null?elapsed(step.ms):''
 if(run){
  prefix.dataset.start=step.started||Date.now()
  prefix.textContent=t('正在运行','Running')
  text.classList.add('shimmer')
 }else if(stopped)prefix.textContent=t('命令已停止','Stopped')
 else if(failed)prefix.textContent=t('命令执行失败','Command failed')+(step.code!=null?' ('+step.code+')':'')+(duration?' · '+duration:'')
 else prefix.textContent=duration?t('已在 '+duration+' 内运行','Ran in '+duration):t('已执行','Ran')
 text.append(prefix,document.createTextNode(' '+(step.command||step.label||t('命令详情不可用','Command unavailable')).replace(/\s+/g,' ')))
 summary.append(terminal,text);pane.append(summary)
 const body=element('div','cmdBody')
 function load(){
  body.replaceChildren(element('pre','cmdSource',step.command||step.label||''))
  if(!String(id).startsWith('pending-'))post('commandDetail',{id})
 }
 pane.append(body)
 pane.open=openedCommands.has(key)
 if(pane.open)load()
 pane.ontoggle=()=>{
  if(!pane.isConnected)return
  if(pane.open){openedCommands.add(key);if(!body.childNodes.length)load()}
  else{openedCommands.delete(key);body.replaceChildren();post('commandDetail',{id:null})}
 }
 return pane
}
function commandDetail(m){
 const pane=[...log.querySelectorAll('.cmdRow[open]')].find(e=>e.dataset.item===m.id)
 if(!pane)return
 const box=pane.querySelector('.cmdBody')
 if(!box.querySelector('.codeTitle')){
  const bar=element('div','codeTitle')
  bar.append(element('span','',t('命令','Command')),copyButton(m.command))
  box.prepend(bar);box.querySelector('.cmdSource').textContent=m.command
 }
 if(!m.output)return
 let out=box.querySelector('.cmdOutput')
 if(!out){
  out=element('pre','cmdOutput')
  box.append(element('div','codeTitle',t('输出 · 最近 24,000 字符','Output · last 24,000 characters')),out)
 }
 const bottom=out.scrollHeight-out.clientHeight-out.scrollTop<8
 out.textContent=m.output
 if(bottom)out.scrollTop=out.scrollHeight
}
setInterval(()=>{
 for(const prefix of log.querySelectorAll('.cmdState[data-start]')){
  const label=t('正在运行','Running')+' '+elapsed(Date.now()-Number(prefix.dataset.start))
  if(prefix.textContent!==label)prefix.textContent=label
 }
},500)
function activityText(group,live){
 const step=group.findLast(x=>x.state==='inProgress')||group.at(-1)
 const running=step.state==='inProgress'
 const compact=value=>String(value||'').replace(/\s+/g,' ').trim()
 const name=compact(step.label),query=compact(step.lookup)
 const failed=['failed','interrupted','declined'].includes(step.state)||step.code!=null&&step.code!==0
 if(!live&&!running){
  const finished=group.filter(x=>x.state==='completed'&&!x.code)
  const edits=finished.filter(x=>x.tool==='fileChange'&&x.label)
  const reads=finished.filter(x=>x.tool==='read'&&x.label)
  const searches=finished.filter(x=>x.tool==='search'&&x.label)
  const names=rows=>[...new Set(rows.map(x=>compact(x.label)))].slice(-2).join(t('、',', '))
  if(edits.length)return t('已保存对 '+names(edits)+' 的修改','Saved changes to '+names(edits))
  if(reads.length)return t('已查看 '+names(reads),'Reviewed '+names(reads))
  if(searches.length)return t('已搜索「'+names(searches)+'」','Searched for '+names(searches))
 }
 const action=(now,done)=>running?now:done
 let phrase
 switch(step.tool){
  case 'search':phrase=t(action('正在搜索','已搜索')+'「'+name+'」',action('Searching for ','Searched for ')+name);break
  case 'read':phrase=t(action('正在读取 ',live?'正在分析 ':'已读取 ')+name+(query?' 中的「'+query+'」':''),action('Reading ',live?'Analyzing ':'Read ')+name+(query?' · '+query:''));break
  case 'fileChange':phrase=t(action('正在修改 ','已保存 ')+name,action('Editing ','Saved ')+name);break
  case 'listFiles':phrase=t(action('正在查看 ','已查看 ')+name+' 的目录结构',action('Exploring ','Explored ')+name);break
  case 'commandExecution':{
   const cmd=compact(step.command)
   const what=/^(?:npm|pnpm|yarn) (?:run )?(?:typecheck|type-check)\b|^(?:npx )?tsc\b/i.test(cmd)?t('检查类型','type check'):/^(?:npm|pnpm|yarn) (?:run )?build\b/i.test(cmd)?t('构建项目','project build'):/^(?:npm|pnpm|yarn) (?:run )?test\b/i.test(cmd)?t('运行测试','tests'):''
   phrase=what?t(action('正在','已执行 · ')+what,action('Running ','Ran ')+what):t(action('正在运行 ','已运行 '),action('Running ','Ran '))+cmd
   break
  }
  default:phrase=toolName(step)
 }
 return failed?toolName(step)+t(' · 失败',' · Failed'):phrase
}
function taskBadge(state,id){
 const badge=element('span','taskBadge '+state)
 badge.setAttribute('role','img')
 badge.setAttribute('aria-label',({ok:t('已完成','Completed'),pending:t('执行中','Running'),bad:t('未完成','Incomplete'),idle:t('待执行','Waiting')})[state])
 badge.dataset.task=id
 const path={ok:'M5.5 10.2 8.6 13.3 14.6 6.9',pending:'M10 2.3a7.7 7.7 0 0 1 7.7 7.7',bad:'M10 5.6v5.1M10 14v.15',idle:'M8 10h4'}[state]
 badge.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path pathLength="1" d="'+path+'"/></svg>'
 if(state==='pending')badge.style.setProperty('--phase',-(performance.now()%1100)+'ms')
 return badge
}
function animateTaskChanges(old,fresh){
 const prev=old?.querySelector('.activityText'),next=fresh.querySelector('.activityText')
 if(prev&&next&&!reducedMotion.matches){
  const now=performance.now()
  const start=prev.textContent!==next.textContent?now:Number(prev.dataset.entered)
  if(now-start<240){
   next.dataset.entered=start
   next.animate([{opacity:.3,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],
    {duration:240,delay:start-now,easing:'cubic-bezier(.2,.7,.25,1)'})
  }
 }
 const previous=new Map()
 for(const el of old?.querySelectorAll('.taskBadge')||[])previous.set(el.dataset.task,el)
 const now=performance.now()
 for(const el of fresh.querySelectorAll('.taskBadge.ok,.taskBadge.bad')){
  const prior=previous.get(el.dataset.task)
  const start=prior?.classList.contains('pending')?now:Number(prior?.dataset.since)
  if(!(now-start<640))continue
  el.dataset.since=start
  el.style.setProperty('--phase',(start-now)+'ms')
  el.classList.add('settle')
 }
}
function steps(group,live){
 const first=group[0],key=JSON.stringify([tabKey,session,first.itemId])
 const d=element('details','steps'),s=element('summary',''),active=group.some(x=>x.state==='inProgress'),errors=group.filter(x=>['failed','declined','interrupted'].includes(x.state)||x.code!=null&&x.code!==0)
 d.open=expanded.has(key)
 s.onclick=e=>{
  e.preventDefault();d.open=!d.open
  if(d.open)expanded.add(key);else expanded.delete(key)
 }
 const describe=service&&!workflow||group.some(x=>x.tool==='commandExecution'&&x.state==='inProgress')
 if(describe){
  const text=activityText(group,live)
  const activity=element('span','activityText'+(live?' shimmer':''),text)
  activity.title=text
  activity.setAttribute('aria-live','polite')
  s.classList.add('activitySummary')
  s.append(activity)
 }
 const label=active?t('正在处理','Working'):t('已执行','Completed')
 s.append(element('span',active&&!describe?'shimmer':'stepTotal',(describe?'':label+' ')+group.length+t(' 个步骤',' steps')))
 if(errors.length)s.append(element('small','',errors.length+(service&&!workflow?t(' 次工具调用失败',' failed calls'):t(' 项未完成',' incomplete'))))
 d.append(s)
 for(const step of group){
  if(step.tool==='commandExecution'){d.append(commandLine(step));continue}
  const line=element('div','task'),run=step.state==='inProgress',bad=['failed','declined','interrupted'].includes(step.state)||step.code!=null&&step.code!==0
  line.append(taskBadge(run?'pending':bad?'bad':'ok',step.itemId),element('span',run?'shimmer':'',toolName(step)))
  if(step.ms!=null)line.append(element('small','',(step.ms/1000).toFixed(1)+'s'))
  d.append(line)
  if(bad&&step.failure)d.append(element('div','toolFailure',step.failure))
  if(step.tool==='imageView'&&step.images?.length){
   const preview=element('div','viewPreview')
   for(const image of step.images){
    const button=thumbnail(image)
    button.setAttribute('aria-label',t('放大图片 ','Enlarge image ')+image.name)
    preview.append(button,pictureCopy(image))
   }
   d.append(preview)
  }
 }
 return d
}
function concise(text){
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!/^(?:#|>|\||```|---|【阶段性|\[Partial review)/.test(x))
 const line=lines.find(x=>x.length>12)||lines[0]||text
 const plain=line.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*_`#]/g,'').replace(/^[-+>]\s*/,'').trim()
 return plain.slice(0,125)+(plain.length>125?'…':'')
}
function row(r){
 const e=element('div',r.type)
 if(r.type==='user'||r.type==='generated'){
  if(r.images?.length){
   const list=element('div','pictures')
   for(const img of r.images)list.append(pictureCard(img))
   e.append(list)
  }
  if(r.mentions?.length)e.append(element('div','mentions',r.mentions.join(' · ')))
  if(r.text){
   const message=element('div','userText prose');markdown(message,r.text,true)
   e.append(message)
   const bar=element('div','actions');bar.append(r.images?.length?pictureCopy(r.images[0],r.text):copyButton(r.text),action('back',()=>{if(r.images?.length)post('reusePictures',{refs:r.images.map(x=>x.id)});draft.value=r.text;change();draft.focus()}));e.append(bar)
  }
 }else if(['answer','note','plan'].includes(r.type)){
  if(r.type==='plan'||service&&r.taskMode==='plan')e.append(element('strong','',t('计划','Plan')))
  const body=element('div','prose');markdown(body,r.text||'');e.append(body)
  if(r.images?.length){
   const pics=element('div','pictures')
   for(const image of r.images)pics.append(pictureCard(image))
   e.append(pics)
  }
  if(r.inspection){
   const bar=element('div','deliveryActions')
   const fix=element('button','openDelivery',t('引用并修正','Draft corrections'))
   fix.onclick=()=>{
    const prefix=t('请核实以下验收结果，修复可复现的问题，保留其他行为，并验证改动。','Verify these findings, fix reproducible issues, preserve other behavior and test the changes.')
    draft.value+=(draft.value?'\n\n':'')+prefix+'\n> '+r.text.replaceAll('\n','\n> ')
    change();draft.focus()
   }
   bar.append(fix)
   if(r.inspection==='visual'){
    const again=element('button','openDelivery',t('复测页面','Recheck page'))
    again.onclick=()=>post('projectVisual',{model:$('model').value,reportId:r.itemId})
    bar.append(again)
   }
   e.append(bar)
  }
  if(r.type==='answer'&&r.text){
   const bar=element('div','actions')
   bar.append(copyButton(r.text),action('back',()=>{draft.value='> '+r.text.replaceAll('\n','\n> ')+'\n';change();draft.focus()}));e.append(bar)
  }
 }else if(r.type==='delivery'){
  e.classList.add('teamOutput')
  e.append(element('strong','',r.blocked?t('工作流未完成','Workflow incomplete'):t('交付结果','Deliverables')),element('p','',r.text))
  const actions=element('div','deliveryActions')
  for(const file of r.files||[]){
   const button=element('button','openDelivery fileLink',file)
   button.prepend(glyph('docFile'))
   button.title=file
   button.onclick=()=>post('openWorkflowFile',{itemId:r.itemId,file})
   actions.append(button)
  }
  if(r.files?.length){
   const review=element('button','openDelivery',t('审查更改','Review changes'))
   review.prepend(glyph('diffFile'))
   review.onclick=()=>post('review')
   actions.append(review)
  }
  if(r.blocked){e.append(actions);return e}
  const open=element('button','openDelivery',t('在 Codev 打开','Open in Codev'))
  open.prepend(glyph('docFile'))
  open.onclick=()=>post('openDelivery',{itemId:r.itemId})
  actions.append(open)
  if(r.exports?.includes('xlsx')){
   const sheet=element('button','openDelivery',t('查看表格','View table'))
   sheet.prepend(glyph('tableFile'))
   sheet.onclick=()=>post('openDelivery',{itemId:r.itemId,format:'xlsx'})
   actions.append(sheet)
  }
  for(const format of r.exports||[]){
   const button=element('button','',format==='html'?t('打印版 HTML','Print-ready HTML'):format.toUpperCase())
   button.prepend(glyph('saveFile'))
   button.onclick=()=>post('exportDelivery',{itemId:r.itemId,format})
   actions.append(button)
  }
  e.append(actions)
 }else if(r.type==='teamOutput'){
  const meta=element('div','teamOutputMeta'),name=element('strong','',r.role)
  e.dataset.state=r.state
  const labels={incomplete:t('未通过','Not passed'),checking:t('核对中','Checking'),blocked:t('未实施','Not implemented'),complete:t('完成','Done'),failed:t('失败','Failed'),stopped:t('已停止','Stopped'),review:t('待审核','Review'),revision:t('返工','Revising')}
  if(r.total)meta.append(element('b','ordinal',r.position+'/'+r.total))
  meta.append(name,element('span','',labels[r.state]||t('执行中','Running')))
  if(r.model)meta.append(element('small','',r.model))
  e.append(meta)
  if(r.steps?.length){
   const details=element('details','teamOutputSteps')
   const summary=element('summary','')
   summary.append(element('span','stepCount',t('执行记录','Activity')+' · '+r.steps.length))
   const latest=element('span','stepLatest',r.steps.at(-1))
   latest.title=latest.textContent
   latest.setAttribute('aria-live','polite')
   summary.append(latest);details.append(summary)
   const history=element('div','stepHistory')
   for(const step of [...r.steps].reverse())history.append(element('div','',step))
   details.append(history)
   e.append(details)
  }
  const saves=(r.steps||[]).filter(s=>/^✓ (已保存 |Saved )/.test(s))
  for(const line of new Set(saves))e.append(element('div','savedLine',line))
  if(r.text){
   const body=element('div','prose')
   markdown(body,r.text)
   if(r.state!=='running'&&(r.text.length>160||r.text.split('\n').length>4)){
    if(/^(【阶段性|\[Partial review)/.test(r.text))e.append(element('div','partialLine',r.text.split('\n')[0]))
    e.append(element('p','brief',concise(r.text)))
    const full=element('details','fullOutput')
    full.append(element('summary','',t('完整输出','Full output')),body)
    e.append(full)
   }else e.append(body)
   if(r.state!=='running')meta.append(copyButton(r.text))
  }
 }else if(r.type==='linkedTurn'){
  if(workflow)e.classList.add('transfer')
  e.append(element('span','',r.text))
  if(r.key){
   const open=element('button','',t('打开分支','Open branch'))
   open.onclick=()=>post('select',{key:r.key});e.append(open)
  }
 }else if(r.type==='checklist'){
  if(r.text)e.append(element('div','',r.text))
  for(const [ordinal,step] of r.plan.entries()){
   const line=element('div','task')
   line.append(taskBadge(({completed:'ok',failed:'bad',inProgress:'pending'})[step.status]||'idle',r.itemId+'-'+ordinal),element('span','',step.step))
   e.append(line)
  }
 }else e.textContent=r.text
 return e
}
function renderRows(rows,switched=false){
 const parts=[]
 for(const r of rows){
  if(r.type==='tool'&&parts.at(-1)?.[0].type==='tool')parts.at(-1).push(r)
  else if(r.type==='tool'||r.type==='teamOutput'||r.text||r.images?.length||r.mentions?.length||r.plan)parts.push([r])
  if(r.type==='user'&&r.agentPlan?.plan)parts.push([{type:'checklist',itemId:'api-plan-'+r.itemId,...r.agentPlan}])
 }
 if(switched||previousKey!==tabKey||log.querySelector('.empty')){log.replaceChildren();previousKey=tabKey}
 notice?.remove()
 let index=0
 for(const group of parts){
  const live=!!service&&!workflow&&working&&index===parts.length-1&&group[0].type==='tool'
  const data=JSON.stringify(group)+(live?'live':''),old=log.children[index++]
  if(old?.snapshot===data)continue
  const step=group[0]
  if(step.itemId&&step.type==='teamOutput'&&step.state==='running'&&old?.dataset.step===step.itemId&&old.dataset.state==='running'&&old.dataset.count===String(step.steps?.length||0)){
   let body=old.querySelector('.prose')
   if(!body){body=element('div','prose');old.append(body)}
   markdown(body,step.text);old.snapshot=data;continue
  }
  const fresh=group[0].type==='tool'?steps(group,live):row(group[0])
  if(step.type==='tool'||step.type==='checklist')animateTaskChanges(old,fresh)
  if(live)fresh.querySelector('.activityText').style.animationDelay=-(performance.now()%2000)+'ms'
  if(old?.dataset.step===step.itemId&&step.type==='teamOutput'&&old){
   for(const cls of ['teamOutputSteps','fullOutput'])if(old.querySelector('.'+cls+'[open]'))fresh.querySelector('.'+cls)?.setAttribute('open','')
   if(step.state==='running'&&old.dataset.state==='running'){
    const previous=old.querySelector('.stepHistory')
    const offset=previous?.scrollTop||0,height=previous?.scrollHeight||0
    old.replaceChildren(...fresh.childNodes)
    const history=old.querySelector('.stepHistory')
    if(history&&offset>0)history.scrollTop=offset+history.scrollHeight-height
    old.snapshot=data;old.dataset.count=String(step.steps?.length||0)
    continue
   }
  }
  if(group[0].type==='teamOutput'){fresh.dataset.step=step.itemId;fresh.dataset.count=String(step.steps?.length||0)}
  fresh.snapshot=data
  if(old){old.querySelectorAll('img').forEach(img=>observer.unobserve(img));old.replaceWith(fresh)}else log.append(fresh)
 }
 while(log.children.length>parts.length)log.lastChild.remove()
 if(notice)log.append(notice)
}
let scheduled=false
function stream(m){
 const id=m.row?.itemId||m.id
 const index=visibleRows.findLastIndex(r=>r.itemId===id)
 if(m.row){if(index<0)visibleRows.push(m.row);else visibleRows[index]=m.row}
 else if(index<0)visibleRows.push({type:m.type||'answer',itemId:id,text:m.text})
 else visibleRows[index].text=(visibleRows[index].text||'')+m.text
 if(scheduled)return
 scheduled=true
 requestAnimationFrame(()=>{
  scheduled=false;if(!working)return
  renderRows(visibleRows)
  if(m.row?.type==='user'||m.type==='user')updateTurns()
  syncTurns()
  const last=visibleRows.at(-1)
  status(last?.type==='teamOutput'?'':last?.type==='tool'?t('正在处理…','Working…'):last?.text?'':t('正在思考…','Thinking…'))
  scroll()
 })
}

const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let scrollFrame=0
function cancelReturn(){
 if(!scrollFrame)return
 cancelAnimationFrame(scrollFrame)
 scrollFrame=0
 stick=log.scrollHeight-log.scrollTop-log.clientHeight<8
 $('down').hidden=stick
}
const rail=$('turnRail'),preview=$('turnPreview')
rail.setAttribute('aria-label',t('本次对话历史','Conversation history'))
let turns=[],currentTurn=-1,railFrame=0,selectedTurn=null
function syncTurns(){
 if(railFrame||!turns.length)return
 railFrame=requestAnimationFrame(()=>{
  railFrame=0
  if(!turns.length)return
  const top=log.getBoundingClientRect().top+30
  let lo=0,hi=turns.length
  while(lo<hi){
   const mid=(lo+hi)>>1
   if(turns[mid].getBoundingClientRect().top<=top)lo=mid+1
   else hi=mid
  }
  const atEnd=log.scrollHeight-log.clientHeight-log.scrollTop<2
  if(!atEnd)selectedTurn=null
  const index=atEnd?(selectedTurn??turns.length-1):Math.max(0,lo-1)
  if(currentTurn===index)return
  rail.children[currentTurn]?.removeAttribute('aria-current')
  currentTurn=index
  const btn=rail.children[index]
  btn.setAttribute('aria-current','location')
  if(!rail.matches(':focus-within')){
   rail.querySelector('[tabindex="0"]')?.setAttribute('tabindex','-1')
   btn.tabIndex=0
   if(!rail.matches(':hover'))revealTick(btn)
  }
 })
}
function revealTick(btn){
 const y=btn.offsetTop-rail.scrollTop
 if(y<0||y+btn.offsetHeight>rail.clientHeight)rail.scrollTop=btn.offsetTop-(rail.clientHeight-btn.offsetHeight)/2
}
function hidePreview(){preview.classList.remove('visible')}
function showPreview(btn){
 const i=Number(btn.dataset.turn)
 preview.firstElementChild.textContent=t('提问 ','Prompt ')+(i+1)+' / '+turns.length
 preview.lastElementChild.textContent=btn.dataset.label
 const y=btn.offsetTop-rail.scrollTop+rail.offsetTop+btn.offsetHeight/2
 preview.style.top=Math.max(4,Math.min(y-preview.offsetHeight/2,log.clientHeight-preview.offsetHeight-4))+'px'
 preview.classList.add('visible')
}
function updateTurns(){
 const nodes=[...log.querySelectorAll(':scope > .user')]
 if(nodes.length===turns.length&&nodes.every((el,i)=>el===turns[i]))return
 turns=nodes
 selectedTurn=null
 currentTurn=-1
 hidePreview()
 rail.hidden=nodes.length<2
 rail.replaceChildren()
 if(rail.hidden){turns=[];return}
 nodes.forEach((node,i)=>{
  const label=(node.querySelector('.userText')?.textContent||node.querySelector('.mentions')?.textContent||t('图片','Image')).replace(/\s+/g,' ').trim().slice(0,180)
  const btn=element('button','turnTick')
  btn.dataset.turn=i
  btn.dataset.label=label
  btn.tabIndex=i===0?0:-1
  btn.setAttribute('aria-label',(i+1)+'. '+label)
  btn.onpointerenter=()=>showPreview(btn)
  btn.onfocus=()=>{revealTick(btn);showPreview(btn)}
  btn.onclick=()=>{hidePreview();returnToLatest(node)}
  rail.append(btn)
 })
 syncTurns()
}
rail.onpointerleave=()=>{hidePreview();if(!rail.matches(':focus-within')&&rail.children[currentTurn])revealTick(rail.children[currentTurn])}
rail.onfocusout=hidePreview
rail.onscroll=()=>{const btn=rail.querySelector(':hover')||rail.querySelector(':focus-visible');if(btn)showPreview(btn);else hidePreview()}
rail.onkeydown=e=>{
 if(e.key==='Escape'){hidePreview();return}
 const i=Number(e.target.dataset.turn)
 const target=({ArrowUp:i-1,ArrowDown:i+1,Home:0,End:turns.length-1})[e.key]
 if(target==null)return
 e.preventDefault()
 const next=rail.children[Math.max(0,Math.min(turns.length-1,target))]
 rail.querySelector('[tabindex="0"]')?.setAttribute('tabindex','-1')
 next.tabIndex=0
 next.focus({preventScroll:true})
}
function returnToLatest(target=null){
 cancelReturn()
 selectedTurn=null
 stick=!target
 $('down').hidden=stick
 const from=log.scrollTop,start=performance.now()
 const destination=()=>target?Math.max(0,Math.min(log.scrollHeight-log.clientHeight,log.scrollTop+target.getBoundingClientRect().top-log.getBoundingClientRect().top-16)):log.scrollHeight-log.clientHeight
 const distance=Math.abs(destination()-from)
 function finish(){
  scrollFrame=0
  if(target&&turns.includes(target))selectedTurn=turns.indexOf(target)
  stick=log.scrollHeight-log.clientHeight-log.scrollTop<8
  $('down').hidden=stick
  rememberReadingPoint()
  syncTurns()
  if(target?.isConnected&&!reducedMotion.matches)target.animate([{opacity:.65},{opacity:1}],{duration:280,easing:'ease-out'})
 }
 if(reducedMotion.matches||distance<8){log.scrollTop=destination();finish();return}
 const duration=Math.min(460,220+distance*.055)
 function tick(now){
  const fraction=Math.min(1,Math.max(0,(now-start)/duration))
  if(target&&!target.isConnected){cancelReturn();return}
  const bottom=destination()
  log.scrollTop=bottom-(bottom-from)*Math.pow(1-fraction,3)
  if(fraction<1)scrollFrame=requestAnimationFrame(tick);else finish()
 }
 scrollFrame=requestAnimationFrame(tick)
}
for(const event of ['wheel','touchstart','pointerdown','keydown'])log.addEventListener(event,cancelReturn,{passive:true})
function scroll(){if(stick&&!scrollFrame){log.scrollTop=log.scrollHeight;$('down').hidden=true}}
let viewWidth=log.clientWidth,viewHeight=log.clientHeight,anchor
function rememberReadingPoint(){
 if(stick||!log.clientWidth){anchor=null;return}
 const rect=log.getBoundingClientRect()
 const range=document.caretRangeFromPoint?.(rect.left+rect.width*.48,rect.top+18)
 if(range&&log.contains(range.startContainer)&&range.startContainer.nodeType===Node.TEXT_NODE){
  const box=range.getBoundingClientRect()
  if(box.height){anchor={range,offset:box.top-rect.top};return}
 }
 const row=[...log.children].find(x=>x.getBoundingClientRect().bottom>rect.top+1)
 anchor=row?{row,offset:row.getBoundingClientRect().top-rect.top}:null
}
function onViewportChange(){
 hidePreview();syncTurns()
 if(!log.clientWidth||!log.clientHeight)return
 viewWidth=log.clientWidth;viewHeight=log.clientHeight
 if(stick)scroll()
 else if(anchor){
  const {range,row,offset}=anchor
  if(log.contains(row||range.startContainer)){
   const box=(row||range).getBoundingClientRect()
   if(box.height)log.scrollTop+=box.top-log.getBoundingClientRect().top-offset
  }
 }
 rememberReadingPoint()
}
new ResizeObserver(onViewportChange).observe(log)
log.onscroll=()=>{
 syncTurns()
 if(scrollFrame)return
 if(viewWidth!==log.clientWidth||viewHeight!==log.clientHeight)return
 stick=log.scrollHeight-log.scrollTop-log.clientHeight<8
 $('down').hidden=stick
 rememberReadingPoint()
}

function status(text){
 notice?.remove();notice=null
 if(text){notice=element('div','live');notice.append(element('span','shimmer',text));log.append(notice)}
 scroll()
}
let follow=null,followMode='queue'
const followBar=$('followBar'),followSend=$('followSend')
const followLabels={
 queue:[t('排队','Queue'),t('按顺序逐条执行，停止后待发内容退回草稿','Run in order. Stop returns pending messages to draft.')],
 steer:[t('引导','Steer'),t('补充当前任务，不开启新一轮','Guide the current turn without starting a new one.')],
 latest:[t('优先执行','Run first'),t('中断当前任务，先执行新消息，再继续队列','Interrupt this turn, run this message, then resume the queue.')]
}
function renderFollow(info){
 if(!info||!follow||info.turn!==follow.turn)followMode='queue'
 follow=info
 followBar.hidden=!info?.turn
 const list=$('queuedItems')
 list.replaceChildren()
 if(followBar.hidden)return
 for(const [i,item] of info.items.entries()){
  const line=element('div','queuedLine')
  const text=element('span','',item.text||t('图片','Image')+' × '+item.images)
  text.title=text.textContent
  line.append(element('small','',item.priority?t('优先','First'):String(i+1)),text)
  if(!item.priority){
   const remove=element('button','','×')
   remove.title=t('移出队列','Remove from queue')
   remove.setAttribute('aria-label',remove.title+' '+(i+1))
   remove.onclick=()=>post('removeQueued',{entry:item.id})
   line.append(remove)
  }
  list.append(line)
 }
 chooseFollow(followMode)
}
function chooseFollow(mode){
 followMode=mode
 for(const btn of followBar.querySelectorAll('[data-follow]')){
  const key=btn.dataset.follow
  btn.textContent=followLabels[key][0]
  btn.title=followLabels[key][1]
  btn.setAttribute('aria-pressed',String(key===mode))
  btn.onclick=()=>{chooseFollow(key);draft.focus({preventScroll:true})}
 }
 $('followHint').textContent=followLabels[mode][1]
 followSend.title=followLabels[mode][0]+' · Enter'
 followSend.setAttribute('aria-label',followSend.title)
}
function sendFollow(){
 if(!follow?.turn||followSend.disabled||composing)return
 submittedDrafts.set(tabKey,outgoing())
 followSend.disabled=true
 post('followUp',{turn:follow.turn,id:session,text:outgoing(),mode:followMode})
}
followSend.onclick=sendFollow
function update(){
 followSend.disabled=!follow?.turn||follow.pending||submittedDrafts.has(tabKey)||pendingPaste()||(!hasText()&&!attachments.length)
 $('send').disabled=!working&&((!hasText()&&(workflow||!attachments.length))||pendingPaste()||submitting||session===undefined||service&&!selectedModel())
 icon($('send'),working?'stop':'send');title($('send'),working?'stop':'send')
 if(external&&!working){
  const hint=t('重新检查 Codex 状态，空闲后发送','Recheck Codex and send if idle')
  $('send').title=hint;$('send').setAttribute('aria-label',hint)
 }
 document.querySelector('.tools [data-do=attach]').disabled=!!workflow&&(working||submitting)
 $('pickWorkflow').disabled=working||submitting
 enableEdits.hidden=!service||!!workflow||working||submitting||$('mode').value!=='ask'||!hasText()
 $('pickMode').disabled=$('pickModel').disabled=$('mode').disabled=$('model').disabled=working||submitting
 if(working||submitting)closePicker()
 $('send').classList.toggle('working',working)
}
function change(){
 renderPastes()
 draft.style.height='auto';draft.style.height=Math.min(draft.scrollHeight,innerHeight*.31)+'px'
 $('down').style.bottom=(document.querySelector('footer').offsetHeight+8)+'px';if(tabKey)drafts[tabKey]=draft.value;remember();post('dirty',{value:!!draft.value||!!pasted().length});update()
}
function modelOptions(){
 const list=[...models]
 if(selection&&!list.some(x=>x.id===selection))list.unshift({id:selection,label:selection.startsWith('api:')?t('模型已停用','Unavailable'):selection})
 if(!selection&&!service&&list[0]?.provider)list.unshift({id:'',label:'Codex'})
 $('model').replaceChildren(...(list.length?list:[{label:'Codex',id:''}]).map(x=>new Option(x.label,x.id)))
 if(selection)$('model').value=selection
 syncPicker()
}
const flowButton=$('pickWorkflow'),flowTip=element('div','flowTip')
flowTip.id='flowTip';flowTip.role='tooltip';flowButton.parentElement.append(flowTip)
flowButton.setAttribute('aria-describedby','flowTip')
flowButton.removeAttribute('title')
flowButton.addEventListener('click',()=>flowTip.hidden=true)
flowButton.addEventListener('mouseleave',()=>flowTip.hidden=false)
icon(flowButton.querySelector('i'),'flow')
function updateFlowTip(info){
 flowTip.replaceChildren(element('strong','',info?.name||labels.chooseWorkflow))
 for(const member of info?.members||[]){
  const line=element('div','flowMember')
  line.append(element('span','',member.role),element('b','',member.model||'—'),element('small',member.source==='Codex'?'native':'',member.source))
  flowTip.append(line)
 }
 if(!info?.members?.length)flowTip.append(element('span','',workflow?t('运行时匹配工作流','Matched at runtime'):t('选择工作流','Choose workflow')))
 flowButton.setAttribute('aria-label',info?.name||labels.chooseWorkflow)
}
for(const ev of ['mouseenter','focus'])flowButton.addEventListener(ev,()=>{if(workflow)post('workflowInfo')})
function workflowProgress(rows){
 const start=rows.findLastIndex(row=>row.type==='user')
 const runs=rows.slice(start+1).filter(row=>row.type==='teamOutput'&&row.itemId)
 const nodes=[...new Map(runs.map(row=>[row.position||row.itemId,row])).values()]
 if(!nodes.length)return
 const title=$('title'),last=runs.at(-1)
 title.replaceChildren()
 const name=element('span','runName',title.title)
 const track=element('div','runTrack')
 for(const node of nodes){
  const jump=element('button','runPoint')
  jump.dataset.state=node.state
  jump.title=node.role
  jump.setAttribute('aria-label',t('定位到','Go to ')+node.role)
  jump.onclick=()=>{
   const card=[...log.querySelectorAll('.teamOutput')].find(el=>el.dataset.step===node.itemId)
   if(!card)return
   card.scrollIntoView({block:'center'})
   card.tabIndex=-1;card.focus({preventScroll:true})
  }
  track.append(jump)
 }
 title.append(name,track)
 if(last.total){
  const count=element('span','runCount',last.position+' / '+last.total)
  count.title=t('当前步骤 / 总步骤','Current step / total steps')
  title.append(count)
 }
}
function detachable(pick,key){
 const label=t('拖出标签栏，在独立窗口中打开 · Alt + 单击','Drag out of the tab bar to open a window · Alt + click')
 pick.title+='\n'+label
 const open=()=>{
  if([...requests.values()].includes(key)||key===tabKey&&composing)return
  post('detach',tabState(key))
 }
 let suppress=false
 pick.onclick=e=>{if(suppress)return;if(e.altKey)open();else post('select',{key})}
 pick.onkeydown=e=>{if(e.altKey&&e.key==='Enter'){e.preventDefault();open()}}
 pick.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||dragTab)return
  const start=e.currentTarget.getBoundingClientRect(),bar=$('tabs').getBoundingClientRect()
  const outside=ev=>ev.clientY<bar.top-16||ev.clientY>bar.bottom+16||ev.clientX<-8||ev.clientX>innerWidth+8
  let ghost
  const move=ev=>{
   if(ev.pointerId!==e.pointerId)return
   if(!ghost&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<8)return
   if(!ghost){
    ghost=element('div','tabPreview')
    ghost.append(glyph('external'),element('span','',pick.querySelector('span').textContent))
    document.body.append(ghost);pick.classList.add('dragging')
   }
   ghost.classList.toggle('release',outside(ev))
   ghost.lastChild.textContent=outside(ev)?t('松开后在独立窗口打开','Release to open a window'):pick.querySelector('span').textContent
   ghost.style.left=Math.max(4,Math.min(innerWidth-ghost.offsetWidth-4,ev.clientX-(e.clientX-start.left)))+'px'
   ghost.style.top=Math.max(4,Math.min(innerHeight-ghost.offsetHeight-4,ev.clientY+12))+'px'
  }
  function end(ev){
   if(!dragTab||ev.pointerId!=null&&ev.pointerId!==e.pointerId)return
   dragTab=null
   pick.onpointermove=pick.onpointerup=pick.onpointercancel=pick.onlostpointercapture=null
   window.removeEventListener('keydown',cancel,true)
   window.removeEventListener('blur',end)
   if(pick.hasPointerCapture(e.pointerId))pick.releasePointerCapture(e.pointerId)
   if(ghost){
    ghost.remove();pick.classList.remove('dragging')
    suppress=true;setTimeout(()=>suppress=false,0)
    if(ev.type==='pointerup'&&outside(ev))open()
   }
   if(queuedTabs){const pending=queuedTabs;queuedTabs=null;setTimeout(()=>{if(!dragTab&&pending===lastTabs)drawTabs(pending)},0)}
  }
  function cancel(ev){if(ev.key==='Escape'){ev.preventDefault();end(ev)}}
  pick.setPointerCapture(e.pointerId);dragTab=key
  pick.onpointermove=move;pick.onpointerup=pick.onpointercancel=pick.onlostpointercapture=end
  window.addEventListener('keydown',cancel,true);window.addEventListener('blur',end)
 }
}
let lastTabs,positionTimer
log.addEventListener('scroll',()=>{
 if(!standalone)return
 clearTimeout(positionTimer)
 positionTimer=setTimeout(()=>post('floatState',tabState(tabKey)),180)
},{passive:true})
function drawTabs(m){
 lastTabs=m
 if(dragTab){queuedTabs=m;return}
 const bar=$('tabs'),prev=bar.scrollLeft
 const changed=bar.dataset.active!==m.current
 bar.dataset.active=m.current;bar.classList.toggle('many',m.tabs.length>=3)
 bar.replaceChildren()
 for(const item of m.tabs){
  const home=item.key==='home',active=item.key===m.current
  const box=element('div','tab'+(home?' home':'')+(active?' current':''))
  const pick=element('button','name'),badge=element('i','')
  pick.type='button';pick.role='tab';pick.setAttribute('aria-selected',String(active))
  pick.title=(home?t('默认对话 · ','Default · '):'')+item.name+'\n'+item.cwd
  icon(badge,home?'pin':item.workflow?'flow':'bubble')
  pick.append(badge,element('span','',home?t('默认','Main'):item.name))
  if(!home&&item.name.startsWith(t('新对话 ','New chat '))){const label=element('span','short',item.name.slice(item.name.lastIndexOf(' ')+1));pick.append(label);pick.classList.add('numbered')}
  if(item.busy||item.unread||item.dirty){
   const dot=element('b',item.busy?'busy':item.unread?'unread':'dirty')
   dot.title=item.busy?t('正在处理','Working'):item.unread?t('新回复','New reply'):t('有草稿','Draft')
   pick.append(dot)
  }
  pick.onclick=()=>post('select',{key:item.key})
  box.append(pick)
  if(!home){
   detachable(pick,item.key)
   const close=action('x',()=>post('dismiss',{key:item.key}))
   close.title=t('关闭标签，保留历史对话','Close tab, keep history')
   close.setAttribute('aria-label',close.title);box.append(close)
   box.onauxclick=e=>{if(e.button===1)post('dismiss',{key:item.key})}
  }
  bar.append(box)
 }
 bar.scrollLeft=prev
 if(changed){
  const tab=bar.querySelector('.current'),home=bar.querySelector('.home')
  if(tab===home)bar.scrollLeft=0
  else if(tab){
   const r=tab.getBoundingClientRect(),left=home.getBoundingClientRect().right,right=bar.getBoundingClientRect().right
   if(r.right>right)bar.scrollLeft+=Math.ceil(r.right-right)
   else if(r.left<left)bar.scrollLeft-=Math.ceil(left-r.left)
  }
 }
}
$('tabs').onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();$('tabs').scrollLeft+=e.deltaY}}
const permissionCard=element('section','permissionCard')
permissionCard.hidden=true
permissionCard.setAttribute('aria-label',t('工作流读写权限','Workflow permissions'))
document.querySelector('footer').before(permissionCard)
const decisionDrafts=new Map()
function decisionCard(box,request){
 const heading=element('strong','decisionTitle',request.role+' · '+(request.command?t('命令授权','Command approval'):t('需要你决定','Your decision')))
 heading.setAttribute('role','status')
 const body=element('div','decisionBody',request.question)
 if(request.command)body.classList.add('verifyCommand')
 const reply=data=>{
  if(box.dataset.id!==request.id||box.dataset.sent===request.id)return
  box.dataset.sent=request.id
  decisionDrafts.delete(request.id)
  for(const button of box.querySelectorAll('button'))button.disabled=true
  post('inlineChoice',{id:request.id,...data})
 }
 box.append(heading,body)
 request.options.forEach((label,index)=>{
  const button=element('button','decisionOption')
  button.append(element('span','',label))
  if(request.history)button.classList.add('priorGoal')
  if(!index&&!request.command&&!request.history)button.append(element('small','suggested',t('推荐','Suggested')))
  else button.append(glyph(request.command?(index?'skipOnce':'runOnce'):'chooseItem'))
  button.onclick=()=>reply({index})
  box.append(button)
 })
 if(!request.custom)return
 const row=element('div','decisionInput'),field=element('textarea',''),submit=element('button','')
 icon(submit,'send')
 field.maxLength=2000;field.rows=1;field.placeholder=t('或填写你的要求…','Or give instructions…')
 field.value=decisionDrafts.get(request.id)||''
 submit.title=t('按此要求继续','Continue with instructions')
 submit.setAttribute('aria-label',submit.title)
 submit.disabled=!field.value.trim()
 field.oninput=()=>{decisionDrafts.set(request.id,field.value);submit.disabled=!field.value.trim()}
 field.onkeydown=e=>{
  e.stopPropagation()
  if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey){e.preventDefault();submit.click()}
 }
 submit.onclick=()=>reply({answer:field.value.trim()})
 row.append(field,submit);box.append(row)
}
function codexPermission(box,r){
 const title=r.manage?t('Codex 项目授权','Codex project permissions'):r.file?t('Codex · 允许修改文件？','Codex · Allow file changes?'):t('Codex · 允许运行命令？','Codex · Allow command?')
 box.setAttribute('aria-label',title)
 const body=element('div','permissionBody'),bar=element('div','permissionBar')
 box.append(element('strong','',title),body,bar)
 if(r.manage)body.append(element('div','permissionMode',({ask:t('当前 · 逐次确认','Ask each time'),task:t('当前 · 本次任务允许','Allowed for this task'),full:t('当前 · 项目始终允许','Always allowed for this project')})[r.mode]))
 body.append(element('div','permissionPath',r.cwd))
 if(r.root&&r.root!==r.cwd)body.append(element('div','permissionPath',r.root))
 if(r.files?.length)body.append(element('pre','',r.files.join('\n')))
 if(r.reason)body.append(element('div','permissionScope',r.reason))
 if(r.command)body.append(element('pre','',r.command))
 if(r.extra)body.append(element('pre','',JSON.stringify(r.extra,null,2)))
 if(r.manage||r.remember)body.append(element('div','permissionScope',t('授权包括文件修改和命令。命令可能访问项目外的数据。始终允许对本项目所有 Codex 对话生效，可在「…」中撤销。','Allows edits and commands, which may access data outside the project. Always applies to all Codex chats here. Revoke via …')))
 function add(label,choice,primary=false){
  const b=element('button',primary?'primary':'',label)
  b.onclick=()=>{
   if(box.dataset.id!==r.id)return
   for(const button of bar.children)button.disabled=true
   post('inlineChoice',{id:r.id,choice})
  }
  bar.append(b)
 }
 add(r.manage?t('取消','Cancel'):t('拒绝','Deny'),'deny')
 if(r.manage){
  if(r.mode!=='ask')add(t('恢复逐次确认','Ask each time'),'ask',true)
 }else{
  add(t('仅这一次','Once'),'once',!r.remember)
  if(r.remember)add(t('本次任务允许','Allow task'),'task',true)
 }
 if((r.manage||r.remember)&&r.mode!=='full')add(t('项目始终允许','Always for project'),'full',r.manage)
}
function renderPermission(request){
 const box=permissionCard
 if(!request){box.hidden=true;box.replaceChildren();delete box.dataset.id;return}
 if(box.dataset.id===request.id)return
 box.dataset.id=request.id;box.hidden=false;box.replaceChildren()
 box.setAttribute('aria-label',request.decision?t('协作决策','Workflow decision'):t('工作流读写权限','Workflow permissions'))
 if(request.codex)return codexPermission(box,request)
 if(request.decision)return decisionCard(box,request)
 const write=request.before!==undefined
 const title=request.manage?t('工作流读写权限','Workflow permissions'):write?t('允许修改并保存？','Allow edit and save?'):t('允许读取源码？','Allow source read?')
 const heading=element('strong','',[request.role,title].filter(Boolean).join(' · '))
 heading.setAttribute('role','status')
 const content=element('div','permissionBody')
 content.append(element('div','permissionPath',request.file||request.cwd))
 if(write){
  for(const [kind,text] of [['before',request.before],['after',request.after]]){
   content.append(element('pre',kind,(kind==='before'?'− ':'+ ')+text))
  }
 }
 content.append(element('div','permissionScope',request.models.join(' · ')))
 content.append(element('div','permissionScope',t('始终允许仅限当前项目与上述模型，包括后续自动读取和保存修改。','Always allow covers future reads and saves for this project and these models.')))
 const bar=element('div','permissionBar')
 const add=(label,choice,primary=false)=>{
  const button=element('button',primary?'primary':'',label)
  button.onclick=()=>{
   if(box.dataset.id!==request.id)return
   for(const b of bar.children)b.disabled=true
   post('inlineChoice',{id:request.id,choice})
  }
  bar.append(button)
 }
 if(request.manage){
  content.prepend(element('div','permissionMode',({full:t('当前 · 始终允许读写','Always allowed'),read:t('当前 · 仅读取自动允许','Automatic reads only'),ask:t('当前 · 逐次确认','Ask every time')})[request.mode]))
  add(t('取消','Cancel'),'deny')
  add(t('逐次确认','Ask each time'),'ask',request.mode!=='ask')
  add(t('始终允许读写','Always allow'),'full',request.mode==='ask')
 }else{
  add(t('拒绝','Deny'),'deny')
  add(t('仅这一次','Once'),'once')
  add(t('始终允许读写','Always allow'),'full',true)
 }
 box.append(heading,content,bar)
}
const recentPanel=element('details','recentPanel')
recentPanel.hidden=true
$('title').before(recentPanel)
let recentSignature
function drawRecent(m){
 const items=m.recent||[]
 recentPanel.hidden=m.key!=='home'||!items.length
 if(recentPanel.hidden){recentSignature=undefined;return}
 const signature=JSON.stringify([!!m.rows.length,items])
 if(recentSignature===signature)return
 if(!recentSignature||!m.rows.length)recentPanel.open=!m.rows.length
 recentSignature=signature
 const summary=element('summary','',t('历史对话','Recent chats'))
 summary.append(element('small','',String(items.length)))
 const list=element('div','recentList')
 for(const item of items){
  const button=element('button','recentChat')
  const date=item.at?new Date(item.at).toLocaleDateString(zh?'zh-CN':'en',{month:'short',day:'numeric'}):''
  button.append(glyph('bubble'),element('span','',item.name),element('small','',item.source||date))
  button.title=[item.name,item.cwd].filter(Boolean).join('\n')
  button.onclick=()=>item.key?post('select',{key:item.key}):post('recentChat',{id:item.id})
  list.append(button)
 }
 const more=element('button','recentAll',t('查看全部 Codex 对话','All Codex chats'))
 more.dataset.do='history'
 list.append(more)
 recentPanel.replaceChildren(summary,list)
}
function show(m){
 drawRecent(m)
 renderPermission(m.review)
 const changedTab=tabKey!==m.key
 const switched=changedTab||session!==m.id||workflow!==(m.workflow||'')
 if(switched){
  cancelReturn()
  if(tabKey)positions[tabKey]=stick?null:log.scrollTop
  session=m.id;tabKey=m.key;service=m.provider||'';workflow=m.workflow||''
  intent.hidden=!workflow;intent.value=prefs[tabKey]?.intent||'auto'
  $('pickMode').hidden=!!workflow
  $('pickModel').hidden=!!workflow
  $('sync').hidden=!!service||!!workflow
  draft.placeholder=service?t('向第三方模型提问 · Ctrl + V 粘贴图片','Ask API model · Paste images'):t('向 Codex 提问，Ctrl + V 粘贴图片','Ask Codex · Paste images')
  if(changedTab||(!draft.value&&!composing&&document.activeElement!==draft)){
   draft.value=drafts[tabKey]??(session?drafts[String(session)]:null)??''
  }
  closePicker();selection=prefs[tabKey]?.model||m.choice?.model||m.model||'';strength=prefs[tabKey]?.effort||m.choice?.effort||'';$('mode').value=prefs[tabKey]?.mode||(service&&!m.cwd?'ask':'agent')
  modelOptions();stick=positions[tabKey]==null
 }
 working=!!m.working;submitting=!!m.submitting
 renderFollow(m.follow)
 $('alert').hidden=!m.error;$('alert').textContent=m.error||''
 external=m.external;$('title').hidden=!m.rows.length;$('title').textContent=m.name;$('title').title=m.name
 $('folder').querySelector('span').textContent=m.cwd.split(/[\\/]/).pop()||t('打开目录','Open folder')
 $('folder').title=m.cwd;$('sync').classList.toggle('on',m.following)
 $('sync').querySelector('span').textContent=m.following?'Codex':t('同步','Sync')
 $('pickWorkflow').querySelector('span').textContent=workflow?(m.workflowInfo?.name||m.name):t('协作','Team')
 updateFlowTip(m.workflowInfo)
 $('pickWorkflow').classList.toggle('chosen',!!workflow)
 document.body.classList.toggle('workflow',!!workflow)
 intent.disabled=working||submitting
 for(const b of projectButtons){
  b.hidden=!m.cwd||(['projectAudit','projectVisual'].includes(b.dataset.do)&&(!service||!!workflow))
  b.disabled=working||submitting
 }
 readsButton.hidden=!!service&&!workflow
 readsButton.lastElementChild.textContent=workflow?t('工作流读写权限…','Workflow permissions…'):t('Codex 项目授权…','Codex project permissions…')
 if(workflow)draft.placeholder=t('输入团队任务，可附项目文本文件…','Team task · Attach a project text file…')
 const clip=document.querySelector('.tools [data-do=attach]')
 clip.title=workflow?t('选择一个项目文本文件，供本次协作模型按权限读取','Share one project text file for this task'):labels.attach
 clip.setAttribute('aria-label',clip.title)
 const prev=log.scrollTop;visibleRows=m.rows;notice?.remove();notice=null;if(switched){observer.disconnect();if($('lightbox').open)$('lightbox').close()}
 if(!m.rows.length)log.replaceChildren()
 if(!m.rows.length&&recentPanel.hidden){
  const block=element('div','empty'),i=element('i','');icon(i,'mark')
  const btn=element('button','',labels.history);btn.dataset.do='history'
  const text=element('span','cwd',m.cwd||t('发送前请选择项目目录','Choose a folder before sending'))
  text.title=m.cwd
  block.append(i,element('b','',m.name),text,btn);log.append(block)
 }
 if(m.rows.length)renderRows(m.rows,switched);files(m.attached)
 planActions(m)
 updateTurns();syncTurns()
 if(workflow)workflowProgress(m.rows)
 if(!stick)log.scrollTop=switched?positions[tabKey]:prev
 const liveTools=service&&!workflow&&working&&m.rows.findLast(r=>r.type==='tool'||r.text)?.type==='tool'
 status(liveTools?'':workflow&&working&&m.rows.at(-1)?.state==='complete'?t('正在整理交付结果…','Preparing deliverables…'):workflow&&working&&m.rows.at(-1)?.type==='teamOutput'?'':workflow&&submitting?t('正在准备工作流…','Preparing workflow…'):external?t('Codex 桌面端正在处理…','Codex desktop is working…'):working?t('正在生成…','Working…'):submitting?t('正在连接 Codex…','Connecting to Codex…'):'')
 change();scroll();rememberReadingPoint();if(m.focus&&!pasteTray.contains(document.activeElement)&&document.activeElement!==draft)draft.focus({preventScroll:true})
}

const submittedDrafts=new Map(),acceptedCards=new Map()
function selectPlanMode(value){
 $('mode').value=value
 syncPicker();remember();update()
}
function planActions(m){
 const item=m.rows.at(-1)
 const ready=!m.working&&!m.submitting&&!m.external&&!m.error&&!m.workflow&&!item?.partial&&item?.text&&(item.type==='plan'||m.provider&&item.taskMode==='plan')
 const host=ready&&log.lastElementChild
 const previous=log.querySelector('.planActions')
 if(previous&&previous.parentElement===host)return
 previous?.remove()
 if(!host)return
 host.classList.add('proposal')
 const actions=element('div','planActions')
 const revise=element('button','',t('调整计划','Refine plan'))
 revise.onclick=()=>{selectPlanMode('plan');draft.focus({preventScroll:true})}
 const implement=element('button','',t('实施计划','Implement plan'))
 implement.onclick=()=>{
  if(working||submitting||composing||pendingPaste())return
  if(hasText()||attachments.length){
   $('alert').textContent=t('请先发送或清空当前草稿和附件。','Send or clear the current draft and attachments first.')
   $('alert').hidden=false;draft.focus();return
  }
  selectPlanMode('agent')
  draft.value=t('请按上一份计划实施修改，保留无关改动，并验证结果。','Implement the preceding plan, preserve unrelated changes and verify the result.')
  change();send(item.itemId)
 }
 actions.append(revise,implement)
 host.append(actions)
}
function send(approvedPlan){
 if(working){post('stop');return}
 if(!workflow&&!submitting&&/^\/plan(?:\s|$)/i.test(draft.value)){
  draft.value=draft.value.replace(/^\/plan\s*/i,'')
  selectPlanMode('plan');change()
  if(!hasText()&&!attachments.length){draft.focus();return}
 }
 if($('send').disabled)return
 submittedDrafts.set(tabKey,outgoing())
 submitting=true;$('alert').hidden=true;status(workflow?t('正在准备工作流…','Preparing workflow…'):t('正在连接 Codex…','Connecting to Codex…'));update()
 post('send',{id:session,intent:intent.value,text:outgoing(),model:$('model').value,effort:strength,planning:!workflow&&$('mode').value==='plan',approvedPlan,readOnly:$('mode').value!=='agent'})
}
window.addEventListener('message',({data:m})=>{
 if(m.kind==='floatState'){
  drafts[m.key]=m.draft||''
  if(m.pref)prefs[m.key]=m.pref
  positions[m.key]=m.position
  if(m.sent!==undefined)submittedDrafts.set(m.key,m.sent);else submittedDrafts.delete(m.key)
  api.setState({drafts,prefs})
  if(m.standalone&&!standalone){
   standalone=true;document.body.classList.add('detached')
   const dock=element('button','returnChat')
   dock.append(glyph('panel'),element('span','',t('移回侧栏','Move to sidebar')))
   dock.onclick=()=>post('dock')
   $('tabs').replaceChildren(dock)
  }
  return
 }
 if(m.kind==='chatPalette'){setPalette(m.value);return}
 if(m.kind==='imageData'){
  inflight.delete(m.ref);cached.set(m.ref,m.src)
  if(cached.size>24)cached.delete(cached.keys().next().value)
  for(const img of document.querySelectorAll('img[data-ref]'))if(img.dataset.ref===m.ref)applyImage(img,m.src)
  return
 }
 if(m.kind==='codeMatch'){
  if(m.match&&m.key===tabKey&&pastedRange(codePastes.get(m.token)))post('commitCode',{token:m.token})
  else{
   const item=codePastes.get(m.token)
   if(pastedRange(item)&&longPaste(item.text)){
    draft.setRangeText('',item.prefix.length,item.prefix.length+item.text.length,'preserve')
    addPaste(item.text)
   }
   finishProbe(m.token)
  }
  return
 }
 if(m.kind==='codeAdded'){
  const item=codePastes.get(m.token)
  if(item&&m.key!==tabKey&&drafts[m.key]?.startsWith(item.prefix+item.text)){
   drafts[m.key]=item.prefix+drafts[m.key].slice(item.prefix.length+item.text.length)
   remember()
  }
  if(m.key===tabKey){
   if(pastedRange(item))draft.setRangeText('',item.prefix.length,item.prefix.length+item.text.length,'preserve')
   files(m.items);change()
   const chip=$('files').children[m.items.findIndex(x=>x.code?.id===m.id)]
   if(chip&&!reducedMotion.matches)chip.animate([{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'})
  }
  finishProbe(m.token);return
 }
 if(m.kind==='pasteDone'){finishProbe(m.token);return}
 if(m.kind==='moveDraft'){
  if(m.from===tabKey&&['ask','plan'].includes($('mode').value))prefs[m.to]={mode:$('mode').value}
  if(prefs[m.from]?.pastes){
   ;(prefs[m.to]??={}).pastes=prefs[m.from].pastes
   delete prefs[m.from].pastes
  }
  drafts[m.to]=m.from===tabKey?draft.value:(drafts[m.from]||'')
  delete drafts[m.from];if(tabKey===m.from){draft.value='';renderPastes()}
  remember();return
 }
 if(m.kind==='restoreDraft'){
  const old=acceptedCards.get(m.key)
  if(old&&[old.value,...old.parts].filter(Boolean).join('\n\n')===m.text){
   acceptedCards.delete(m.key)
   const pref=prefs[m.key]??={}
   pref.pastes=[...old.parts,...pasted(m.key)]
   m={...m,text:old.value}
  }
  if(m.key===tabKey){
   // Keep the selection relative to the new draft when a failed request returns.
   const prefix=m.text+(m.text&&draft.value?'\n':'')
   draft.setRangeText(prefix,0,0,'preserve')
   drafts[m.key]=draft.value
   change()
  }else drafts[m.key]=[m.text,drafts[m.key]].filter(Boolean).join('\n')
  remember();return
 }
 if(m.kind==='tabs'){drawTabs(m);return}
 if(m.kind==='preferences'&&m.key===tabKey){selection=m.model;strength=m.effort||'';$('mode').value=m.mode;modelOptions();remember();return}
 if(m.kind==='session'){show(m);if(standalone)remember();return}
 if(m.kind==='accepted'){
  const sent=submittedDrafts.get(m.key)
  submittedDrafts.delete(m.key)
  const active=m.key===tabKey
  const text=active?draft.value:drafts[m.key]
  // Only clear the submitted snapshot. A late acknowledgement can arrive mid-IME.
  if(sent!==undefined&&outgoing(m.key,text||'')===sent&&!(active&&composing)){
   if(pasted(m.key).length)acceptedCards.set(m.key,{value:text,parts:pasted(m.key)})
   else acceptedCards.delete(m.key)
   if(prefs[m.key])delete prefs[m.key].pastes
   delete drafts[m.key]
   if(active){draft.value='';stick=true;change()}
  }else if(text)post('dirty',{key:m.key,value:true})
  if(active&&follow?.turn&&text!==sent&&draft.value)change()
  remember();return
 }
 if(m.kind==='removed'){acceptedCards.delete(m.key);submittedDrafts.delete(m.key);delete drafts[m.key];delete prefs[m.key];delete positions[m.key];api.setState({drafts,prefs});return}
 if(m.key&&m.key!==tabKey)return
 if(m.kind==='workflowInfo'){updateFlowTip(m.info);if(m.info)flowButton.querySelector('span').textContent=m.info.name;return}
 if(m.kind==='commandDetail'){commandDetail(m);return}
 if(m.kind==='models'){models=m.models;modelOptions();update()}
 if(m.kind==='attachments'){$('alert').hidden=true;files(m.items);draft.focus();scroll()}
 if(m.kind==='failure'){submittedDrafts.delete(tabKey);status('');$('alert').textContent=m.text;$('alert').hidden=false;submitting=false;update()}
 if(m.kind==='delta'||m.kind==='item')stream(m)
 if(m.kind==='retry'){submittedDrafts.delete(tabKey);working=submitting=false;status('');update()}
})
$('model').onchange=()=>{selection=$('model').value;remember()};$('mode').onchange=remember
draft.oninput=change
// Windows IMEs can emit Enter with isComposing=false while choosing a candidate.
let composing=false
const imeKey=e=>composing||e.isComposing||e.keyCode===229
draft.addEventListener('compositionstart',()=>{composing=true})
draft.addEventListener('compositionend',()=>{composing=false})
draft.addEventListener('blur',()=>{composing=false})
draft.onkeydown=e=>{
 if(imeKey(e))return
 if(e.key==='Enter'&&!e.shiftKey&&working&&follow?.turn){
  e.preventDefault()
  if(!e.repeat)sendFollow()
  return
 }
 if(e.key==='Enter'&&!e.shiftKey&&!working&&!submitting){
  e.preventDefault()
  if(!e.repeat)send()
 }
}
$('send').addEventListener('mousedown',e=>{
 if(e.button===0&&document.activeElement===draft)e.preventDefault()
})
$('composer').addEventListener('click',e=>{
 if(e.target.matches('#composer,.tools,#files'))draft.focus({preventScroll:true})
})
document.onclick=e=>{
 const b=e.target.closest('[data-do]'),k=b?.dataset.do
 $('menu').hidden=k==='more'?!$('menu').hidden:true
 if(!k||k==='more')return
 if(k==='down'){returnToLatest();return}
 if(k==='send'){if(!composing){draft.focus({preventScroll:true});send()}return}
 $('alert').hidden=true;post(k,k.startsWith('project')?{model:$('model').value}:{})
}
document.onkeydown=e=>{if(imeKey(e))return;if(e.ctrlKey&&!e.shiftKey&&e.key.toLowerCase()==='l'){e.preventDefault();post('close');return}if(e.altKey&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){e.preventDefault();const active=$('tabs').querySelector('.current');(e.key==='ArrowLeft'?active?.previousElementSibling:active?.nextElementSibling)?.querySelector('.name')?.click();return}if(e.key==='Escape')$('menu').hidden=true;if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='l'){e.preventDefault();post('new')}}
let strength='',opened=''
const levelsText={none:'关闭',minimal:'极低',low:'低',medium:'中',high:'高',xhigh:'超高',max:'最大',ultra:'极致',persistent:'持续'}
const levelName=x=>zh?(levelsText[x]||x):x?x.charAt(0).toUpperCase()+x.slice(1):''
const picker=$('picker'),choices=$('choices'),slider=$('effort'),current=$('currentModel')
const selectedModel=()=>models.find(x=>x.id===$('model').value)
const levels=()=>selectedModel()?.levels||[]
const modeTitle=()=>$('mode').value==='plan'?'Plan':$('mode').value==='ask'?t('只读','Ask'):'Agent'
slider.setAttribute('aria-label',t('推理强度','Reasoning effort'))
const scaleTrack=slider.parentElement
let effortPointer=null
slider.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return
 effortPointer={id:e.pointerId,x:e.clientX}
 slider.setPointerCapture(e.pointerId)
})
slider.addEventListener('pointermove',e=>{
 if(e.pointerId!==effortPointer?.id)return
 if(!scaleTrack.classList.contains('dragging')&&Math.abs(e.clientX-effortPointer.x)<3)return
 const rect=$('dots').getBoundingClientRect()
 if(!rect.width)return
 scaleTrack.classList.add('dragging')
 scaleTrack.style.setProperty('--pct',Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))*100+'%')
})
function settleEffort(e){
 if(!effortPointer||e.pointerId!=null&&e.pointerId!==effortPointer.id)return
 effortPointer=null
 scaleTrack.classList.remove('dragging')
 paintLevel()
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])slider.addEventListener(event,settleEffort)
window.addEventListener('blur',settleEffort)
function paintLevel(){
 const all=levels(),label=service?'API':levelName(strength)
 const n=Math.max(0,all.indexOf(strength))
 slider.value=String(n)
 const pct=all.length>1?n/(all.length-1)*100:0
 if(!scaleTrack.classList.contains('dragging'))scaleTrack.style.setProperty('--pct',pct+'%')
 slider.setAttribute('aria-valuetext',label||'—')
 $('pickModel').querySelector('small').textContent=current.querySelector('small').textContent=label
 const name=$('model').selectedOptions[0]?.text||'Codex'
 $('pickModel').title=[name,label].filter(Boolean).join(' · ')
 current.title=t('切换模型','Switch model')
}
function syncPicker(){
 const info=selectedModel(),all=levels()
 $('pickModel').dataset.source=info?.provider?'api':'codex'
 enableEdits.hidden=!service||!!workflow||working||submitting||$('mode').value!=='ask'||!hasText()
 if(service&&!workflow)draft.placeholder=info?.desc?t('发送至 ','Send to ')+info.desc+($('mode').value==='agent'?t(' · 可修改项目',' · Project editing'):t(' · 只读对话',' · Chat only')):t('请选择已启用模型','Select an enabled model')
 if(!service&&!workflow)draft.placeholder=t('向 Codex 提问，Ctrl + V 粘贴图片','Ask Codex · Paste images')
 const planning=$('mode').value==='plan'
 $('pickMode').classList.toggle('planning',planning)
 if(planning&&!workflow)draft.placeholder=(info?.desc&&service?info.desc+' · ':'')+t('描述目标或调整计划，暂不修改文件','Describe your goal or refine the plan. No edits.')
 if(!all.includes(strength))strength=all.includes(info?.standard)?info.standard:all[0]||''
 const name=$('model').selectedOptions[0]?.text||'Codex'
 $('pickModel').querySelector('span').textContent=current.querySelector('b').textContent=name
 $('pickMode').querySelector('span').textContent=modeTitle()
 $('pickMode').title=$('mode').title
 $('levels').hidden=all.length<2
 slider.max=String(Math.max(0,all.length-1))
 const ends=$('levels').querySelector('.ends')
 ends.firstChild.textContent=levelName(all[0]||'')
 ends.lastChild.textContent=levelName(all.at(-1)||'')
 $('dots').replaceChildren(...all.map((_,i)=>{
  const dot=element('i')
  dot.style.setProperty('--at',i/Math.max(1,all.length-1)*100+'%')
  return dot
 }))
 paintLevel()
 if(opened)drawChoices()
}
function closePicker(){
 opened='';picker.hidden=true
 for(const b of [$('pickMode'),$('pickModel')])b.setAttribute('aria-expanded','false')
}
function drawChoices(){
 const mode=opened==='mode'
 const opts=mode?[{id:'agent',label:'Agent',desc:service?t('依授权读写项目、运行命令','Edit files and run commands with permissions'):t('可编辑项目','Edit project files')},{id:'plan',label:'Plan',desc:t('先规划，确认后实施','Plan before editing')},{id:'ask',label:t('只读','Ask'),desc:t('仅分析与回答','Read and explain')}]:models
 choices.replaceChildren()
 let group
 for(const opt of opts){
  const source=opt.provider||'codex'
  if(!mode&&source!==group&&opts.some(x=>x.provider)){
   group=source
   choices.append(element('div','modelGroup',opt.provider?'API · '+opt.desc+' · '+opt.provider.slice(0,5):'Codex'))
  }
  const row=element('button','option'),on=opt.id===$(opened).value
  row.type='button';row.setAttribute('role','option');row.setAttribute('aria-selected',String(on))
  row.append(element('span','',opt.label))
  if(opt.desc&&!opt.provider)row.append(element('small','',opt.desc))
  if(on){const mark=element('i');icon(mark,'tick');row.append(mark)}
  row.onclick=()=>{
   if(!mode&&(opt.provider||'')!==service){
    closePicker();post('switchService',{model:opt.id});return
   }
   if(!mode&&$('model').value!==opt.id){strength='';selection=opt.id}
   $(opened).value=opt.id;syncPicker();remember()
   if(mode){closePicker();$('pickMode').focus()}
   else{toggleList(false);if(!$('levels').hidden)slider.focus();else current.focus()}
  }
  choices.append(row)
 }
}
function toggleList(visible){
 choices.hidden=!visible;current.setAttribute('aria-expanded',String(visible))
 if(visible)choices.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'})
}
function openPicker(key){
 if(key==='model')post('refreshModels')
 if(opened===key)return closePicker()
 closePicker();opened=key
 const mode=key==='mode',trigger=$(mode?'pickMode':'pickModel')
 trigger.setAttribute('aria-expanded','true')
 picker.hidden=false;picker.classList.toggle('modeOnly',mode)
 picker.setAttribute('aria-label',mode?t('权限模式','Mode'):t('模型与推理强度','Model and effort'))
 current.hidden=mode;syncPicker();$('levels').hidden=mode||levels().length<2
 toggleList(mode||levels().length<2||models.some(x=>x.provider))
 if(mode)choices.querySelector('[aria-selected=true]')?.focus()
 else if(!$('levels').hidden)slider.focus()
 else current.focus()
}
$('pickMode').onclick=()=>openPicker('mode')
$('pickModel').onclick=()=>openPicker('model')
current.onclick=()=>{toggleList(choices.hidden);if(!choices.hidden)choices.querySelector('[aria-selected=true]')?.focus()}
slider.oninput=()=>{strength=levels()[Number(slider.value)];selection=$('model').value;paintLevel();remember()}
picker.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();const b=$(opened==='mode'?'pickMode':'pickModel');closePicker();b.focus();return}
 if(!choices.contains(e.target)||!['ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault()
 const items=[...choices.querySelectorAll('.option')],i=items.indexOf(e.target)
 items[(i+items.length+(e.key==='ArrowUp'?-1:1))%items.length]?.focus()
})
for(const action of ['pointerdown','focusin'])document.addEventListener(action,e=>{
 if(opened&&!picker.contains(e.target)&&!e.target.closest('.pick'))closePicker()
})
window.addEventListener('blur',closePicker)

status(t('正在连接 Codex…','Connecting to Codex…'));post('ready',{width:innerWidth})
