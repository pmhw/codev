$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
& ./src/build.ps1
if(!(Test-Path engine.zip)){
 Invoke-WebRequest 'https://github.com/VSCodium/vscodium/releases/download/1.143.17232/VSCodium-win32-x64-1.143.17232.zip' -OutFile engine.zip
}
if((Get-FileHash engine.zip).Hash -ne 'a1090868af8ac0ac04c22d79fdd02246fa115a78daf38a741d8db06df1753c1d'){throw 'Engine checksum mismatch'}
New-Item -ItemType Directory -Force engine,languages | Out-Null
tar.exe -xf engine.zip -C engine
if($LASTEXITCODE){throw 'Engine extraction failed'}
tar.exe -xf languages.tar.gz -C languages
if($LASTEXITCODE){throw 'Language extraction failed'}
npm ci --prefix src --ignore-scripts --no-audit
if($LASTEXITCODE){throw 'Brand tools missing'}
npm ci --prefix codex-chat --ignore-scripts --no-audit --no-fund
if($LASTEXITCODE){throw 'Visual check dependency missing'}
node src/icon.mjs
if($LASTEXITCODE){throw 'Icon build failed'}
node src/brand.cjs engine/resources/app
if($LASTEXITCODE){throw 'Title bar build failed'}
$env:ELECTRON_RUN_AS_NODE='1'
$check=Join-Path $env:TEMP ([guid]::NewGuid().ToString())
& ./engine/VSCodium.exe "$PWD\bootstrap.cjs" $check | Out-Host
if(!(Test-Path "$check\.codev-0.5.10")){throw 'Setup failed'}
Remove-Item Env:ELECTRON_RUN_AS_NODE
7z a -tzip -mx=3 Codev-0.5.10-Windows-x64.zip Codev.exe Codev-blue.ico engine languages assistant codex-chat i18n settings.json bootstrap.cjs codex.cjs README.md
if($LASTEXITCODE){throw 'Packaging failed'}
7z t Codev-0.5.10-Windows-x64.zip
if($LASTEXITCODE){throw 'Verification failed'}
$iscc=Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'
if(!(Test-Path -LiteralPath $iscc)){
 $iscc=(Get-Command ISCC.exe -ErrorAction Stop).Source
}
& $iscc /Qp src\Codev.iss
if($LASTEXITCODE){throw 'Installer compilation failed'}

& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /win32icon:src\Codev.ico /resource:codex-chat\install.ps1,install.ps1 /resource:codex-chat\update.js,update.js /resource:codex-chat\delta.js,delta.js /out:Codev-Update-Repair.exe src\RepairUpdate.cs
if($LASTEXITCODE){throw 'Repair tool compilation failed'}
