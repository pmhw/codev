'use strict'
function resume(goal){
 return /^(?:(?:刚才|上次|任务|执行)?(?:失败|中断|超时|报错)了?[,， ]*)?(?:可以|能不能|请|帮我)?(?:继续(?:执行|开发|改|做)?|接着(?:做|改)?|按上面(?:做|执行)|再来|重试|再试一次|continue|retry)[吧哦啊嘛吗。！!？? ]*$/i.test(goal.trim())
}
function intent(goal,mode){
 if(/(?:不要|别|不用|暂不)(?:制作|创建|实现|做动画)|(?:先|暂时)?别(?:改|动|写)|不要.{0,8}(?:修改|写入|改动)|只.{0,3}(?:评估|检查|分析|讨论|审查)|不(?:要|用|允许|得|需)?(?:直接|实际|再)?(?:改|写|动|修改|实施)|只(?:做|要|需)?(?:看|分析|审查|评审|检查|读|给方案)|read.only|do not (?:edit|change|modify|implement)|review only/i.test(goal))return 'analysis'
 if(['analysis','plan','develop','autoDev'].includes(mode))return mode
 if(/(?:按|根据|结合).{0,30}(?:建议|方案|反馈|意见).{0,15}(?:修改|修正|改|落实|重构|优化|实现|开发)|继续.{0,15}(?:实现|开发|打磨|修正|优化|改)|我让改的是/.test(goal))return 'develop'
 if(/先.{0,5}(?:方案|计划|分析)|如何|怎么做|是否|建议|方案|规划|计划|\b(?:plan|how to)\b/i.test(goal))return 'plan'
 if(/制作|创建|加上|补上|做出|做成|加入|(?:做|加|弄)(?:一下|一些|一个|一套|个|套|点|几个)|渲染出/.test(goal)&&!/(?:为什么|能不能|可不可以|怎么|[?？]$)/.test(goal.trim()))return 'develop'
 return /实现|开发|重构|改的|改成|调整|修改|改造|修复|优化|打磨|新增|添加|增加|完善|适配|落地|\b(?:fix|implement|refactor|update|build|add)\b/i.test(goal)?'develop':'analysis'
}
function create(goal,request,agents,tools,root,t){
 let mode=intent(goal,request.intent)
 if((!request.intent||request.intent==='auto')&&request.formats?.some(f=>['xlsx','docx','pdf'].includes(f))&&!request.formats.includes('code'))mode='plan'
 if((!request.intent||request.intent==='auto')&&!agents.some(a=>a.tools.includes('edit_project'))&&!request.formats?.includes('code'))mode='analysis'
 const priorMode=request.memory?.mode||intent(request.memory?.goal||'')
 if((!request.intent||request.intent==='auto')&&resume(goal)&&['develop','autoDev'].includes(priorMode))mode='develop'
 const develop=mode==='develop'||mode==='autoDev'
 const changed=new Map(),denied=new Set(),retried=new Set(),answers=new Set(),repairs=new Set()
 const writers=agents.filter(a=>a.tools.includes('edit_project'))
 const title={analysis:t('只分析','Analyze'),plan:t('出方案','Plan'),develop:t('开发实施','Implement'),autoDev:t('自主开发','Autonomous')}[mode]
 const decide=async(agent,question,options,signal,custom=true)=>{
  const answer=await request.ask({decision:true,role:agent.role,question,options,custom},signal)
  signal.throwIfAborted()
  return answer||{index:-1}
 }
 const policy={
  title,mode,develop,denied,changed,decide,root,cycles:0,
  baseline:new Map(),
  beginAttempt(agent){
   if(!agent.tools.includes('edit_project'))return
   policy.baseline=new Map([...changed].map(([file,r])=>[file,r.after]))
  },
  saved(agent,file,before,after){
   policy.verification=undefined
   const first=changed.get(file)?.before??before
   changed.delete(file)
   if(first!==after)changed.set(file,{before:first,after,agent:agent.id})
  },
  async check(agent,text,signal){
   if(!develop||!agent.tools.includes('edit_project'))return
   const files=[...changed].filter(([,record])=>record.agent===agent.id).map(([file])=>file)
   if(files.some(file=>policy.baseline.get(file)!==changed.get(file).after)){
    if(policy.verify){
     const result=await policy.verify(files)
     if(!result&&policy.verification?.failed)return {stop:policy.verification.message}
     if(result){
      policy.verification=result
      if(result.failed&&!repairs.has(agent.id)){
       const choice=await decide(agent,t('验证未通过。可补充报错或指定修复方向，日志不会自动发送给模型。','Verification failed. Provide a correction. Logs are not sent automatically.'),[t('返回开发节点修正','Revise implementation'),t('保留更改并结束','Keep edits and end')],signal)
       repairs.add(agent.id)
       if(choice.index===0||choice.text)return {retry:result.message+' '+(choice.text||'Inspect saved edits and correct the failure without unrelated changes.'),label:t('验证未通过，返回开发节点','Verification failed. Revising.')}
      }
      if(result.failed)return {stop:result.message}
     }
    }
    return
   }
   if(denied.has(agent.id))return {stop:t('权限未获批准，未确认代码改动','Permission declined. No change verified.')}
   const guidance='Implement the complete requested behavior now, from trigger through state and rendered result, with focused edits. Read the target and use edit_project. Do not repeat the review or make unrelated changes. If blocked, explain the exact decision needed. Prior findings: '+text.slice(0,1800)
   if(!retried.has(agent.id)){
    retried.add(agent.id)
    return {retry:guidance,label:t('尚未保存改动，正在转入实施','No changes saved. Starting implementation.')}
   }
   if(!answers.has(agent.id)){
    const choice=await decide(agent,t('尚未检测到保存的改动。要继续实施吗？','No saved changes. Continue implementation?')+'\n'+text.slice(0,240),[t('继续实施','Continue'),t('保留分析并结束','Keep analysis and end')],signal)
    answers.add(agent.id)
    if(choice.index===0||choice.text)return {retry:(choice.text||'')+'\n'+guidance,label:choice.text||t('继续实施','Continue implementation')}
   }
   return {stop:t('未实施 · 没有确认保存的代码改动，后续验证未运行','Not implemented. No verified saved edits. Verification skipped.')}
  },
  async review(agent){
   const choice=await decide(agent,t('检查上方输出后决定下一步','Review the output above'),[t('通过并继续','Approve'),t('结束协作','End workflow')],request.signal)
   if(choice.text)return {feedback:choice.text}
   if(choice.index===0)return {}
  }
 }
 for(const a of agents){
  if(!develop||writers.length)a.tools=a.tools.filter(k=>k!=='propose'&&(develop||k!=='edit_project'))
 }
 if(develop&&!writers.length)policy.missing=t('没有可写入的开发节点。请为开发角色启用项目文件列表和源码改写。','No writer. Enable file listing and source edits on a development role.')
 if(develop&&writers.length){
  const asked=new Map()
  tools.ask_decision={
   spec:{description:'Ask only for a blocking product decision with two concrete choices. Never request permissions, credentials or command approval. Use reasonable defaults for reversible details.',parameters:{type:'object',additionalProperties:false,required:['question','recommended','alternative'],properties:{question:{type:'string'},recommended:{type:'string'},alternative:{type:'string'}}}},
   async run(args,signal,a){
    const [q,r,b]=['question','recommended','alternative'].map(k=>typeof args[k]==='string'?args[k].trim().slice(0,350):'')
    if(!q||!r||!b)return 'Incomplete choices.'
    const key=JSON.stringify([a.id,q,r,b])
    if(asked.has(key))return asked.get(key)
    if(asked.size>=3)return 'Decision budget reached. Defer unresolved issues.'
    const choice=mode==='autoDev'?{index:0}:await decide(a,q,[r,b],signal)
    const answer=choice.text||[r,b][choice.index]
    if(!answer)throw Error(t('已结束协作','Workflow ended'))
    asked.set(key,answer)
    request.event({type:'tool',name:(mode==='autoDev'?t('自动采用 ','Automatic choice '):t('已选择 ','Selected '))+answer})
    return 'Product decision only, no permissions granted: '+answer
   }
  }
  for(const a of writers)a.tools.push('ask_decision')
 }
 return policy
}
module.exports={intent,create,resume}
