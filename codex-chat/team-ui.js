const api=acquireVsCodeApi(),$=id=>document.getElementById(id),t=(a,b)=>document.documentElement.lang==='zh'?a:b
const strings={heading:['多智能体协作','Agent team'],save:['保存配置','Save setup'],memoryLabel:['引用上次任务的最终结果','Use the last result'],run:['开始协作  ↗','Run team  ↗'],stop:['停止','Stop'],steps:['执行顺序','Workflow'],add:['＋ 添加 Agent','＋ Add agent'],enabledLabel:['启用','Enabled'],copy:['复制','Duplicate'],remove:['删除','Remove'],roleLabel:['角色','Role'],modelLabel:['模型 ID','Model ID'],baseLabel:['API 地址 · 兼容 OpenAI Chat Completions','API URL · OpenAI Chat Completions compatible'],key:['设置密钥','Set key'],refresh:['刷新模型','Refresh models'],chooseLabel:['选择模型','Choose model'],test:['测试连接','Test API'],taskLabel:['职责与交付要求','Instructions & deliverables'],toolsLabel:['工具插件 · 按角色授权','Tools · per-agent access'],reviewLabel:['完成本步后由我决定通过或返工','Ask me to approve or request revision'],output:['协作记录','Activity'],clear:['清除记录','Clear history']}
for(const [key,names] of Object.entries(strings))$(key).textContent=t(...names)
$('goal').placeholder=t('输入团队目标，例如：为当前选区设计重构方案，并检查边界条件…','What should this team accomplish?')
$('up').title=t('上移','Move up');$('down').title=t('下移','Move down')
let agents=[],index=0,tools=[],history=[],providers=[],models=[],loaded=false,busy=false,article,dirty=false
function syncModel(){
 const a=agents[index],pick=$('choose')
 const group=label=>{const g=document.createElement('optgroup');g.label=label;pick.append(g);return g}
 pick.replaceChildren()
 const native=group(t('Codex · 使用本机登录','Codex · Local sign-in'))
 for(const m of models)native.append(new Option(m.label,'c:'+m.id))
 if(!models.length)native.append(new Option(loaded?t('未连接 · 请检查登录','Unavailable · check login'):t('正在读取…','Loading…'),'c:'))
 let value='c:'+a.model
 if(a.source==='codex'&&a.model&&!models.some(x=>x.id===a.model))native.append(new Option(a.model+' · '+t('暂不可用','Unavailable'),value))
 for(const p of providers){
  const g=group(new URL(p.base).host+' · '+p.id.slice(0,5))
  p.models.forEach((m,i)=>{
   const hidden=p.disabled?.includes(m)
   if(!hidden||a.provider===p.id&&a.model===m)g.append(new Option(m+(hidden?t(' · 已绑定',' · Assigned'):''),p.id+':'+i))
  })
  g.append(new Option(t('＋ 此接口添加模型','＋ Add model here'),p.id+':new'))
 }
 pick.append(new Option(t('＋ 添加自定义 API','＋ Add API'),'new'))
 const provider=providers.find(x=>x.id===a.provider)
 const custom=a.source!=='codex'
 if(custom){
  const i=provider?.models.indexOf(a.model)??-1
  value=provider?provider.id+':'+(i<0?'new':i):'new'
 }
 pick.value=value

 $('refresh').hidden=custom
 $('test').textContent=custom?t('测试连接','Test API'):t('验证模型','Verify model')
 $('connection').textContent=!custom?t('使用 Codex 登录，无需 API Key','Uses Codex sign-in · no key needed'):
 provider?.has?t('共享密钥已保存','Shared key saved'):t('密钥可选 · 同一接口共用','Optional key · shared by endpoint')
}
$('choose').onchange=()=>{
 const a=agents[index],value=$('choose').value
 if(value==='new'||value.endsWith(':new')){syncModel();return openApi(value.split(':')[0]==='new'?'':value.split(':')[0],'')}
 if(value.startsWith('c:'))Object.assign(a,{source:'codex',model:value.slice(2),provider:'',base:''})
 else{
  const [id,n]=value.split(':'),p=providers.find(x=>x.id===id)
  Object.assign(a,{source:'api',provider:p?.id||'',base:p?.base||'',model:p?.models[n]||''})
 }
 changed();draw()
 if(a.source==='api'&&!a.model)$('model').focus()
}
const make=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e}
const message=(text,error=false)=>{$('notice').textContent=text;$('notice').className=error?'error':''}
const changed=()=>{resetFlow();dirty=true;api.postMessage({kind:'dirty'});message(t('尚未保存 · 运行时自动保存配置','Unsaved · saved when running'))}
function lock(value){
 busy=value
 for(const id of ['template','applyTemplate','saveTemplate','undoTemplate','editTab','apiFields','fields','add','run','save','clear','history','goal','memory'])$(id).disabled=value
 $('stop').hidden=!value||!running
 renderFlow()
}
function request(kind){
 if(busy)return
 lock(true);$('stop').hidden=!['test','run'].includes(kind);message(kind==='test'?t('正在测试接口…','Testing API…'):t('等待处理…','Working…'))
 api.postMessage({kind,agents,id:agents[index]?.id,goal:$('goal').value,memory:$('memory').checked})
}
function list(){
 renderFlow()
 $('agents').replaceChildren()
 agents.forEach((a,i)=>{
  const button=make('button','','entry'+(index===i?' active':'')+(a.enabled?'':' off')),copy=make('div','','copy')
  copy.append(make('b',a.role||'Agent'),make('small',(a.source==='codex'?'Codex · ':'API · ')+(a.model||t('未配置模型','No model'))))
  button.append(make('span',String(i+1).padStart(2,'0'),'num'),copy)
  button.onclick=()=>{if(!busy){index=i;draw()}}
  $('agents').append(button)
 })
 $('count').textContent=agents.filter(a=>a.enabled).length+t(' 个角色已启用',' active agents')
}
function draw(){
 list()
 const a=agents[index]
 if(!a)return
 for(const k of ['role','task'])$(k).value=a[k]
 for(const k of ['enabled','review'])$(k).checked=a[k]
 $('up').disabled=index===0;$('down').disabled=index===agents.length-1;$('remove').disabled=agents.length===1
 $('copy').disabled=agents.length>=12
 syncModel()
 $('tools').replaceChildren()
 for(const tool of tools){
  const l=make('label',tool.label),box=make('input');box.type='checkbox';box.checked=a.tools.includes(tool.id)
  box.onchange=()=>{a.tools=box.checked?[...a.tools,tool.id]:a.tools.filter(x=>x!==tool.id);changed()}
  l.prepend(box);$('tools').append(l)
 }
}
for(const k of ['role','task','enabled','review'])$(k).oninput=()=>{
 const x=$(k)
 agents[index][k]=x.type==='checkbox'?x.checked:x.value
 if(k==='base'){agents[index].provider='';syncModel()}
 if(k==='model')syncModel()
 changed();list()
}
for(const k of ['save','test','refresh','run'])$(k).onclick=()=>request(k)
$('clear').onclick=()=>request('clear')
$('stop').onclick=()=>api.postMessage({kind:'stop'})
$('goal').oninput=()=>api.postMessage({kind:'draft',value:!!$('goal').value})
for(const k of ['up','down','copy','add','remove'])$(k).onclick=()=>{
 if(k==='remove'){agents.splice(index,1);index=Math.min(index,agents.length-1)}
 else if(k==='add'||k==='copy'){
  if(agents.length>=12)return message(t('最多 12 个角色','12 agents maximum'),true)
  const a=k==='copy'?{...agents[index]}:{role:'Agent '+(agents.length+1),task:'',source:'codex',base:'',model:(models.find(x=>x.default)||models[0])?.id||'',tools:tools.map(x=>x.id),enabled:true,review:false}
  a.id=crypto.randomUUID();agents.push(a);index=agents.length-1
 }else{const to=index+(k==='up'?-1:1);agents.splice(to,0,agents.splice(index,1)[0]);index=to}
 changed();draw()
}
function output(e){
 if(e.type==='start'){
  article=make('article');article.append(make('h2',e.role+'   ·   '+e.model));$('results').append(article)
  message((e.index+1)+' / '+e.total+'   ·   '+e.role+t(' 正在处理…',' working…'))
 }else if(e.type==='tool')article.append(make('div','↳ '+(tools.find(x=>x.id===e.name)?.label||e.name),'hint'))
 else if(e.type==='feedback')article.append(make('p','↶ '+e.text))
 else{
  const body=make('div')
  body.innerHTML=DOMPurify.sanitize(marked.parse(e.text),{ALLOWED_TAGS:['h1','h2','h3','h4','em','strong','p','hr','pre','code','ol','ul','li','br','blockquote','table','thead','tbody','th','tr','td'],ALLOWED_ATTR:[]})
  article.append(body);message(e.role+t(' 已完成',' complete'))
 }
}
function recent(rows){
 history=rows
 $('history').replaceChildren(new Option(t('最近任务','Recent tasks'),''),...rows.map((x,i)=>new Option(x.goal.slice(0,45),String(i))))
 $('memory').checked=false
}
$('history').onchange=()=>{
 const item=history[$('history').value]
 if(!item)return
 resetFlow();$('phase').textContent=t('历史记录','History')
 $('results').replaceChildren(make('p',item.goal))
 for(const step of item.steps){output({...step,index:0,total:1,type:'start'});output({...step,type:'output'})}
 message(new Date(item.at).toLocaleString())
}
window.addEventListener('message',({data:m})=>{
 if(m.kind==='source')$('source').textContent=m.file+(m.selected?t(' · 已选择代码',' · Selection'):'')
 if(m.kind==='templates'){
  savedTemplates=m.templates;drawTemplates('saved:'+m.id)
  message(t('团队模板已保存','Team template saved'))
 }
 if(m.kind==='config'){
  savedTemplates=m.templates||[];drawTemplates()
  agents=m.agents;tools=m.tools;providers=m.providers
  $('project').textContent=m.project;recent(m.history);draw()
  message(t('按顺序协作，后续角色会收到前面各步的结果。','Each agent receives the previous steps in order.'))
 }
 if(m.kind==='idle'){lock(false);if($('notice').textContent===t('等待处理…','Working…'))message('')}
 if(m.kind==='error'){
  if(running){running=false;if(current>=0)states[current]='failed';$('phase').textContent=t('已中断','Interrupted');renderFlow()}
  message(m.message,true)
 }
 if(m.kind==='native'){
  models=m.models;loaded=true
  for(const a of agents)if(a.source==='codex'&&!a.model)a.model=(models.find(x=>x.default)||models[0])?.id||''
  if(agents.length){syncModel();list()}
  if(!models.length)message(t('未获取到 Codex 模型，可刷新或使用自定义 API。','Codex unavailable. Refresh or use a custom API.'),true)
 }
 if(m.kind==='catalog'){backup=null;$('undoTemplate').hidden=true;agents=m.agents;providers=m.providers;draw()}
 if(m.kind==='saved'){dirty=false;message(t('配置已保存 · 可在其他角色直接选择模型','Saved · models available to other roles'))}
 if(m.kind==='connected')message((m.native?t('Codex 模型可用 · ','Codex model available · '):t('连接成功 · ','Connected · '))+agents[index].model)
 if(m.kind==='begin'){
  running=true;resetFlow();switchMode(false);$('results').replaceChildren();dirty=false;$('stop').hidden=false
 }
 if(m.kind==='event'&&running){
  stage(m.event)
  if(!['delta','review'].includes(m.event.type))output(m.event)
 }
 if(m.kind==='history'){resetFlow();recent(m.history);$('results').replaceChildren();message('')}
 if(m.kind==='done'){
  running=false;states.fill('done');renderFlow();$('phase').textContent=t('已完成','Complete');recent(m.history);message(t('协作完成 · 已保存到当前工作区','Completed · saved to workspace'))}
})
const dialog=$('apiDialog')
for(const [id,title] of Object.entries({
 key:t('配置 API','Configure API'),providerLabel:t('接口','Provider'),clearText:t('清除该接口的共享密钥','Remove shared key'),
 cancelApi:t('取消','Cancel'),testApi:t('测试连接','Test API'),saveApi:t('保存并使用','Save & use')
}))$(id).textContent=title
function apiStatus(text,error=false){
 $('apiStatus').className=error?'error':'hint'
 $('apiStatus').textContent=text
}
function selectProvider(model=''){
 const p=providers.find(x=>x.id===$('provider').value)
 $('base').value=p?.base||''
 $('base').readOnly=!!p
 $('model').value=model
 $('secret').value=''
 $('secret').disabled=$('clearKey').checked=false
 $('clearLabel').hidden=!p?.has
 $('secret').placeholder=p?.has?t('已保存 · 留空沿用','Saved · leave blank to reuse'):t('可选','Optional')
 apiStatus(t('同一接口的角色共享密钥。保存时一并保存协作配置。','Roles share a key per endpoint. Saving also saves the team setup.'))
}
function openApi(id,model){
 if(busy||dialog.open)return
 $('apiTitle').textContent=t('配置 API · ','Configure API · ')+agents[index].role
 $('provider').replaceChildren(new Option(t('＋ 添加接口','＋ New endpoint'),''),...providers.map(p=>new Option(p.base+' · '+p.id.slice(0,5),p.id)))
 $('provider').value=id||''
 selectProvider(model)
 dialog.showModal()
 $(id?'model':'base').focus()
}
$('key').onclick=()=>openApi(agents[index].provider,agents[index].source==='api'?agents[index].model:'')
$('provider').onchange=()=>selectProvider()
$('clearKey').onchange=()=>{$('secret').disabled=$('clearKey').checked;$('secret').value=''}
$('cancelApi').onclick=()=>dialog.close()
dialog.oncancel=e=>{if(busy)e.preventDefault()}
dialog.onclose=()=>{$('secret').value='';syncModel()}
for(const kind of ['testApi','saveApi'])$(kind).onclick=()=>{
 if(busy)return
 const copy=structuredClone(agents),a=copy[index]
 Object.assign(a,{source:'api',base:$('base').value.trim(),model:$('model').value.trim(),provider:$('provider').value})
 if(!a.base||!a.model)return apiStatus(t('请填写模型 ID 和接口地址','Enter model ID and API URL'),true)
 lock(true)
 apiStatus(kind==='testApi'?t('正在测试连接…','Connecting…'):t('正在保存…','Saving…'))
 api.postMessage({kind,agents:copy,id:a.id,secret:$('secret').value,clear:$('clearKey').checked})
}
window.addEventListener('message',({data:m})=>{
 if(m.kind==='providers'){providers=m.providers;if(agents.length)syncModel()}
 if(m.kind==='testedApi')apiStatus(t('连接成功','Connected'))
 if(m.kind==='apiSaved')dialog.close()
 if(m.kind==='error'&&dialog.open)apiStatus(m.message,true)
})

