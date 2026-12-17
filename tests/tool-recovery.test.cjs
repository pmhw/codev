const test=require('node:test'),assert=require('node:assert/strict')
const {complete}=require('../codex-chat/team-engine')
const agent={base:'https://api.deepseek.com',model:'deepseek-flash'}
function fixture(t,reason){
 const original=global.fetch,calls=[]
 t.after(()=>global.fetch=original)
 global.fetch=async(url,init)=>{
  calls.push(JSON.parse(init.body))
  if(calls.length===1)return Response.json({error:{message:reason}},{status:400})
  return Response.json({choices:[{message:{content:'ok'}}]})
 }
 const messages=[{role:'user',content:'original request'}]
 for(let n=0;n<57;n++)messages.push({role:'assistant',reasoning_content:'fixture',tool_calls:[{id:String(n),type:'function',function:{name:'read_file',arguments:'{}'}}]},
  {role:'tool',tool_call_id:String(n),content:'read result'})
 return {calls,run:()=>complete(agent,'',messages,[{type:'function'}],new AbortController().signal)}
}
test('57 tool turns: recover context overflow without splitting calls',async t=>{
 const {calls,run}=fixture(t,'maximum context length exceeded')
 assert.equal((await run()).content,'ok')
 const m=calls[1].messages
 assert.equal(m[0].content,'original request')
 assert.equal(m.at(-1).tool_call_id,'56')
 assert.equal(m.length,10)
 for(let i=2;i<m.length;i+=2)assert.equal(m[i].tool_calls[0].id,m[i+1].tool_call_id)
})
test('DeepSeek reasoning mismatch retains tools and limits fallback to this history',async t=>{
 const {calls,run}=fixture(t,'missing reasoning_content')
 await run();await run()
 assert.equal(calls[0].thinking,undefined)
 for(const body of calls.slice(1)){
  assert.equal(body.thinking.type,'disabled')
  assert.equal(body.tools.length,1)
  assert.equal(body.messages.length,115)
  assert.ok(!body.messages.some(m=>m.reasoning_content))
 }
})
test('unrelated 400 errors are masked and not retried',async t=>{
 const {calls,run}=fixture(t,'invalid model token=privateValue')
 await assert.rejects(run,e=>e.message.includes('invalid model')&&!e.message.includes('privateValue'))
 assert.equal(calls.length,1)
})
