// Serialized into the workbench by brand.cjs. No host secrets enter this view.
module.exports=function fingerprintUI({modal,make,t,run,actions,providers,selected}){
 const launch=make(actions,'button','cv-fp-launch',t('模型指纹','Fingerprint'))
 actions.insertBefore(launch,actions.lastElementChild)
 const view=make(modal.parentElement,'dialog','codev-provider cv-fp')
 const title=t('模型指纹检测','Model fingerprint')
 view.setAttribute('aria-label',title)
 const head=make(view,'div','cv-api-head')
 make(head,'strong','',title)
 const close=make(head,'button','cv-api-close','×')
 close.setAttribute('aria-label',t('关闭','Close'))
 const body=make(view,'div','fp-scroll')
 const meta=make(body,'details','fp-bank')
 const summary=make(meta,'summary','')
 const bank=make(meta,'div','')
 const modes=make(body,'div','fp-modes')
 const api=make(modes,'button','',t('接口采样','API samples'))
 const manual=make(modes,'button','',t('手动检测','Manual'))
 const fields=make(body,'fieldset','')
 const model=make(fields,'select','')
 model.setAttribute('aria-label',t('已启用模型','Enabled models'))
 const note=make(fields,'p','fp-note')
 const samples=make(fields,'div','fp-samples')
 const status=make(body,'div','fp-status')
 status.setAttribute('role','status')
 const result=make(body,'section','fp-output')
 const footer=make(view,'div','cv-api-actions')
 const reset=make(footer,'button','',t('换一组','New prompts'))
 const start=make(footer,'button','cv-api-save')
 const session=()=>crypto.getRandomValues(new Uint32Array(4)).join('-')
 let id,rows=[],options=[],auto=true,busy=false
 async function call(action,data={}){
  const r=await run('codev.providerRequest',{kind:'apiFingerprint',action,session:id,...data})
  if(r?.error||!r?.providers)throw Error(r?.error||t('检测服务不可用','Detector unavailable'))
  return r.providers
 }
 function clear(){result.replaceChildren();status.textContent=''}
 function controls(){
  api.disabled=busy||!options.length;manual.disabled=busy
  api.setAttribute('aria-pressed',String(auto));manual.setAttribute('aria-pressed',String(!auto))
  fields.disabled=busy;reset.disabled=busy
  model.hidden=!auto
  api.title=options.length?'':t('请先保存并启用 API 模型','Save and enable an API model first')
  note.textContent=auto?t('向所选接口发送 3 次独立数字请求，可能产生费用。不发送项目或聊天内容。','Three independent requests may incur charges. No project or chat data is sent.'):
   t('依次复制提示词，在三个新对话中分别提问，粘贴完整回复。本地计算，不调用接口。','Use each prompt in a fresh chat. Paste full replies for offline analysis.')
  for(const r of rows){r.box.hidden=auto;r.text.readOnly=auto}
  start.disabled=!busy&&(!rows.length||(!auto&&rows.some(r=>!r.text.value.trim())))
  start.textContent=busy?t('停止','Stop'):auto?t('开始采样','Start sampling'):t('分析样本','Analyze')
 }
 function show(a){
  result.replaceChildren()
  const scored=a.decision==='scored'
  const labels={scored:t('候选排名','Ranked matches'),partial:t('样本不完整，仅供参考','Partial samples · tentative ranking'),not_model:t('未发现足够的模型特征','Insufficient model-like patterns'),unscorable:t('样本不足，请检查数字数量','Insufficient samples. Check counts.')}
  status.textContent=labels[a.decision]+' · '+a.used+'/3'
  a.checks.forEach((c,i)=>{
   rows[i].progress.textContent=c.accepted?c.parsed_numbers+' / '+rows[i].expected:t('有效数字不足 · 至少 ','Too few · min ')+c.minimum_numbers
  })
  a.top.forEach((item,i)=>{
   const row=make(result,'div','fp-rank')
   make(row,'small','',String(i+1).padStart(2,'0'))
   make(row,'strong','',item.name)
   const percent=scored&&Number.isFinite(item.probability)
   make(row,'span','',percent?(item.probability*100).toFixed(1)+'%':t('得分 ','Score ')+item.score.toFixed(3))
   if(percent){const meter=make(row,'meter','');meter.max=1;meter.value=item.probability;meter.setAttribute('aria-label',item.name)}
  })
  const reported=[...new Set(rows.map(r=>r.reported).filter(Boolean))]
  if(auto&&reported.length)make(result,'div','fp-note',t('接口返回标识 · ','Reported ID · ')+reported.join(' / '))
  make(result,'div','fp-note',t('仅在本地样本库内比较。百分比为库内估计，不能证明模型身份。','Reference bank only. Percentages are estimates within the bank, not identity verification.'))
 }
 async function fresh(){
  id=session();body.scrollTop=0;const token=id
  rows=[];samples.replaceChildren();clear();controls()
  try{
   const data=await call('new')
   if(token!==id)return
   summary.textContent=t('本地样本库','Local bank')+' · '+data.models.length+t(' 个模型',' models')+' · '+data.date
   bank.textContent=data.models.join('   ·   ')
   for(const [i,p] of data.prompts.entries()){
    const item=make(samples,'div','fp-item')
    const line=make(item,'div','fp-line')
    make(line,'span','',t('样本 ','Sample ')+(i+1))
    const progress=make(line,'span','', '0 / '+p.expected_count)
    const box=make(item,'div','fp-box')
    const details=make(box,'details','')
    make(details,'summary','',t('查看提示词','Show prompt'))
    make(details,'p','',p.prompt)
    const copy=make(box,'button','',t('复制提示词','Copy prompt'))
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(p.prompt);copy.textContent=t('已复制','Copied')}catch{details.open=true}}
    const text=make(box,'textarea','')
    text.placeholder=t('粘贴完整数字回复','Paste numeric response')
    text.setAttribute('aria-label',text.placeholder+' '+(i+1));text.maxLength=16000
    text.oninput=()=>{progress.textContent=(text.value.match(/\d+/g)||[]).length+' / '+p.expected_count;clear();controls()}
    rows.push({box,text,progress,expected:p.expected_count,prompt:p.prompt})
   }
   controls()
  }catch(e){if(token===id){status.textContent=e.message;body.scrollTop=body.scrollHeight}}
 }
 function stop(){
  if(busy)call('cancel').catch(()=>{})
  id=session();busy=false;controls()
 }
 start.onclick=async()=>{
  if(busy){stop();for(const r of rows)if(!r.text.value)r.progress.textContent='0 / '+r.expected;status.textContent=t('已停止','Stopped');return}
  const token=id
  clear();busy=true;controls()
  try{
   if(auto){
    const choice=options[model.selectedIndex]
    for(const r of rows){r.text.value='';r.reported='';r.progress.textContent='0 / '+r.expected}
    for(const [i,r] of rows.entries()){
     status.textContent=t('正在采样 ','Sampling ')+(i+1)+' / 3'
     r.progress.textContent=t('请求中…','Waiting…')
     const response=await call('sample',{...choice,prompt:r.prompt})
     if(token!==id)return
     r.reported=response.reported;r.text.value=response.text
     r.progress.textContent=(response.text.match(/\d+/g)||[]).length+' / '+r.expected
    }
   }
   status.textContent=t('正在本地比对…','Analyzing locally…')
   const a=await call('score',{samples:rows.map(r=>({text:r.text.value,expected_count:r.expected}))})
   if(token===id){show(a);body.scrollTop=body.scrollHeight}
  }catch(e){if(token===id)status.textContent=e.message}
  finally{
   if(token===id){
    for(const r of rows)if(!r.text.value)r.progress.textContent='0 / '+r.expected
    busy=false;controls()
   }
  }
 }
 model.onchange=()=>{clear();for(const r of rows){r.reported='';r.text.value='';r.progress.textContent='0 / '+r.expected}}
 manual.onclick=()=>{auto=false;clear();controls()}
 api.onclick=()=>{auto=true;clear();controls()}
 reset.onclick=fresh
 launch.onclick=()=>{
  if(view.open)return
  options=[];model.replaceChildren()
  for(const p of providers())for(const name of p.models){
   if(p.disabled?.includes(name))continue
   options.push({provider:p.id,model:name})
   make(model,'option','',name+'  ·  '+p.base)
  }
  model.selectedIndex=Math.max(0,options.findIndex(o=>o.provider===selected()))
  auto=options.length>0;meta.open=false;view.showModal();fresh()
 }
 close.onclick=()=>view.close()
 view.onkeydown=e=>e.stopPropagation()
 view.onclose=()=>{stop();rows=[];samples.replaceChildren();clear();if(modal.open)launch.focus()}
 return {open:()=>launch.click(),dispose(){stop();view.remove();launch.remove()}}
}
