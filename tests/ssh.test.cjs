const test=require('node:test'),assert=require('node:assert/strict')
const {parseTarget}=require('../codex-chat/ssh')
test('SSH targets preserve configured defaults and normalize ports',()=>{
 assert.deepEqual(parseTarget('office').args,['--','office'])
 for(const s of ['ssh -p 2222 dev@host','dev@host:2222','ssh dev@host -p 2222']){
  assert.deepEqual(parseTarget(s),{label:'dev@host:2222',args:['-p','2222','-l','dev','--','host']})
 }
 assert.deepEqual(parseTarget('dev@[::1]:22').args,['-p','22','-l','dev','--','::1'])
})
test('SSH address field refuses inline credentials, commands and invalid ports',()=>{
 for(const s of ['','dev:pass@host','host:0','host:65536','ssh -p 22 host:33','ssh host ls','host\nls','-V','ssh -i path host','[abc]','test;ls'])assert.equal(parseTarget(s),undefined)
})
