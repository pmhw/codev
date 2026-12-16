'use strict'
const {crc32}=require('node:zlib')
const xml=value=>String(value??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c])
function zip(entries){
 const blocks=[],directory=[]
 let offset=0,size=0
 for(const [name,body] of Object.entries(entries)){
  const filename=Buffer.from(name),file=Buffer.from(body)
  const crc=crc32(file),header=Buffer.alloc(30),record=Buffer.alloc(46)
  header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4)
  header.writeUInt32LE(crc,14);header.writeUInt32LE(file.length,18);header.writeUInt32LE(file.length,22);header.writeUInt16LE(filename.length,26)
  record.writeUInt32LE(0x02014b50);record.writeUInt16LE(20,4);record.writeUInt16LE(20,6)
  record.writeUInt32LE(crc,16);record.writeUInt32LE(file.length,20);record.writeUInt32LE(file.length,24);record.writeUInt16LE(filename.length,28);record.writeUInt32LE(offset,42)
  blocks.push(header,filename,file);directory.push(record,filename)
  offset+=header.length+filename.length+file.length;size+=record.length+filename.length
 }
 const end=Buffer.alloc(22),count=Object.keys(entries).length
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(count,8);end.writeUInt16LE(count,10);end.writeUInt32LE(size,12);end.writeUInt32LE(offset,16)
 return Buffer.concat([...blocks,...directory,end])
}
const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
const rel=(target,type)=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+office+type+'" Target="'+target+'"/></Relationships>'
function packageFiles(main,type,more={}){
 return zip({
  '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/'+main+'" ContentType="application/vnd.openxmlformats-officedocument.'+type+'+xml"/>'+(type.startsWith('spreadsheet')?'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>':'')+'</Types>',
  '_rels/.rels':rel(main,'officeDocument'),...more
 })
}
function word(text){
 const body=text.split(/\r?\n/).map(line=>{
  const heading=/^#{1,6}\s/.test(line)
  return '<w:p><w:r>'+(heading?'<w:rPr><w:b/><w:sz w:val="30"/></w:rPr>':'')+'<w:t xml:space="preserve">'+xml(line.replace(/^#{1,6}\s+/,''))+'</w:t></w:r></w:p>'
 }).join('')
 return packageFiles('word/document.xml','wordprocessingml.document.main',{'word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr/></w:body></w:document>'})
}
function workbook(rows){
 const sheet=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map(value=>typeof value==='number'&&Number.isFinite(value)?'<c><v>'+value+'</v></c>':'<c t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>').join('')+'</row>').join('')
 return packageFiles('xl/workbook.xml','spreadsheetml.sheet.main',{
  'xl/workbook.xml':'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="'+office.slice(0,-1)+'"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':rel('worksheets/sheet1.xml','worksheet'),
  'xl/worksheets/sheet1.xml':'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+sheet+'</sheetData></worksheet>'
 })
}
module.exports={word,workbook}
