const fs=require('fs'),path=require('path'),crypto=require('crypto')
const MAX=20*1024*1024
function format(b){
 if(!Buffer.isBuffer(b)||!b.length||b.length>MAX)return
 if(b.subarray(0,8).toString('hex')==='89504e470d0a1a0a')return 'png'
 if(b.subarray(0,3).toString('hex')==='ffd8ff')return 'jpeg'
 if(/^GIF8[79]a/.test(b.subarray(0,6).toString()))return 'gif'
 if(b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP')return 'webp'
}
function decode(src){
 if(typeof src!=='string'||src.length>MAX*1.34||!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(src))return
 const b=Buffer.from(src.slice(src.indexOf(',')+1),'base64')
 if(format(b))return b
}
const key=s=>crypto.createHash('sha256').update(s).digest('hex')
function createGallery(){
 const refs=new Map()
 function register(c){
  let file,src,name
  if(c.type==='localImage'&&typeof c.path==='string'){
   file=c.path.replace(/^\\\\\?\\/,'')
   if(!path.isAbsolute(file)||file.startsWith('\\\\')||!/[.](png|jpe?g|webp|gif)$/i.test(file))return
   name=path.basename(file)
  }else if(c.type==='image'&&typeof c.url==='string'&&/^data:image\/(png|jpeg|webp|gif);base64,/i.test(c.url)){
   src=c.url;name='Image'
  }else return
  const id=key(file||src)
  refs.set(id,{file,src})
  return {id,name}
 }
 async function read(id){
  const ref=refs.get(id)
  if(!ref)return
  try{
   let bytes
   if(ref.file){
    const st=await fs.promises.stat(ref.file)
    if(!st.isFile()||st.size>MAX)return
    bytes=await fs.promises.readFile(ref.file)
   }else bytes=decode(ref.src)
   const type=format(bytes)
   if(type)return 'data:image/'+type+';base64,'+bytes.toString('base64')
  }catch{}
 }
 function pasted(src){
  const bytes=decode(src)
  if(!bytes)throw Error('PNG / JPEG / GIF / WebP · 20 MB')
  const input={type:'image',url:src}
  return {name:'clipboard-'+key(bytes).slice(0,8)+'.'+format(bytes),input,preview:register(input)}
 }
 function describe(a){return {name:a.name,preview:a.preview||register(a.input)}}
 function prune(tabs){
  const keep=new Set()
  for(const a of tabs.values()){
   for(const item of a.attached)if(item.preview)keep.add(item.preview.id)
   for(const r of a.rows)for(const item of r.images||[])keep.add(item.id)
  }
  for(const [id,ref] of refs)if(ref.src&&!keep.has(id))refs.delete(id)
 }
 return {register,read,pasted,describe,prune}
}
module.exports={createGallery,format}
