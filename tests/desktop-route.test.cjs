const {test}=require('node:test')
const assert=require('node:assert/strict')
const {selectedRoute}=require('../codex-chat/session')
const id='11111111-2222-3333-4444-555555555555'
const row=route=>({value:JSON.stringify({route})})
test('desktop scopes pointing to one chat resolve to one binding',()=>{
 assert.equal(selectedRoute([row('/local/'+id),row('/local/'+id+'?a=1')]),id)
 assert.equal(selectedRoute([{value:JSON.stringify('/local/'+id)}]),id)
})
test('conflicting desktop bindings never select a random project',()=>{
 assert.equal(selectedRoute([row('/local/'+id),row('/local/'+id.replace('1','2'))]),undefined)
 assert.equal(selectedRoute([row('/'),{value:'bad'}]),undefined)
})
