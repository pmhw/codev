'use strict'
const {endpoint}=require('./team-engine')

function entries(records){
 if(!Array.isArray(records))return []
 return records.flatMap(p=>p.models.filter(name=>!p.disabled?.includes(name)).map(name=>({
  id:'api:'+p.id+':'+encodeURIComponent(name),label:name,provider:p.id,
  desc:new URL(p.base).host,levels:[]
 })))
}
async function complete(a,key,messages,signal,append){
 const response=await fetch(endpoint(a.base),{method:'POST',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(180000)]),
  headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},
  body:JSON.stringify({model:a.model,messages,stream:true})})
 if(!response.ok){await response.body?.cancel();throw Error('HTTP '+response.status+' · '+a.model)}
 if(!response.headers.get('content-type')?.includes('text/event-stream')){
  const result=await response.json().catch(()=>{throw Error('Invalid API response')})
  const content=result.choices?.[0]?.message?.content
  if(typeof content==='string')append(content)
  return
 }
 let pending='',finished=false
 const decoder=new TextDecoder()
 function consume(line){
  if(!line.startsWith('data:'))return
  const raw=line.slice(5).trim()
  if(!raw)return
  if(raw==='[DONE]'){finished=true;return}
  let data
  try{data=JSON.parse(raw)}catch{throw Error('Invalid API stream')}
  if(data.error)throw Error('API stream error')
  const part=data.choices?.[0]
  if(typeof part?.delta?.content==='string')append(part.delta.content)
  if(part?.finish_reason)finished=true
 }
 for await(const chunk of response.body){
  pending+=decoder.decode(chunk,{stream:true})
  const lines=pending.split('\n');pending=lines.pop()
  for(const line of lines)consume(line)
  if(finished)return
 }
 consume(pending+decoder.decode())
 if(!finished)throw Error('API stream interrupted')
}
module.exports={entries,complete}
