import * as R from 'resedit'
import fs from 'node:fs'
const filename='engine/VSCodium.exe',ico=fs.readFileSync('src/Codev.ico')
const exe=R.NtExecutable.from(fs.readFileSync(filename))
const res=R.NtExecutableResource.from(exe)
R.Resource.IconGroupEntry.replaceIconsForResource(res.entries,1,1033,R.Data.IconFile.from(ico).icons.map(i=>i.data))
res.outputResource(exe)
fs.writeFileSync(filename,Buffer.from(exe.generate()))
fs.writeFileSync('Codev-blue.ico',ico)
fs.writeFileSync('engine/resources/app/resources/win32/code.ico',ico)
for(const n of [70,150])fs.copyFileSync('src/code_'+n+'x'+n+'.png','engine/resources/app/resources/win32/code_'+n+'x'+n+'.png')
