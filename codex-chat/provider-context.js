'use strict'
const {intent,resume}=require('./workflow-policy')

// Keep the conversation window independent of tool volume.
function start(rows){
 let turns=0
 for(let i=rows.length-1;i>=0;i--){
  if(rows[i].type==='user'&&rows[i].flowAt===undefined&&++turns===12)return i
 }
 return 0
}
function retained(rows){
 let tools=0
 const from=start(rows)
 const keep=[]
 for(let i=rows.length-1;i>=from;i--){
  const row=rows[i]
  if(row.type==='tool'&&++tools>96)continue
  keep.push(row)
 }
 return keep.reverse()
}
function editing(text,previous=false){
 const goal=text.trim()
 if(/不要(?:改|动|写)|只(?:分析|看|问|读|评审)|先别|不(?:用|要)修改|do not (?:edit|change)|read.only/i.test(goal))return false
 if(resume(goal)||/^(?:还没改|没有改动|没生效)[哦啊。！! ]*$/.test(goal))return previous
 if(/^(?:为什么|如何|怎么|是否|能不能)|[?？]$|\b(?:how|why|should|can)\b/i.test(goal))return false
 return intent(goal)==='develop'||/(?:这|这里|此处|这个).{0,6}应该(?:显示|展示|改成|用|是)/.test(goal)
}
function context(rows){
 const tasks=[]
 let goal=''
 for(const r of rows.slice(start(rows))){
  if(r.flowAt!==undefined)continue
  if(r.type==='user'){
   goal=r.text||''
   tasks.push({implement:r.implement??editing(r.text||'',tasks.at(-1)?.implement),read:[],saved:[],failed:[]})
   continue
  }
  const t=tasks.at(-1)
  // Older versions saved false for implementation requests routed to the 20-call path.
  // Reclassify only interrupted Agent turns, never an ordinary read-only answer.
  if(t&&r.type==='answer'&&/^\*\*(?:执行中断 · 本轮工具额度已用完|Interrupted · Tool budget exhausted)/.test(r.text||'')&&editing(goal))t.implement=true
  if(!t||r.type!=='tool')continue
  const file=r.relative||r.label
  if(!file||!['read','fileChange'].includes(r.tool))continue
  if(r.state==='completed'){
   const list=r.tool==='fileChange'?t.saved:t.read
   list.push({file,query:r.lookup})
  }else if(r.state==='failed')t.failed.push(file)
 }
 return {previous:!!tasks.at(-1)?.implement,recent:tasks.slice(-3).map(t=>({
  read:t.read.slice(-8),saved:t.saved.slice(-8),failed:t.failed.slice(-3)
 })).filter(t=>t.read.length||t.saved.length||t.failed.length)}
}
function dialogue(rows){
 const list=rows.slice(start(rows)).filter(r=>r.flowAt===undefined&&(r.text||r.images?.length)&&['user','answer'].includes(r.type)&&!r.partial)
 let budget=42000
 return list.reverse().map(r=>{
  const text=r.text||'',limit=Math.min(Math.max(budget,480),r.type==='user'?7500:3500)
  const excerpt=text.length<=limit?text:text.slice(0,limit-240)+'\n[…]\n'+text.slice(-220)
  budget-=excerpt.length
  return {...r,text:excerpt}
 })
}
module.exports={retained,editing,context,dialogue}
