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
function effortOptions(){
 const agent=agents[index]
 const levels=agent?.source==='codex'?models.find(m=>m.id===agent.model)?.levels||[]:[]
 $('nodeEffort').replaceChildren(new Option(t('模型默认','Model default'),''),...levels.map(level=>new Option(level,level)))
 $('nodeEffort').value=levels.includes(agent?.effort)?agent.effort:''
 $('nodeEffort').disabled=!levels.length
}
$('nodeEffort').onchange=()=>{if(agents[index]){agents[index].effort=$('nodeEffort').value;changed()}}
$('choose').onchange=()=>{
 const a=agents[index],value=$('choose').value
 if(value==='new'||value.endsWith(':new')){syncModel();return api.postMessage({kind:'manageModels'})}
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
const changed=(record=true)=>{if(record)checkpoint();resetFlow();dirty=true;$('saveState').textContent=t('未保存','Unsaved');api.postMessage({kind:'dirty',agents,name:$('workflowName').value,category:$('workflowCategory').value});message(t('命名并保存后，即可在对话中选择此工作流。','Name and save this workflow to use it in chat.'))}
function lock(value){
 busy=value
 for(const id of ['template','saveTemplate','undoTemplate','optimizePrompt','editTab','apiFields','fields','add','run','save','clear','history','goal','memory'])$(id).disabled=value
 $('fields').disabled=value||!editing
 $('stop').hidden=!value||!running
 renderFlow()
}
function request(kind){
 if(busy)return
 lock(true);$('stop').hidden=!['test','run'].includes(kind);message(kind==='test'?t('正在测试接口…','Testing API…'):t('等待处理…','Working…'))
 api.postMessage({kind,agents,id:agents[index]?.id,name:$('workflowName').value,category:$('workflowCategory').value,goal:$('goal').value,memory:$('memory').checked})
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
 for(const k of ['role','task','system','inputRule','outputRule','contextMode','timeout'])$(k).value=a[k]??(k==='contextMode'?'all':k==='timeout'?120:'')
 for(const k of ['enabled','review','retry'])$(k).checked=a[k]
 $('up').disabled=index===0;$('down').disabled=index===agents.length-1;$('remove').disabled=agents.length===1
 $('copy').disabled=agents.length>=12
 syncModel();effortOptions()
 $('tools').replaceChildren()
 for(const tool of tools){
  const l=make('label',tool.label),box=make('input');box.type='checkbox';box.checked=a.tools.includes(tool.id)
  box.onchange=()=>{a.tools=box.checked?[...a.tools,tool.id]:a.tools.filter(x=>x!==tool.id);changed()}
  l.prepend(box);$('tools').append(l)
 }
}
for(const k of ['role','task','enabled','review','system','inputRule','outputRule','contextMode','timeout','retry'])$(k).oninput=()=>{
 const x=$(k)
 agents[index][k]=x.type==='checkbox'?x.checked:x.value
 if(k==='base'){agents[index].provider='';syncModel()}
 if(k==='model')syncModel()
 changed();list()
}
for(const k of ['save','test','refresh','run'])$(k).onclick=()=>request(k)
$('clear').onclick=()=>request('clear')
$('exportRun').textContent=t('导出结果','Export results')
$('exportRun').onclick=()=>api.postMessage({kind:'exportRun',index:$('history').value})

$('stop').onclick=()=>api.postMessage({kind:'stop'})
$('pause').onclick=()=>api.postMessage({kind:'pause'})
$('goal').oninput=()=>api.postMessage({kind:'draft',value:!!$('goal').value})
for(const k of ['up','down','copy','add','remove'])$(k).onclick=()=>{
 if(k==='remove'){
  const removed=agents[index].id
  agents.splice(index,1)
  for(const agent of agents)if(agent.after)agent.after=agent.after.filter(id=>id!==removed)
  if(connector===removed)connector=''
  index=Math.min(index,agents.length-1)
 }
 else if(k==='add'||k==='copy'){
  if(agents.length>=12)return message(t('最多 12 个角色','12 agents maximum'),true)
  const a=k==='copy'?{...agents[index],after:agents[index].after?.slice(),x:undefined,y:undefined,tools:[...agents[index].tools]}:{role:'Agent '+(agents.length+1),task:'',source:'codex',base:'',model:(models.find(x=>x.default)||models[0])?.id||'',tools:tools.map(x=>x.id),enabled:true,review:false}
  a.id=crypto.randomUUID()
  if(k==='add'&&agents.some(node=>Array.isArray(node.after)))a.after=[]
  agents.push(a);index=agents.length-1
 }else{const to=index+(k==='up'?-1:1);agents.splice(to,0,agents.splice(index,1)[0]);index=to}
 changed();draw()
}
function output(e){
 if(e.type==='start'){
  article=make('article');article.dataset.role=e.role;const row=make('div','','wrap');row.append(make('h2',e.role),make('small',e.model,'hint'),make('small',new Date().toLocaleTimeString(),'hint push'));article.append(row);$('results').append(article)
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
 if(m.kind==='promptSuggestion'){
  const agent=agents.find(node=>node.id===m.id)
  if(agent){agent.system=m.text;changed();draw();message(t('提示词建议已应用到草稿','Prompt suggestion applied to draft'))}
 }
 if(m.kind==='templates'){
  savedTemplates=m.templates;drawTemplates('saved:'+m.id)
  message(t('团队模板已保存','Team template saved'))
 }
 if(m.kind==='config'){
  savedTemplates=m.templates||[];drawTemplates();$('workflowName').value=m.name||'';$('workflowCategory').value=m.category||''
  agents=m.agents;tools=m.tools;providers=m.providers;undo=[];redo=[];lastSnapshot=snapshot()
  $('project').textContent=m.project;recent(m.history);draw()
  if(m.recovered){dirty=true;$('saveState').textContent=t('已恢复草稿','Draft restored')}
  message(t('连线决定依赖关系，节点按上下文设置接收上游结果。','Connections define dependencies. Context settings control shared results.'))
 }
 if(m.kind==='idle'){$('pause').hidden=true;lock(false);if($('notice').textContent===t('等待处理…','Working…'))message('')}
 if(m.kind==='error'){
  if(running){running=false;if(current>=0)states[current]='failed';$('phase').textContent=t('已中断','Interrupted');renderFlow()}
  message(m.message,true)
 }
 if(m.kind==='native'){
  models=m.models;loaded=true
  for(const a of agents)if(a.source==='codex'&&!a.model)a.model=(models.find(x=>x.default)||models[0])?.id||''
  if(agents.length){syncModel();effortOptions();list()}
  if(!models.length)message(t('未获取到 Codex 模型，可刷新或使用自定义 API。','Codex unavailable. Refresh or use a custom API.'),true)
 }
 if(m.kind==='catalog'){backup=null;$('undoTemplate').hidden=true;agents=m.agents;providers=m.providers;draw()}
 if(m.kind==='saved'){lastSnapshot=snapshot();dirty=false;$('saveState').textContent=t('已保存','Saved');message(t('配置已保存。只有命名的工作流会出现在对话列表中。','Saved. Only named workflows appear in the chat picker.'))}
 if(m.kind==='connected')message((m.native?t('Codex 模型可用 · ','Codex model available · '):t('连接成功 · ','Connected · '))+agents[index].model)
 if(m.kind==='pauseState'){
  $('pause').textContent=m.paused?t('继续','Resume'):t('暂停','Pause')
  $('phase').textContent=m.paused?t('本节点结束后暂停','Pause after current node'):t('执行中','Running')
 }
 if(m.kind==='begin'){
  $('phase').textContent=t('执行中','Running');$('pause').hidden=false;$('pause').textContent=t('暂停','Pause')
  running=true;resetFlow();openRun();$('results').replaceChildren(make('div',$('goal').value,'taskBubble'));dirty=false;$('stop').hidden=false
 }
 if(m.kind==='event'&&running){
  stage(m.event)
  if(!['delta','review','retry'].includes(m.event.type))output(m.event)
  if(m.event.type==='start'||m.event.type==='output')$('activity').scrollTop=$('activity').scrollHeight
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
 [t('界面设计','Interface design'),t('交互设计师|整理用户路径、状态与异常处理。;视觉设计师|定义排版、颜色、间距与组件规范。;无障碍审查员|检查键盘操作、对比度和读屏体验。;前端工程师|按需求修改项目组件并实现响应式布局，报告实际保存的文件。','UX designer|Map journeys, states and errors.;Visual designer|Specify typography, colors and spacing.;Accessibility reviewer|Check keyboard access, contrast and screen readers.;Frontend engineer|Implement responsive components.')],
 [t('数据分析','Data analysis'),t('数据工程师|说明数据来源、清洗和质量限制。;分析师|基于证据分析趋势与不确定性。;报告编辑|汇总结论、图表建议和待核实项。','Data engineer|Identify sources, cleaning and quality limits.;Analyst|Analyze trends and uncertainty from evidence.;Editor|Summarize findings, charts and open questions.')]
]
for(const [id,label] of Object.entries({
 liveTab:t('协作模式','Team chat'),editTab:t('编辑团队流程','Edit workflow'),saveTemplate:t('保存为模板','Save as template'),undoTemplate:t('撤销模板','Undo template'),
 flowTitle:t('团队流程','Team flow'),phase:t('待命','Ready'),steps:t('角色库','Role library'),output:t('协作时间线','Activity')
}))$(id).textContent=label
$('results').dataset.empty=t('输入任务并开始协作，角色交接和执行结果会显示在这里。','Start a task to see handoffs and results here.')
let savedTemplates=[],activeTemplate=''
function drawTemplates(value=$('template').value){
 const list=$('template')
 const builtIn=document.createElement('optgroup')
 builtIn.label=t('内置模板','Built-in templates')
 builtIn.append(...templates.map(([name],i)=>new Option(name,String(i))))
 const placeholder=new Option(t('选择模板…','Choose a template…'),'')
 placeholder.disabled=true
 list.replaceChildren(placeholder,builtIn)
 if(savedTemplates.length){
  const saved=document.createElement('optgroup')
  saved.label=t('我的模板','My templates')
  saved.append(...savedTemplates.map(({id,name})=>new Option(name,'saved:'+id)))
  list.append(saved)
 }
 list.value=[...list.options].some(option=>option.value===value)?value:''
 activeTemplate=list.value
}
drawTemplates()
$('saveTemplate').onclick=()=>request('saveTemplate')
$('template').setAttribute('aria-label',t('团队模板','Team template'))
$('template').title=t('内置模板默认启用全部协作工具。','Built-in templates enable all team tools.')
function switchMode(edit){
 editing=edit
 $('editTab').setAttribute('aria-pressed',String(edit))
 $('liveTab').setAttribute('aria-pressed',String(!edit))
 $('presets').hidden=!edit
 $('activity').open=!edit
 $('fields').disabled=busy||!edit
 $('flowTip').textContent=edit?t('拖动节点 · 点输出再点输入连接 · 双击线断开','Drag nodes · Connect ports · Double-click edges to remove'):t('按箭头顺序交接','Sequential handoff')
 renderFlow()
}
$('editTab').onclick=()=>switchMode(true)
$('liveTab').onclick=()=>api.postMessage({kind:'chatWorkflow'})
$('template').onchange=()=>{
 const selected=$('template').value
 if(busy||!selected||selected===activeTemplate)return
 backup={agents:structuredClone(agents),index,name:$('workflowName').value,category:$('workflowCategory').value,template:activeTemplate}
 activeTemplate=selected
 $('undoTemplate').hidden=false
 const saved=savedTemplates.find(template=>'saved:'+template.id===selected)
 $('workflowName').value=saved?.name||''
 $('workflowCategory').value=saved?.category||(['code','code','docx','xlsx'][Number(selected)]||'')
 agents=saved?cloneTemplate(saved.agents):templates[selected][1].split(';').map(line=>{
  const [role,task]=line.split('|')
  return {role,task,id:crypto.randomUUID(),source:'codex',model:(models.find(x=>x.default)||models[0])?.id||'',base:'',tools:tools.map(x=>x.id),enabled:true,review:false}
 })
 if(!saved||!saved.agents.some(node=>Array.isArray(node.after))&&!followsConnectionOrder())alignNodes()
 autoFit=true;connector='';index=0;changed();draw();$('flow').scrollTo(0,0)
 message(t('已套用模板，可撤销或保存配置。','Template applied. Undo or save the workflow.'))
}
$('undoTemplate').onclick=()=>{
 if(!backup||busy)return
 autoFit=true;connector=''
 agents=backup.agents;index=backup.index;$('workflowName').value=backup.name;$('workflowCategory').value=backup.category||'';activeTemplate=backup.template;$('template').value=activeTemplate;backup=null;$('undoTemplate').hidden=true;changed();draw()
}
function resetFlow(){
 states=[];current=-1;prior='';$('phase').textContent=t('待命','Ready');$('timeline').value=0
 renderFlow()
}
let frozenOrigin,autoFit=true,zoom=1,connector='',drag=null,lastSnapshot='',undo=[],redo=[]
const layoutPoint=i=>({x:42+i*218,y:38})
function alignNodes(){
 const {depth}=CodevWorkflowGraph.plan(agents),rows=new Map()
 for(const agent of agents){
  const column=depth.get(agent.id)
  const row=rows.get(column)||0
  rows.set(column,row+1)
  Object.assign(agent,{x:42+column*218,y:38+row*140})
 }
}
function materializeConnections(){
 const parents=CodevWorkflowGraph.dependencies(agents)
 for(const agent of agents)agent.after=parents.get(agent.id)
}
function cloneTemplate(nodes){
 // Applying a template replaces the entire graph. Keep node IDs for run feedback.
 return structuredClone(nodes)
}
function followsConnectionOrder(){
 return agents.every((node,i)=>{
  if(!i)return true
  const previous=agents[i-1]
  return (node.x??layoutPoint(i).x)>=(previous.x??layoutPoint(i-1).x)+182
 })
}
function snapshot(){return JSON.stringify({agents,index,name:$('workflowName').value,category:$('workflowCategory').value,template:activeTemplate})}
function checkpoint(){
 const next=snapshot()
 if(lastSnapshot&&next!==lastSnapshot){undo.push(lastSnapshot);if(undo.length>60)undo.shift();redo=[]}
 lastSnapshot=next
}
function restore(from,to){
 if(busy||!from.length)return
 to.push(snapshot())
 connector='';autoFit=true
 const state=JSON.parse(from.pop())
 agents=state.agents;index=state.index;$('workflowName').value=state.name;$('workflowCategory').value=state.category||'';activeTemplate=state.template||'';$('template').value=activeTemplate
 lastSnapshot=snapshot();changed(false);draw()
}
function renderFlow(){
 const box=$('flow'),plane=make('div','','graphPlane')
 const scroll=[box.scrollLeft,box.scrollTop]
 box.replaceChildren(plane)
 const points=agents.map((a,i)=>Number.isFinite(a.x)&&Number.isFinite(a.y)?a:layoutPoint(i))
 const width=Math.max(220,...points.map(a=>a.x+210)),height=Math.max(160,...points.map(a=>a.y+148))
 if(autoFit&&box.clientWidth&&box.clientHeight)zoom=Math.max(.25,Math.min(1,(box.clientWidth-4)/width,(box.clientHeight-4)/height))
 plane.style.width=width+'px'
 plane.style.height=height+'px'
 $('zoomLevel').textContent=Math.round(zoom*100)+'%'
 box.classList.toggle('connecting',!!connector)
 $('flowTitle').textContent=connector?t('选择输入端 · Esc 取消','Select input · Esc cancels'):t('团队流程','Team flow')
 plane.style.zoom=zoom
 if(autoFit)frozenOrigin=null
 if(frozenOrigin){
  plane.style.marginLeft=frozenOrigin.x+'px'
  plane.style.marginTop=frozenOrigin.y+'px'
 }
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.classList.add('graphEdges');svg.setAttribute('width','100%');svg.setAttribute('height','100%');plane.append(svg)
 const graph=CodevWorkflowGraph.plan(agents),indexes=new Map(agents.map((a,i)=>[a.id,i]))
 const enabled=graph.order.map(id=>indexes.get(id)).filter(i=>agents[i].enabled)
 const wires=[]
 function drawWire(wire){
  const a=points[wire.from],b=points[wire.to],x=a.x+166,y=a.y+54
  const bypass=b.x-x>218&&a.y===b.y&&y>=76
  const d=bypass?'M '+x+' '+y+' c 30 0 5 -76 34 -76 H '+(b.x-34)+' c 29 0 4 76 34 76':'M '+x+' '+y+' C '+(x+49)+' '+y+' '+(b.x-49)+' '+(b.y+54)+' '+b.x+' '+(b.y+54)
  wire.line.setAttribute('d',d)
  wire.hit?.setAttribute('d',d)
 }
 for(const [target,sources] of graph.parents)for(const source of sources){
  const from=indexes.get(source),to=indexes.get(target)
  const line=document.createElementNS(svg.namespaceURI,'path')
  line.setAttribute('stroke','#8296c2')
  line.setAttribute('stroke-width','2')
  line.setAttribute('fill','none')
  svg.append(line)
  const wire={from,to,line}
  if(editing&&!busy){
   const hit=line.cloneNode()
   hit.classList.add('edgeHit')
   hit.setAttribute('stroke','transparent')
   hit.setAttribute('stroke-width','12')
   const title=document.createElementNS(svg.namespaceURI,'title')
   title.textContent=t('双击断开连线','Double-click to disconnect')
   hit.append(title)
   hit.ondblclick=()=>{
    materializeConnections()
    agents[to].after=agents[to].after.filter(id=>id!==source)
    changed();draw()
   }
   wire.hit=hit;svg.append(hit)
  }
  wires.push(wire);drawWire(wire)
 }
 agents.forEach((a,i)=>{
  const point=points[i],state=a.enabled?states[enabled.indexOf(i)]||'':'off'
  const card=make('div','','node '+state+(i===index?' focused':''))
  card.style.left=point.x+'px';card.style.top=point.y+'px'
  card.title=[a.role,a.model,t('双击以原始大小查看','Double-click for actual size')].filter(Boolean).join('\n')
  card.tabIndex=0
  const label={off:t('停用','Disabled'),live:t('运行','Running'),done:t('成功','Succeeded'),review:t('等待审核','Awaiting review'),failed:t('失败','Failed')}[state]
  card.append(make('small',a.enabled?String(enabled.indexOf(i)+1).padStart(2,'0')+'   ·   '+(label||t('等待','Waiting')):label),make('b',a.role||'Agent'),make('small',a.model||'—'))
  const select=()=>{index=i;draw();if(running){$('activity').open=true;const nodeOutput=[...$('results').querySelectorAll('article')].reverse().find(el=>el.dataset.role===a.role);nodeOutput?.scrollIntoView({block:'nearest'})}}
  card.onkeydown=e=>{if(e.key==='Enter'&&e.target===card)select()}
  card.onpointerdown=e=>{
   if(e.button!==0||e.target.closest('button'))return
   if(busy||!editing)return
   drag={id:a.id,x:e.clientX,y:e.clientY,left:point.x,top:point.y,moved:false}
   card.setPointerCapture(e.pointerId)
  }
  card.onpointermove=e=>{
   if(drag?.id!==a.id)return
   const dx=(e.clientX-drag.x)/zoom,dy=(e.clientY-drag.y)/zoom
   if(Math.abs(dx)+Math.abs(dy)<4&&!drag.moved)return
   if(!drag.moved){
    autoFit=false
    const bounds=plane.getBoundingClientRect(),viewport=box.getBoundingClientRect()
    frozenOrigin={x:(bounds.left-viewport.left+box.scrollLeft)/zoom,y:(bounds.top-viewport.top+box.scrollTop)/zoom}
   }
   drag.moved=true;a.x=Math.max(18,Math.min(6000,drag.left+dx));a.y=Math.max(16,Math.min(6000,drag.top+dy))
   card.style.left=a.x+'px';card.style.top=a.y+'px'
   points[i]=a
   for(const wire of wires)if(wire.from===i||wire.to===i)drawWire(wire)
  }
  card.onpointerup=()=>{if(drag?.id!==a.id)return;const moved=drag.moved;drag=null;if(moved){index=i;changed();draw()}}
  card.onpointercancel=card.onpointerup
  card.onclick=e=>{if(!e.target.closest('button')&&index!==i)select()}
  card.ondblclick=e=>{if(!e.target.closest('button')){setZoom(1);box.querySelectorAll('.node')[i]?.scrollIntoView({block:'nearest',inline:'center'})}}
  if(editing&&!busy){
   const out=make('button',connector===a.id?'●':'›','port out')
   out.title=t('选择连线起点','Select connection source')
   out.classList.toggle('armed',connector===a.id)
   out.onclick=()=>{connector=connector===a.id?'':a.id;renderFlow()}
   const input=make('button','‹','port in')
   input.title=t('添加上游依赖','Connect upstream node')
   input.onclick=()=>{
    if(!connector||connector===a.id)return
    const source=agents.find(x=>x.id===connector)
    if(!source)return
    if(graph.parents.get(a.id).includes(source.id)){connector='';renderFlow();return}
    if(graph.ancestors.get(source.id).has(a.id)){
     message(t('此连线会形成循环','This connection would create a cycle'),true);return
    }
    materializeConnections()
    a.after.push(source.id)
    connector='';index=i;changed();draw()
   }
   card.append(input,out)
  }
  plane.append(card)
 })
 box.scrollLeft=scroll[0];box.scrollTop=scroll[1];$('timeline').max=Math.max(1,enabled.length)
}
$('backward').onclick=()=>restore(undo,redo)
$('forward').onclick=()=>restore(redo,undo)
$('layout').onclick=()=>{if(busy)return;autoFit=true;alignNodes();changed();draw();$('flow').scrollTo(0,0)}
const setZoom=value=>{frozenOrigin=null;autoFit=false;zoom=Math.max(.25,Math.min(2,value));renderFlow()}
$('zoomIn').onclick=()=>setZoom(zoom+.15)
$('zoomOut').onclick=()=>setZoom(zoom-.15)
$('fit').onclick=()=>{
 autoFit=true;renderFlow()
 $('flow').scrollTo(0,0)
}
$('flow').addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();setZoom(zoom+(e.deltaY<0?.1:-.1))}},{passive:false})
new ResizeObserver(()=>{if(autoFit&&!drag&&agents.length)renderFlow()}).observe($('flow'))
let pan
$('flow').onpointerdown=e=>{
 if(e.target.closest('.node,.edgeHit'))return
 pan={x:e.clientX,y:e.clientY,left:$('flow').scrollLeft,top:$('flow').scrollTop}
 $('flow').setPointerCapture(e.pointerId)
}
$('flow').onpointermove=e=>{if(pan)$('flow').scrollTo(pan.left+pan.x-e.clientX,pan.top+pan.y-e.clientY)}
$('flow').onpointerup=$('flow').onpointercancel=()=>{pan=null}

