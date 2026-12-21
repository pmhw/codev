param([string]$Root,[string]$ProfileDir,[switch]$Handshake,[switch]$Probe)
if($Probe){Write-Output 'Codev-ready';exit 0}
$ErrorActionPreference='Stop'
$stage=Join-Path $PSScriptRoot 'stage'
$old=Join-Path $PSScriptRoot 'previous'
$launcher=Join-Path $Root 'Codev.exe'
$editor=Join-Path $Root 'engine\VSCodium.exe'
$metadata=@('extensions\extensions.json','data\languagepacks.json','data\User\settings.json')
$profileBackup=Join-Path $PSScriptRoot 'profile-backup'
$exitCode=0
$installed=@()
$moved=@()
function Move-Payload($source,$folder){
 $dest=Join-Path $folder (Split-Path $source -Leaf)
 for($attempt=0;;$attempt++){
  try{
   if([IO.Directory]::Exists($source)){[IO.Directory]::Move($source,$dest)}
   else{[IO.File]::Move($source,$dest)}
   return
  }catch{
   if($attempt -ge 20 -or (Test-Path -LiteralPath $dest) -or !(Test-Path -LiteralPath $source)){throw}
   Start-Sleep -Milliseconds 500
  }
 }
}
function Get-EditorProcesses {Get-Process VSCodium -ErrorAction SilentlyContinue | Where-Object Path -eq $editor}
function Start-RestoredEditor {Start-Process -FilePath $launcher -ArgumentList '--restore' -WindowStyle Hidden -WorkingDirectory $Root}
try{
 foreach($item in 'Codev.exe','engine','codex-chat','assistant','languages','bootstrap.cjs','settings.json','i18n','codex.cjs'){
  if(!(Test-Path -LiteralPath (Join-Path $stage $item))){throw "Incomplete release: $item"}
 }
 $version=(Get-Content -LiteralPath (Join-Path $stage 'codex-chat\package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
 if($version -notmatch '^\d+\.\d+\.\d+$'){throw 'Invalid package version'}
 $mark=Join-Path $ProfileDir ".codev-$version"
 $hadMark=Test-Path -LiteralPath $mark
 'ready' | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'ready')
 if($Handshake){
  $go=Join-Path $PSScriptRoot 'proceed'
  for($i=0;$i -lt 200 -and !(Test-Path -LiteralPath $go);$i++){Start-Sleep -Milliseconds 100}
  if(!(Test-Path -LiteralPath $go)){throw 'Update handoff cancelled'}
 }
 for($i=0;$i -lt 240 -and (Get-EditorProcesses);$i++){Start-Sleep -Milliseconds 500}
 if(Get-EditorProcesses){throw 'Editor shutdown canceled'}
 New-Item -ItemType Directory -Path $old | Out-Null
 New-Item -ItemType Directory -Path $profileBackup | Out-Null
 foreach($file in $metadata){
  $from=Join-Path $ProfileDir $file
  if(Test-Path -LiteralPath $from){Copy-Item -LiteralPath $from -Destination $profileBackup}
 }
 Get-Process Codev -ErrorAction SilentlyContinue | Where-Object Path -eq $launcher | Stop-Process -Force
 Start-Sleep -Milliseconds 900
 foreach($item in 'Codev.exe','engine','codex-chat','assistant','languages','bootstrap.cjs','settings.json','i18n','codex.cjs','Codev-blue.ico'){
  $src=Join-Path $stage $item
  if(!(Test-Path -LiteralPath $src)){continue}
  $target=Join-Path $Root $item
  if(Test-Path -LiteralPath $target){Move-Payload $target $old;$moved+=$item}
  Move-Payload $src $Root
  $installed+=$item
 }
 $setup=Start-Process $launcher -WorkingDirectory $Root -ArgumentList '--setup' -WindowStyle Hidden -PassThru -Wait
 if($setup.ExitCode -ne 0){throw 'Setup failed'}
 Start-RestoredEditor
 for($i=0;$i -lt 40 -and !(Get-EditorProcesses);$i++){Start-Sleep -Milliseconds 500}
 if(!(Get-EditorProcesses)){throw 'Startup failed'}
 'OK' | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $ProfileDir 'update.log')
}catch{
 $exitCode=1
 ($_.Exception.Message+' at line '+$_.InvocationInfo.ScriptLineNumber) | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $ProfileDir 'update.log')
 if((Test-Path $old) -and !(Get-EditorProcesses)){
  Get-Process Codev -ErrorAction SilentlyContinue | Where-Object Path -eq $launcher | Stop-Process -Force
  Start-Sleep -Milliseconds 500
  foreach($item in $installed){Move-Payload (Join-Path $Root $item) $stage}
  foreach($item in $moved){Move-Payload (Join-Path $old $item) $Root}
  foreach($file in $metadata){
   $from=Join-Path $profileBackup (Split-Path $file -Leaf)
   if(Test-Path -LiteralPath $from){Copy-Item -LiteralPath $from -Destination (Join-Path $ProfileDir $file) -Force}
  }
  if(!$hadMark -and (Test-Path -LiteralPath $mark)){Remove-Item -LiteralPath $mark -Force}
  Start-RestoredEditor
 }
}finally{
 Remove-Item -LiteralPath (Join-Path $ProfileDir 'update.lock') -ErrorAction SilentlyContinue
}
exit $exitCode
