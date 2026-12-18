param([string]$scriptPath,[string]$mode='ok')
$ErrorActionPreference='Stop'
$base=Join-Path $PSScriptRoot ("Codev update "+[guid]::NewGuid())
$root="$base\app";$state="$base\profile";$stage="$base\stage"
New-Item -ItemType Directory -Path "$state\data\User","$state\extensions" |Out-Null
Set-Content "$state\data\User\settings.json" 'personal'
Set-Content "$state\extensions\extensions.json" 'original'
Copy-Item -LiteralPath $scriptPath -Destination "$base\install.ps1"
@'
using System;
using System.IO;
using System.Diagnostics;
class Launcher {
 static int Main(string[] args){
 string dir=AppDomain.CurrentDomain.BaseDirectory;
 if(args.Length==0){System.Threading.Thread.Sleep(2000);return 0;}
 if(args[0]=="--setup"){
 if(File.Exists(dir+"fail")){
 File.WriteAllText(dir+@"..\profile\extensions\extensions.json","changed");
 File.WriteAllText(dir+@"..\profile\.codev-0.5.4","0.5.4");
 return 1;
 }
 return 0;
 }
 Process.Start(dir+@"engine\VSCodium.exe");
 return 0;
 }
}
'@ | Set-Content "$base\dummy.cs"
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe "/out:$base\dummy.exe" "$base\dummy.cs"
foreach($path in $root,$stage){
 foreach($item in 'engine','assistant','codex-chat','languages','i18n'){New-Item -ItemType Directory -Path "$path\$item"|Out-Null}
 foreach($item in 'settings.json','bootstrap.cjs','codex.cjs'){Set-Content "$path\$item" (Split-Path $path -Leaf)}
 Copy-Item "$base\dummy.exe" "$path\Codev.exe"
 Copy-Item "$base\dummy.exe" "$path\engine\VSCodium.exe"
}
Set-Content "$stage\codex-chat\package.json" '{"version":"0.5.4"}'
if($mode -eq 'fail'){Set-Content "$root\fail" '1'}
$proc=Start-Process -FilePath powershell.exe -ArgumentList "-NoProfile -NonInteractive -File `"$base\install.ps1`" `"$root`" `"$state`" -Handshake" -PassThru -WindowStyle Hidden
for($i=0;$i -lt 100 -and !(Test-Path "$base\ready") -and !$proc.HasExited;$i++){Start-Sleep -Milliseconds 100}
if(!(Test-Path "$base\ready")){throw 'No handoff'}
if((Get-Content "$root\settings.json") -ne 'app'){throw 'Started before handoff'}
if($mode -eq 'ok'){$held=[IO.File]::OpenRead("$root\settings.json")}
try{
 Set-Content "$base\proceed" 'ok'
 if($held){Start-Sleep -Milliseconds 3000}
}finally{if($held){$held.Dispose()}}
if(!$proc.WaitForExit(30000)){throw 'Installer timed out'}
$code=$proc.ExitCode
Get-Process VSCodium -ErrorAction SilentlyContinue | Where-Object Path -eq "$root\engine\VSCodium.exe" | Wait-Process -Timeout 10
Get-Content "$state\update.log","$root\settings.json","$state\data\User\settings.json","$state\extensions\extensions.json"
"exit=$code marker=$(Test-Path "$state\.codev-0.5.4")"