function openRun(){
 const dialog=$('collaborationDialog')
 if(!dialog.open)dialog.showModal()
 $('activity').open=true
}
$('collaborationTitle').textContent=t('团队协作对话','Team collaboration')
$('closeRun').textContent=t('返回编排','Back to workflow')
$('closeRun').onclick=()=>$('collaborationDialog').close()
$('closeWorkflow').textContent=t('关闭','Close')
$('closeWorkflow').onclick=()=>request('closeWorkflow')
$('shortcutHint').textContent=t('⌨ 快捷键','⌨ Shortcuts')
$('shortcutHint').onclick=()=>api.postMessage({kind:'shortcuts'})
new MutationObserver(()=>{$('runPhase').textContent=$('phase').textContent}).observe($('phase'),{childList:true,subtree:true})
document.addEventListener('keydown',event=>{
 const command=event.ctrlKey||event.metaKey
 const text=event.target.closest?.('input,textarea,select,[contenteditable]')
 const key=event.key.toLowerCase()
 if(key==='escape'&&connector){connector='';renderFlow();event.preventDefault();return}
 if(command&&key==='s'){event.preventDefault();request('save')}
 else if(command&&key==='enter'){event.preventDefault();if($('collaborationDialog').open)request('run');else api.postMessage({kind:'chatWorkflow'})}
 else if(!text&&!$('collaborationDialog').open&&!busy){
  if(command&&key==='z'){event.preventDefault();$(event.shiftKey?'forward':'backward').click()}
  if(!command&&key==='f')$('fit').click()
  if(!command&&key==='delete'&&event.target.closest('.node'))$('remove').click()
 }
})
function stage(e){
 if(e.type==='retry'){$('results').append(make('div',e.role+' · '+t('正在重试','Retrying'),'handoff'));return}
 if(e.type==='start'){
  if(prior)$('results').append(make('div',t('交接 ','Handoff ')+prior+'   →   '+e.role,'handoff'))
  prior=e.role;current=e.index;states=Array(current).fill('done');states[current]='live'
  $('timeline').value=current
  $('phase').textContent=(current+1)+' / '+e.total+' · '+t('执行中','Running')
  stream=null
 }else if(e.type==='delta'){
  if(!stream){stream=make('div','','stream');article?.append(stream)}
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

}
for(const [id,label] of Object.entries({fit:t('适应','Fit'),layout:t('布局','Layout'),promptTitle:t('提示词与输入输出','Prompt and I/O'),strategyTitle:t('执行策略','Execution strategy'),contextTitle:t('上下文','Context'),timeoutTitle:t('超时秒数 · API 每次请求 / Codex 每个节点','Seconds per API request / Codex node'),effortTitle:t('推理等级','Reasoning effort'),retryTitle:t('无工具失败或 API 请求超时重试一次','Retry tool-free failures or API timeouts once')}))$(id).textContent=label
$('workflowName').placeholder=t('工作流名称','Workflow name')
$('workflowName').onchange=$('workflowCategory').onchange=()=>changed()
$('workflowCategory').setAttribute('aria-label',t('自动匹配类型','Routing category'))
$('workflowCategory').replaceChildren(...[
 ['','自动推断类型','Infer category'],['xlsx','Excel 报表','Excel report'],['docx','Word 文档','Word document'],
 ['pdf','PDF 文档','PDF document'],['code','程序开发','Software development'],['markdown','Markdown 文档','Markdown document']
].map(([value,cn,en])=>new Option(t(cn,en),value)))

$('contextMode').replaceChildren(new Option(t('全部前置输出','All prior outputs'),'all'),new Option(t('仅上一节点','Previous node'),'last'),new Option(t('仅任务目标','Goal only'),'none'))
$('key').onclick=()=>api.postMessage({kind:'manageModels'})
$('optimizePrompt').textContent=t('根据运行反馈优化提示词','Improve prompt from run feedback')
$('optimizePrompt').onclick=()=>request('optimizePrompt')
for(const [role,task] of [[t('架构师','Architect'),t('拆解任务并设计接口','Design interfaces and break down work')],[t('开发工程师','Developer'),t('实现方案并验证','Implement and verify')],[t('审查员','Reviewer'),t('检查边界与风险','Review edge cases and risks')]]){
 const button=make('button',role)
 button.onclick=()=>{if(busy||agents.length>=12)return;$('add').click();Object.assign(agents[index],{role,task});changed();draw()}
 $('resources').append(button)
}
$('resources').append(make('p',t('支持分流和汇合 · 节点依序运行 · 条件与循环待实现','Fan-out and joins · sequential execution · conditions and loops unavailable'),'hint'))
switchMode(true)

lock(true);api.postMessage({kind:'init'})
