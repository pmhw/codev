'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {detect,candidates,table}=require('../codex-chat/deliverables')
const {word,workbook}=require('../codex-chat/office-files')
function entries(bytes){
 const files=new Map()
 for(let offset=0;bytes.readUInt32LE(offset)===0x04034b50;){
  const length=bytes.readUInt32LE(offset+18),nameLength=bytes.readUInt16LE(offset+26)
  const start=offset+30+nameLength
  files.set(bytes.toString('utf8',offset+30,start),bytes.toString('utf8',start,start+length))
  offset=start+length
 }
 return files
}
test('Deliverable classification and ambiguous workflow selection',()=>{
 assert.deepEqual(detect('开发一个程序并提供 Word 和 PDF'),['docx','pdf','code'])
 const ws=[{id:'reports',category:'xlsx',count:2},{id:'documents',category:'docx',count:3}]
 assert.equal(candidates(ws,detect('做 Excel 报表')).match.id,'reports')
 assert.equal(candidates(ws,detect('做 Excel 报表和 Word')).match,null)
 assert.deepEqual(candidates(ws,detect('开发代码')).choices,ws)
})
test('Office outputs preserve data and never interpret spreadsheet strings as formulas',()=>{
 assert.throws(()=>table('{"columns":["a"],"rows":[["x","y"]]}'),/Invalid table/)
 const rows=table('{"columns":["项目","金额"],"rows":[["项目 A",12],["=1+1",4]]}')
 const sheet=entries(workbook(rows)).get('xl/worksheets/sheet1.xml')
 assert.match(sheet,/<v>12<\/v>/)
 assert.match(sheet,/<t xml:space="preserve">=1\+1<\/t>/)
 assert.doesNotMatch(sheet,/<f>/)
 assert.match(entries(word('# 项目方案\nR&D <验收>')).get('word/document.xml'),/R&amp;D &lt;验收&gt;/)
})
