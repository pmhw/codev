'use strict'
;(function(root){
 function dependencies(nodes){
  const explicit=nodes.some(node=>Array.isArray(node.after))
  return new Map(nodes.map((node,i)=>[node.id,explicit?[...new Set(node.after||[])]:i?[nodes[i-1].id]:[]]))
 }
 function plan(nodes){
  const parents=dependencies(nodes),depth=new Map(),order=[],waiting=new Set(parents.keys())
  for(const [id,inputs] of parents)for(const input of inputs){
   if(input===id||!parents.has(input))throw Error('无效连线 / Invalid dependency')
  }
  while(waiting.size){
   const ready=[...waiting].filter(id=>parents.get(id).every(input=>depth.has(input)))
   if(!ready.length)throw Error('连线形成循环 / Workflow contains a cycle')
   for(const id of ready){
    depth.set(id,Math.max(0,...parents.get(id).map(input=>depth.get(input)+1)))
    order.push(id);waiting.delete(id)
   }
  }
  const ancestors=new Map()
  for(const id of order){
   ancestors.set(id,new Set(parents.get(id).flatMap(input=>[input,...ancestors.get(input)])))
  }
  return {parents,depth,order,ancestors}
 }
 const api={dependencies,plan}
 if(typeof module==='object'&&module.exports)module.exports=api
 else root.CodevWorkflowGraph=api
})(globalThis)
