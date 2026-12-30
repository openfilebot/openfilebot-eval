$ErrorActionPreference='Stop'
if (Test-Path "$PSScriptRoot\CAMPAIGN_STOP") {throw 'Campaign paused'}
$node=(Get-Command node.exe).Source
$r=Invoke-CimMethod Win32_Process -MethodName Create -Arguments @{
  CommandLine=('cmd.exe /d /s /c ""{0}" week.mjs >>week.log 2>&1"' -f $node)
  CurrentDirectory=$PSScriptRoot
}
if ($r.ReturnValue -ne 0) {throw 'Could not start campaign'}
Write-Output "Campaign launcher PID $($r.ProcessId)"
