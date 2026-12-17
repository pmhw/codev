const test=require('node:test'),assert=require('node:assert/strict')
const {resolveMac}=require('../codex-chat/cli')
const home='/Users/Test User'
const files=new Set()
const io={
 statSync:file=>({isFile:()=>files.has(file)}),
 accessSync:file=>{if(file==='/usr/local/bin/codex')throw Error('not executable')},
 readdirSync:()=>['v9','v22']
}
test('macOS Finder PATH, custom locations and missing CLI',()=>{
 const resolve=(override='',PATH='/usr/bin:/bin')=>resolveMac(home,{PATH},override,io)
 files.add('/usr/local/bin/codex')
 assert.throws(()=>resolve(),{code:'CODEV_NO_CODEX'})
 for(const f of ['/.nvm/versions/node/v9/bin/codex','/.nvm/versions/node/v22/bin/codex','/.local/bin/codex','/Applications/Codex.app/Contents/Resources/codex']){
  files.add(home+f)
  assert.equal(resolve(),home+f)
 }
 files.add(home+'/My Tools/codex')
 assert.equal(resolve('~/My Tools/codex'),home+'/My Tools/codex')
 assert.throws(()=>resolve('relative/codex'))
 assert.equal(require('../assistant/cli').resolveMac(home,{},'',io),resolve())
})
