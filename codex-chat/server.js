const {spawn}=require('child_process'),readline=require('readline')
class Server{
 constructor(notify=()=>{},approve=async()=>({decision:'decline'}),args=['app-server']){
  this.pending=new Map();this.seq=0
  const exe=require('./cli')()
  const mac=process.platform==='darwin'?{cwd:require('os').homedir(),env:{...process.env,PATH:[require('path').dirname(exe),process.env.PATH,'/opt/homebrew/bin','/usr/local/bin','/usr/bin','/bin'].filter(Boolean).join(':')}}:{}
  const child=this.child=spawn(exe,args,{...mac,windowsHide:true,stdio:['pipe','pipe','ignore']})
  const close=error=>{this.closed=true;for(const p of this.pending.values())p.reject(error);this.pending.clear()}
  child.on('error',close);child.stdin.on('error',close);child.on('exit',()=>close(Error('Codex disconnected')))
  readline.createInterface({input:child.stdout,crlfDelay:Infinity}).on('line',async line=>{
   let m;try{m=JSON.parse(line)}catch{return}
   if(m.method&&m.id!=null){
    try{const result=await approve(m.method,m.params);this.write({id:m.id,result})}
    catch{this.write({id:m.id,error:{code:-32601,message:'Unsupported request'}})}
   }else if(m.method)notify(m.method,m.params||{})
   else if(this.pending.has(m.id)){const p=this.pending.get(m.id);this.pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result)}
  })
  this.ready=this.call('initialize',{clientInfo:{name:'codev',title:'Codev',version:'0.2.0'},capabilities:{experimentalApi:true}}).then(()=>this.write({method:'initialized'}))
 }
 write(m){if(!this.closed)this.child.stdin.write(JSON.stringify(m)+'\n')}
 call(method,params){return new Promise((resolve,reject)=>{
  if(this.closed)return reject(Error('Codex disconnected'))
  const id=++this.seq;const timer=setTimeout(()=>{this.pending.delete(id);reject(Error(method+' timed out'))},45000)
  this.pending.set(id,{resolve:r=>{clearTimeout(timer);resolve(r)},reject:e=>{clearTimeout(timer);reject(e)}});this.write({id,method,params})
 })}
 async request(method,params={}){await this.ready;return this.call(method,params)}
 dispose(){this.child.stdin.end();this.child.kill();this.child.stdout.destroy();this.child.stdin.destroy()}
}
module.exports=Server

