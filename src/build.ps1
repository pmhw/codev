$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /platform:x64 /target:winexe /win32icon:src\Codev.ico /out:Codev.exe src\Codev.cs
if($LASTEXITCODE){throw 'Launcher compilation failed'}
