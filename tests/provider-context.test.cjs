const test=require('node:test'),assert=require('node:assert/strict')
const {context,editing,dialogue,retained}=require('../codex-chat/provider-context')
const {create}=require('../codex-chat/workflow-policy')
const {recall}=require('../codex-chat/workflow-loop')
test('12 turns survive 480 tool events, reload, images and identical file names',()=>{
 const rows=[]
 for(let i=0;i<13;i++){
  rows.push({type:'user',text:'修改样式'+i,images:[{blob:'image'+i}]})
  for(let j=0;j<40;j++)rows.push({type:'tool',state:'completed',tool:j===39?'fileChange':'read',relative:i+'/src/cluster.css'})
  rows.push({type:'answer',text:'result'+i})
 }
 const loaded=JSON.parse(JSON.stringify(retained(rows)))
 assert.equal(loaded.length,120)
 assert.equal(dialogue(loaded).length,24)
 assert.equal(dialogue(loaded).at(-1).images[0].blob,'image1')
 assert.deepEqual(context(loaded).recent.map(x=>x.saved[0].file),['10/src/cluster.css','11/src/cluster.css','12/src/cluster.css'])
})
test('old logs distinguish read, failed and saved, with no shell output transmitted',()=>{
 const rows=[{type:'user',text:'帮我优化样式哦'},{type:'tool',tool:'read',state:'completed',label:'Overview.tsx',lookup:'cl-overview-link'},
 {type:'tool',tool:'fileChange',state:'failed',label:'cluster.css'},
 {type:'tool',tool:'commandExecution',command:'private shell text',state:'completed'},
 {type:'answer',text:'not a result',partial:true}]
 const c=context(rows)
 assert.equal(c.previous,true)
 assert.deepEqual(c.recent,[{read:[{file:'Overview.tsx',query:'cl-overview-link'}],saved:[],failed:['cluster.css']}])
 assert.equal(dialogue(rows).length,1)
})
test('continuation resumes implementation only from an implementation turn',async()=>{
 const t=x=>x
 const goal='失败了可以继续嘛'
 const rows=[{type:'user',flowAt:1,audience:'test',taskMode:'develop',text:'工单界面交互优化'},
  {type:'teamOutput',role:'开发工程师',state:'complete',text:'已改状态'},
  {type:'teamOutput',role:'测试工程师',state:'failed',text:''}]
 const memory=await recall(goal,rows,'test',{},t)
 assert.equal(memory.interrupted[0].role,'测试工程师')
 const writer=()=>({tools:['edit_project']})
 const dev=writer()
 assert.equal(create(goal,{memory},[dev],{},'',t).develop,true)
 assert.ok(dev.tools.includes('edit_project'))
 for(const input of [{memory,intent:'analysis'},{memory:{...memory,mode:'analysis'}},{}])
  assert.equal(create(goal,input,[writer()],{},'',t).develop,false)
 assert.equal(create('继续，只分析不要修改',{memory},[writer()],{},'',t).develop,false)
 assert.ok(editing(goal,true))
 assert.ok(!editing(goal,false))
 assert.ok(!editing('不要修改，只看一下',true))
})
