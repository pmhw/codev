param([string]$Root,[string]$ProfileDir)
$ErrorActionPreference='Stop'
$stage=Join-Path $PSScriptRoot 'stage'
$old=Join-Path $PSScriptRoot 'previous'
$launcher=Join-Path $Root 'Codev.exe'
$editor=Join-Path $Root 'engine\VSCodium.exe'
$metadata=@('extensions\extensions.json','data\languagepacks.json','data\User\settings.json')
$installed=@()
$moved=@()
function Get-EditorProcesses {Get-Process VSCodium -ErrorAction SilentlyContinue | Where-Object Path -eq $editor}
function Start-RestoredEditor {Start-Process -FilePath $launcher -ArgumentList '--restore' -WindowStyle Hidden -WorkingDirectory $Root}
try{
 foreach($item in 'Codev.exe','engine','codex-chat','assistant','languages','bootstrap.cjs','settings.json','i18n','codex.cjs'){
  if(!(Test-Path -LiteralPath (Join-Path $stage $item))){throw "Incomplete release: $item"}
 }
 for($i=0;$i -lt 240 -and (Get-EditorProcesses);$i++){Start-Sleep -Milliseconds 500}
 if(Get-EditorProcesses){throw 'Editor shutdown canceled'}
 New-Item -ItemType Directory -Path $old | Out-Null
 foreach($file in $metadata){
  $from=Join-Path $ProfileDir $file
  if(Test-Path -LiteralPath $from){Copy-Item -LiteralPath $from -Destination $old}
 }
 Get-Process Codev -ErrorAction SilentlyContinue | Where-Object Path -eq $launcher | Stop-Process -Force
 Start-Sleep -Milliseconds 900
 foreach($item in 'Codev.exe','engine','codex-chat','assistant','languages','bootstrap.cjs','settings.json','i18n','codex.cjs','Codev-blue.ico'){
  $src=Join-Path $stage $item
  if(!(Test-Path -LiteralPath $src)){continue}
  $target=Join-Path $Root $item
  if(Test-Path -LiteralPath $target){Move-Item -LiteralPath $target -Destination $old;$moved+=$item}
  Move-Item -LiteralPath $src -Destination $Root
  $installed+=$item
 }
 $setup=Start-Process $launcher -ArgumentList '--setup' -WindowStyle Hidden -PassThru -Wait
 if($setup.ExitCode -ne 0){throw 'Setup failed'}
 Start-RestoredEditor
 for($i=0;$i -lt 40 -and !(Get-EditorProcesses);$i++){Start-Sleep -Milliseconds 500}
 if(!(Get-EditorProcesses)){throw 'Startup failed'}
 'OK' | Set-Content (Join-Path $ProfileDir 'update.log')
}catch{
 $_.Exception.Message | Set-Content (Join-Path $ProfileDir 'update.log')
 if((Test-Path $old) -and !(Get-EditorProcesses)){
  Get-Process Codev -ErrorAction SilentlyContinue | Where-Object Path -eq $launcher | Stop-Process -Force
  Start-Sleep -Milliseconds 500
  foreach($item in $installed){Move-Item -LiteralPath (Join-Path $Root $item) -Destination $stage}
  foreach($item in $moved){Move-Item -LiteralPath (Join-Path $old $item) -Destination $Root}
  foreach($file in $metadata){
   $from=Join-Path $old (Split-Path $file -Leaf)
   if(Test-Path -LiteralPath $from){Copy-Item -LiteralPath $from -Destination (Join-Path $ProfileDir $file) -Force}
  }
  Start-RestoredEditor
 }
}finally{
 Remove-Item -LiteralPath (Join-Path $ProfileDir 'update.lock') -ErrorAction SilentlyContinue
}
