const api=acquireVsCodeApi(),$=id=>document.getElementById(id),log=$('log'),draft=$('draft'),zh=document.documentElement.lang==='zh'
const t=(a,b)=>zh?a:b,post=(kind,data={})=>api.postMessage({kind,key:tabKey,...data})
const icons={
pin:'M14 3l7 7-3 1-4 4-1 4-8-8 4-1 4-4zM9 15l-6 6',
mark:'M9 5 2 12l7 7M15 5l7 7-7 7M14 3l-4 18',external:'M6 18 18 6M7 6h11v11',tick:'m5 12 5 5L20 7',
gear:'M9.3 4.9 10.2 2h3.6l.9 2.9 2.1 1.2 2.9-.6 1.8 3.1-2 2.3v2.2l2 2.3-1.8 3.1-2.9-.6-2.1 1.2-.9 2.9h-3.6l-.9-2.9-2.1-1.2-2.9.6-1.8-3.1 2-2.3v-2.2l-2-2.3 1.8-3.1 2.9.6zM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
bubble:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',x:'M6 6l12 12M6 18 18 6',plus:'M12 3v18M3 12h18',history:'M3.3 9a9 9 0 1 1 .2 7M3 4v5h5M12 7v5l4 2',dots:'M4 12h1m6 0h1m6 0h1',panel:'M3 4h18v16H3ZM15 4v16',chev:'m6 9 6 6 6-6',agent:'M12 12c-3-5-5-7-8-5s-3 8 0 10 6 0 8-5 5-7 8-5 3 8 0 10-6 0-8-5Z',clip:'M8 13 16 5a4 4 0 0 1 6 6L11 22a6 6 0 0 1-8-8L15 2M7 14a2.5 2.5 0 0 0 4 3l7-7',send:'M12 20V4m-7 7 7-7 7 7',stop:'M6 6h12v12H6Z',down:'M12 4v16m-7-7 7 7 7-7',sync:'M4 10a8 8 0 0 1 14-4l2 3m0-5v5h-5M20 14a8 8 0 0 1-14 4l-2-3m0 5v-5h5',folder:'M3 5h7l2 3h9v11H3z',at:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0m0-4v6c0 4 5 2 5-2a9 9 0 1 0-4 7',copy:'M8 8h12v13H8zM4 16H3V3h12v1',back:'M10 6 4 12l6 6M5 12h10a5 5 0 0 1 0 10',fork:'M12 21v-8l7-7m-7 7L5 6m0 5V5h6m2 0h6v6'}
const labels={desktop:t('在 Codex 桌面端打开','Open in Codex desktop'),settings:t('对话设置','Chat settings'),new:t('新建对话','New chat')+' (Ctrl+Shift+L)',history:t('对话历史','History'),more:t('更多操作','More'),close:t('关闭侧栏','Close sidebar'),folder:t('打开对话目录','Open chat folder'),sync:t('跟随 Codex 桌面窗口','Follow Codex desktop'),review:t('查看源代码管理','Source control'),attach:t('添加文件或图片','Attach files or images'),context:t('添加编辑器选区','Add editor selection'),send:t('发送','Send'),stop:t('停止','Stop'),copy:t('复制','Copy'),back:t('引用到输入框','Reuse message'),down:t('跳至最新消息','Scroll to bottom')}
function icon(el,key){el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg>'}
function title(el,key){el.title=labels[key];el.setAttribute('aria-label',labels[key])}
document.querySelectorAll('[data-i]').forEach(e=>icon(e,e.dataset.i))
document.querySelectorAll('[data-do]').forEach(e=>{title(e,e.dataset.do);if(e.closest('#menu'))e.querySelector('span').textContent=e.title})
$('review').textContent=t('审查','Review')
$('mode').title=t('Agent 可编辑项目，Ask 只读','Agent can edit, Ask is read-only')
$('model').title=t('选择 Codex 模型','Choose Codex model')
draft.placeholder=t('向 Codex 提问，Ctrl + V 粘贴图片','Ask Codex · Ctrl + V to paste an image')
let session,submitting=false,working=false,external=false,models=[],selection='',liveId,liveNode,notice,stick=true
let tabKey
const state=api.getState()||{},drafts=state.drafts||{},prefs=state.prefs||{},positions={}
function remember(){
 if(tabKey)prefs[tabKey]={model:selection,mode:$('mode').value}
 api.setState({drafts,prefs})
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
function markdown(e,text){
 const html=marked.parse(text||'',{breaks:false,gfm:true})
 e.innerHTML=DOMPurify.sanitize(html,{ALLOWED_TAGS:['p','br','a','strong','em','code','pre','table','tr','td','th','thead','tbody','blockquote','h1','h2','h3','h4','ul','ol','li','del','hr'],ALLOWED_ATTR:['href','class'],ALLOWED_URI_REGEXP:/^https?:\/\//i})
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
function files(items){
 attachments=items||[]
 $('files').replaceChildren()
 attachments.forEach((f,index)=>{
  const name=typeof f==='string'?f:f.name,box=element('div',f.preview?'attachment photo':'attachment')
  if(f.preview)box.append(thumbnail(f.preview,true))
  else box.append(element('span','',name))
  const close=action('x',()=>post('remove',{index}))
  close.title=t('移除','Remove')+' '+name;close.setAttribute('aria-label',close.title)
  box.append(close);$('files').append(box)
 })
 update()
}
async function pasteImages(files,key){
 if(!files.length||!key)return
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
document.addEventListener('paste',e=>{
 clearTimeout(pasteTimer)
 const pics=imageFiles(e.clipboardData)
 if(pics.length){
  e.preventDefault();e.stopPropagation()
  if(!submitting){draft.focus();pasteImages(pics,tabKey)}
 }else if(!e.clipboardData?.types?.length&&document.activeElement===draft&&e.isTrusted)readClipboard(tabKey)
},true)
draft.addEventListener('keydown',e=>{
 if(e.isTrusted&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='v'&&!e.altKey&&!e.shiftKey&&!submitting){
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
function steps(group){
 const first=group[0],key=tabKey+'-'+first.itemId
 const d=element('details','steps'),s=element('summary',''),active=group.some(x=>x.state==='inProgress'),errors=group.filter(x=>['failed','declined'].includes(x.state))
 d.open=expanded.has(key);d.ontoggle=()=>{if(d.isConnected)d.open?expanded.add(key):expanded.delete(key)}
 const label=active?t('正在处理','Working'):t('已执行','Completed')
 s.append(element('span','',label+' '+group.length+t(' 个步骤',' steps')))
 if(errors.length)s.append(element('small','',errors.length+t(' 项未完成',' incomplete')))
 d.append(s)
 for(const step of group){
  const line=element('div','task'),run=step.state==='inProgress',bad=['failed','declined'].includes(step.state)
  line.append(element('span',run?'pending':bad?'bad':'ok',run?'⋯':bad?'!':'✓'),element('span','',toolName(step)))
  if(step.ms!=null)line.append(element('small','',(step.ms/1000).toFixed(1)+'s'))
  d.append(line)
 }
 return d
}
function row(r){
 const e=element('div',r.type)
 if(r.type==='user'||r.type==='generated'){
  if(r.images?.length){
   const list=element('div','pictures')
   for(const img of r.images)list.append(thumbnail(img))
   e.append(list)
  }
  if(r.mentions?.length)e.append(element('div','mentions',r.mentions.join(' · ')))
  if(r.text){
   const message=element('div','userText',r.text)
   e.append(message)
   const bar=element('div','actions');bar.append(copyButton(r.text),action('back',()=>{draft.value=r.text;change();draft.focus()}));e.append(bar)
  }
 }else if(['answer','note','plan'].includes(r.type)){
  if(r.type==='plan')e.append(element('strong','',t('计划','Plan')))
  const body=element('div','prose');markdown(body,r.text||'');e.append(body)
  if(r.images?.length){
   const pics=element('div','pictures')
   for(const image of r.images)pics.append(thumbnail(image))
   e.append(pics)
  }
  if(r.type==='answer'&&r.text){
   const bar=element('div','actions')
   bar.append(copyButton(r.text),action('back',()=>{draft.value='> '+r.text.replaceAll('\n','\n> ')+'\n';change();draft.focus()}));e.append(bar)
  }
 }else if(r.type==='checklist'){
  if(r.text)e.append(element('div','',r.text))
  for(const step of r.plan)e.append(element('div','task',(step.status==='completed'?'✓ ':step.status==='inProgress'?'◉ ':'○ ')+step.step))
 }else e.textContent=r.text
 return e
}
function renderRows(rows,switched=false){
 const parts=[]
 for(const r of rows){
  if(r.type==='tool'&&parts.at(-1)?.[0].type==='tool')parts.at(-1).push(r)
  else if(r.type==='tool'||r.text||r.images?.length||r.mentions?.length||r.plan)parts.push([r])
 }
 if(switched||previousKey!==tabKey||log.querySelector('.empty')){log.replaceChildren();previousKey=tabKey}
 notice?.remove()
 let index=0
 for(const group of parts){
  const data=JSON.stringify(group),old=log.children[index++]
  if(old?.snapshot===data)continue
  const fresh=group[0].type==='tool'?steps(group):row(group[0])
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
  const last=visibleRows.at(-1)
  status(last?.type==='tool'?t('正在处理…','Working…'):last?.text?'':t('正在思考…','Thinking…'))
  scroll()
 })
}

function scroll(){if(stick){log.scrollTop=log.scrollHeight;$('down').hidden=true}}
log.onscroll=()=>{stick=log.scrollHeight-log.scrollTop-log.clientHeight<72;$('down').hidden=stick}
function status(text){
 notice?.remove();notice=null
 if(text){notice=element('div','live',text);log.append(notice)}
 scroll()
}
function update(){
 $('send').disabled=!working&&((!draft.value.trim()&&!attachments.length)||pendingPaste()||submitting||external||session===undefined)
 icon($('send'),working?'stop':'send');title($('send'),working?'stop':'send')
 $('mode').disabled=$('model').disabled=working||submitting
 draft.readOnly=submitting;$('send').classList.toggle('working',working)
}
function change(){
 draft.style.height='auto';draft.style.height=Math.min(draft.scrollHeight,innerHeight*.31)+'px'
 $('down').style.bottom=(document.querySelector('footer').offsetHeight+8)+'px';if(tabKey)drafts[tabKey]=draft.value;remember();post('dirty',{value:!!draft.value});update()
}
function modelOptions(){
 const list=[...models]
 if(selection&&!list.some(x=>x.id===selection))list.unshift({id:selection,label:selection})
 $('model').replaceChildren(...(list.length?list:[{label:'Codex',id:''}]).map(x=>new Option(x.label,x.id)))
 if(selection)$('model').value=selection
}
function drawTabs(m){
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
  icon(badge,home?'pin':'bubble')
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
function show(m){
 const switched=tabKey!==m.key||session!==m.id
 if(switched){
  if(tabKey)positions[tabKey]=stick?null:log.scrollTop
  session=m.id;tabKey=m.key
  draft.value=drafts[tabKey]??(session?drafts[String(session)]:null)??''
  selection=prefs[tabKey]?.model||m.model||'';$('mode').value=prefs[tabKey]?.mode||'agent'
  modelOptions();stick=positions[tabKey]==null
 }
 working=!!m.working;submitting=!!m.submitting
 $('alert').hidden=!m.error;$('alert').textContent=m.error||''
 external=m.external;$('title').hidden=!m.rows.length;$('title').textContent=m.name;$('title').title=m.name
 $('folder').querySelector('span').textContent=m.cwd.split(/[\\/]/).pop()||t('打开目录','Open folder')
 $('folder').title=m.cwd;$('sync').classList.toggle('on',m.following)
 $('sync').querySelector('span').textContent=m.following?'Codex':t('同步','Sync')
 const prev=log.scrollTop;visibleRows=m.rows;notice?.remove();notice=null;if(switched){observer.disconnect();if($('lightbox').open)$('lightbox').close()}
 if(!m.rows.length)log.replaceChildren()
 if(!m.rows.length){
  const block=element('div','empty'),i=element('i','');icon(i,'mark')
  const btn=element('button','',labels.history);btn.dataset.do='history'
  const text=element('span','cwd',m.cwd||t('发送前请选择项目目录','Choose a folder before sending'))
  text.title=m.cwd
  block.append(i,element('b','',m.name),text,btn);log.append(block)
 }
 if(m.rows.length)renderRows(m.rows,switched);files(m.attached)
 if(!stick)log.scrollTop=switched?positions[tabKey]:prev
 status(external?t('Codex 桌面端正在处理…','Codex desktop is working…'):working?t('正在生成…','Working…'):submitting?t('正在连接 Codex…','Connecting to Codex…'):'')
 change();scroll();if(m.focus)draft.focus()
}

function send(){
 if(working){post('stop');return}
 if($('send').disabled)return
 submitting=true;$('alert').hidden=true;status(t('正在连接 Codex…','Connecting to Codex…'));update()
 post('send',{id:session,text:draft.value,model:$('model').value,readOnly:$('mode').value==='ask'})
}
window.addEventListener('message',({data:m})=>{
 if(m.kind==='imageData'){
  inflight.delete(m.ref);cached.set(m.ref,m.src)
  if(cached.size>24)cached.delete(cached.keys().next().value)
  for(const img of document.querySelectorAll('img[data-ref]'))if(img.dataset.ref===m.ref)applyImage(img,m.src)
  return
 }
 if(m.kind==='pasteDone'){requests.delete(m.token);update();return}
 if(m.kind==='tabs'){drawTabs(m);return}
 if(m.kind==='session'){show(m);return}
 if(m.kind==='accepted'){
  delete drafts[m.key];if(m.key===tabKey){draft.value='';stick=true}
  remember();return
 }
 if(m.kind==='removed'){delete drafts[m.key];delete prefs[m.key];delete positions[m.key];api.setState({drafts,prefs});return}
 if(m.key&&m.key!==tabKey)return
 if(m.kind==='models'){models=m.models;modelOptions()}
 if(m.kind==='attachments'){$('alert').hidden=true;files(m.items);draft.focus();scroll()}
 if(m.kind==='failure'){status('');$('alert').textContent=m.text;$('alert').hidden=false;submitting=false;update()}
 if(m.kind==='delta'||m.kind==='item')stream(m)
 if(m.kind==='retry'){working=submitting=false;status('');update()}
})
$('model').onchange=()=>{selection=$('model').value;remember()};$('mode').onchange=remember
draft.oninput=change
draft.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!working){e.preventDefault();send()}}
document.onclick=e=>{
 const b=e.target.closest('[data-do]'),k=b?.dataset.do
 $('menu').hidden=k==='more'?!$('menu').hidden:true
 if(!k||k==='more')return
 if(k==='down'){stick=true;scroll();return}
 if(k==='send'){send();return}
 $('alert').hidden=true;post(k)
}
document.onkeydown=e=>{if(e.ctrlKey&&!e.shiftKey&&e.key.toLowerCase()==='l'){e.preventDefault();post('close');return}if(e.altKey&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){e.preventDefault();const active=$('tabs').querySelector('.current');(e.key==='ArrowLeft'?active?.previousElementSibling:active?.nextElementSibling)?.querySelector('.name')?.click();return}if(e.key==='Escape')$('menu').hidden=true;if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='l'){e.preventDefault();post('new')}}
status(t('正在连接 Codex…','Connecting to Codex…'));post('ready',{width:innerWidth})
