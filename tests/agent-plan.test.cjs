const test=require('node:test'),assert=require('node:assert/strict')
const {kind,guidance,allowed,tracker,checkCommand,syntax}=require('../codex-chat/agent-plan')

test('separate new builds, maintenance and inspection, with no escalation from a follow-up',()=>{
 assert.equal(kind('帮我做一个记账应用'),'build')
 assert.equal(kind('升级现有模块，兼容旧接口'),'maintain')
 assert.equal(kind('失败了可以继续嘛',true),'maintain')
 assert.equal(kind('只分析不要修改',true),'inspect')
 assert.equal(allowed('inspect','','run_command'),false)
 assert.equal(allowed('inspect','','edit_file'),false)
 assert.equal(allowed('build','不要执行任何命令','run_command'),false)
 assert.equal(allowed('build','不要执行任何命令','edit_file'),true)
 assert.match(guidance('maintain'),/regression tests/)
})
test('syntax checks parse without executing and skip unsupported formats',()=>{
 assert.equal(syntax('demo.cjs','throw Error("never run")').ok,true)
 assert.equal(syntax('demo.cjs','const x = ;').ok,false)
 assert.equal(syntax('demo.json','{bad}').ok,false)
 assert.equal(syntax('demo.js','export let x=42'),undefined)
 assert.equal(syntax('app.ts','type X = string'),undefined)
})
test('progress counts distinct saves and invalidates earlier checks after later edits',()=>{
 let result
 const p=tracker('maintain',true,x=>result=x.plan.map(i=>i.status))
 const edit={name:'edit_file',edit:true,file:'app.cjs'}
 const check={name:'run_command',shell:true,summary:'node --test'}
 const step=(job,code,parsed)=>{p.start(job);p.finish(job,code,parsed)}
 step({name:'read_file'},0)
 step(edit,1)
 assert.equal(result[1],'inProgress')
 step(edit,0,{ok:false})
 assert.equal(p.problems(),true)
 step(edit,0,{ok:true})
 step(check,1)
 assert.deepEqual(result,['completed','completed','completed','failed'])
 step(check,0)
 assert.equal(result[3],'completed')
 step(edit,0,{ok:true})
 p.end()
 assert.equal(result[3],'pending')
 assert.equal(checkCommand('echo npm test'),false)
 assert.equal(checkCommand('node --test && echo ok'),false)
 assert.equal(checkCommand('npm run build'),true)
})
test('Old interrupted loading request recovers development intent while explicit inspection stays read-only',()=>{
 const goal='云更新面板界面加载数据的时候制作一些加载动画'
 const {context}=require('../codex-chat/provider-context')
 const {intent}=require('../codex-chat/workflow-policy')
 assert.equal(kind(goal),'maintain')
 assert.equal(intent(goal),'develop')
 const first={type:'user',text:goal,implement:false}
 const interrupted={type:'answer',text:'**执行中断 · 本轮工具额度已用完**'}
 assert.equal(kind('继续',context([first,interrupted]).previous),'maintain')
 assert.equal(context([first,{type:'answer',text:'这里是方案'}]).previous,false)
 assert.equal(kind('只分析如何制作一些加载动画'),'inspect')
 assert.equal(kind('不要制作加载动画'),'inspect')
 assert.equal(kind('帮我加点动效'),'maintain')
})