let editing=false,dragId='',backup=null,running=false,current=-1,states=[],prior='',stream=null
const templates=[
 [t('产品开发','Product engineering'),t('架构师|划分模块、接口与验收标准。;开发工程师|根据方案提供实现和变更说明。;测试工程师|验证边界条件并给出测试用例。','Architect|Define modules, interfaces and acceptance criteria.;Developer|Deliver implementation and explain changes.;QA engineer|Check edge cases and write tests.')],
 [t('代码评审','Code review'),t('代码审查员|按严重程度指出缺陷和定位依据。;架构顾问|分析依赖、性能和维护成本。;修复工程师|整理最小修改方案和回归测试。','Reviewer|Prioritize defects with evidence.;Architect|Assess coupling, performance and maintainability.;Developer|Propose minimal fixes and regression tests.')],
 [t('界面设计','Interface design'),t('交互设计师|整理用户路径、状态与异常处理。;视觉设计师|定义排版、颜色、间距与组件规范。;无障碍审查员|检查键盘操作、对比度和读屏体验。;前端工程师|给出组件实现与响应式布局。','UX designer|Map journeys, states and errors.;Visual designer|Specify typography, colors and spacing.;Accessibility reviewer|Check keyboard access, contrast and screen readers.;Frontend engineer|Implement responsive components.')],
 [t('数据分析','Data analysis'),t('数据工程师|说明数据来源、清洗和质量限制。;分析师|基于证据分析趋势与不确定性。;报告编辑|汇总结论、图表建议和待核实项。','Data engineer|Identify sources, cleaning and quality limits.;Analyst|Analyze trends and uncertainty from evidence.;Editor|Summarize findings, charts and open questions.')]
]
for(const [id,label] of Object.entries({
 liveTab:t('协作现场','Workspace'),editTab:t('配置编排','Workflow'),applyTemplate:t('套用模板','Apply template'),saveTemplate:t('保存为模板','Save as template'),undoTemplate:t('撤销模板','Undo template'),
 flowTitle:t('团队流程','Team flow'),phase:t('待命','Ready'),steps:t('角色顺序','Roles'),output:t('协作时间线','Activity')
}))$(id).textContent=label
$('results').dataset.empty=t('输入任务并开始协作，角色交接和执行结果会显示在这里。','Start a task to see handoffs and results here.')
let savedTemplates=[]
function drawTemplates(value=$('template').value){
 const list=$('template')
 const builtIn=document.createElement('optgroup')
 builtIn.label=t('内置模板','Built-in templates')
 builtIn.append(...templates.map(([name],i)=>new Option(name,String(i))))
 list.replaceChildren(builtIn)
 if(savedTemplates.length){
  const saved=document.createElement('optgroup')
  saved.label=t('我的模板','My templates')
  saved.append(...savedTemplates.map(({id,name})=>new Option(name,'saved:'+id)))
  list.append(saved)
 }
 if([...list.options].some(option=>option.value===value))list.value=value
}
drawTemplates()
$('saveTemplate').onclick=()=>request('saveTemplate')
$('template').setAttribute('aria-label',t('团队模板','Team template'))
$('template').title=t('内置模板默认启用全部协作工具。','Built-in templates enable all team tools.')
function switchMode(edit){
 editing=edit
 $('editTab').setAttribute('aria-pressed',String(edit))
 $('liveTab').setAttribute('aria-pressed',String(!edit))
 $('presets').hidden=$('editor').hidden=!edit
 $('activity').hidden=$('composer').hidden=edit
 $('flowTip').textContent=edit?t('拖动排序 · 点击配置角色','Drag to reorder · Select to configure'):t('按箭头顺序交接','Sequential handoff')
 renderFlow()
}
$('editTab').onclick=()=>switchMode(true)
$('liveTab').onclick=()=>switchMode(false)
$('applyTemplate').onclick=()=>{
 if(busy)return
 backup={agents:structuredClone(agents),index}
 $('undoTemplate').hidden=false
 const selected=$('template').value
 const saved=savedTemplates.find(template=>'saved:'+template.id===selected)
 agents=saved?saved.agents.map(agent=>({...agent,id:crypto.randomUUID(),tools:[...agent.tools]})):templates[selected][1].split(';').map(line=>{
  const [role,task]=line.split('|')
  return {role,task,id:crypto.randomUUID(),source:'codex',model:(models.find(x=>x.default)||models[0])?.id||'',base:'',tools:tools.map(x=>x.id),enabled:true,review:false}
 })
 index=0;changed();draw()
 message(t('已套用模板，可撤销或保存配置。','Template applied. Undo or save the workflow.'))
}
$('undoTemplate').onclick=()=>{
 if(!backup||busy)return
 agents=backup.agents;index=backup.index;backup=null;$('undoTemplate').hidden=true;changed();draw()
}
function resetFlow(){
 states=[];current=-1;prior='';$('phase').textContent=t('待命','Ready');$('timeline').value=0
 renderFlow()
}
function renderFlow(){
 const box=$('flow'),scroll=box.scrollLeft
 box.replaceChildren()
 const paths=['M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5','M7 6 1 12l6 6M17 6l6 6-6 6M14 3l-4 18','M12 2 3 6v6q0 6 9 10 9-4 9-10V6zM8 12l3 3 5-6','M4 4h16v16H4zM4 10h16M10 10v10']
 let n=0
 agents.forEach((a,i)=>{
  if(!editing&&!a.enabled)return
  const pos=a.enabled?n++:-1
  const state=pos<0?'off':states[pos]||''
  const card=make('button','','node '+state+(editing&&i===index?' focused':''))
  const top=make('div','','line'),badge=make('i','','badge')
  badge.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[i%4]+'"/></svg>'
  const label={off:t('已停用','Off'),live:t('执行中','Running'),done:t('已完成','Done'),review:t('待审核','Review'),failed:t('已中断','Interrupted')}[state]
  top.append(badge,make('span',label||String(pos+1).padStart(2,'0')+(a.review?t(' · 审核',' · Review'):'')))
  card.append(top,make('b',a.role||'Agent'),make('small',a.model||t('未选择模型','No model')))
  card.title=[a.role,a.model,a.task].join('\n')
  card.onclick=()=>{if(!busy){index=i;switchMode(true);draw()}}
  card.draggable=editing&&!busy
  card.ondragstart=e=>{dragId=a.id;e.dataTransfer.setData('text/plain',a.id);e.dataTransfer.effectAllowed='move'}
  card.ondragover=e=>{if(dragId&&editing&&!busy){e.preventDefault();card.classList.add('over')}}
  card.ondragleave=()=>card.classList.remove('over')
  card.ondragend=()=>{dragId='';box.querySelectorAll('.over').forEach(el=>el.classList.remove('over'))}
  card.ondrop=e=>{
   e.preventDefault()
   const from=agents.findIndex(x=>x.id===dragId);dragId=''
   if(from<0||busy||!editing||from===i)return
   agents.splice(i,0,...agents.splice(from,1));index=i;changed();draw()
  }
  box.append(card)
 })
 if(!box.childElementCount)box.append(make('small',t('请在配置编排中启用角色。','Enable roles in Workflow.')))
 box.scrollLeft=scroll
 $('timeline').max=Math.max(1,n)
}
function stage(e){
 if(e.type==='start'){
  if(prior)$('results').append(make('div',prior+'   →   '+e.role,'handoff'))
  prior=e.role;current=e.index;states=Array(current).fill('done');states[current]='live'
  $('timeline').value=current
  $('phase').textContent=(current+1)+' / '+e.total+' · '+t('执行中','Running')
  stream=null
 }else if(e.type==='delta'){
  if(!stream){stream=make('div','','stream');article.append(stream)}
  if(stream.childNodes.length===0)stream.append(document.createTextNode(''))
  if(stream.firstChild.length<50000)stream.firstChild.appendData(e.text)
  return
 }else if(e.type==='output'){
  stream?.remove();stream=null;states[current]='done';$('timeline').value=current+1
 }else if(e.type==='review'){
  states[current]='review';$('phase').textContent=t('等待审核','Awaiting review')
  return renderFlow()
 }else if(e.type==='feedback')$('phase').textContent=t('返工','Revising')
 renderFlow()
 const active=$('flow').querySelector('.live')
 if(active)$('flow').scrollLeft=Math.max(0,active.offsetLeft-40)
}
switchMode(false)

lock(true);api.postMessage({kind:'init'})
