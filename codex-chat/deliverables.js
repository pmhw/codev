'use strict'
const formats={
 xlsx:/xlsx|excel|电子表格|报表|数据表|spreadsheet/i,
 docx:/docx|\bword\b|可编辑文档|实施方案|说明书/i,
 pdf:/\bpdf\b|打印版/i,
 code:/程序开发|代码开发|开发|修复|重构|实现|源码|代码|\b(?:code|implement|refactor|bugfix)\b/i,
 markdown:/markdown|\.md\b/i
}
function detect(text){
 const types=Object.entries(formats).filter(([,pattern])=>pattern.test(text)).map(([id])=>id)
 return types.length?types:['markdown']
}
function candidates(workflows,types){
 const rank=id=>types.indexOf(id)
 const hits=workflows.filter(w=>w.count&&rank(w.category)>=0)
 return {match:hits.length===1?hits[0]:null,choices:hits.length?hits:workflows.filter(w=>w.count)}
}
function table(text){
 const data=JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/gi,'').trim())
 if(!Array.isArray(data.columns)||!data.columns.length||data.columns.length>50||!data.columns.every(x=>typeof x==='string'&&x.trim())||!Array.isArray(data.rows)||!data.rows.length||data.rows.length>5000)throw Error('Invalid table structure')
 const rows=[data.columns,...data.rows]
 if(rows.some(r=>!Array.isArray(r)||r.length!==data.columns.length||r.some(x=>x!==null&&typeof x!=='string'&&typeof x!=='number'&&typeof x!=='boolean')))throw Error('Invalid table rows')
 return rows
}
module.exports={detect,candidates,table}
