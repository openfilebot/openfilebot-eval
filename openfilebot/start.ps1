$ErrorActionPreference = 'Stop'
$node = (Get-Command node.exe).Source
$log = 'sweep-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log'
if (Test-Path "$PSScriptRoot\STOP") { throw 'Remove STOP to resume.' }
$result = Invoke-CimMethod Win32_Process -MethodName Create -Arguments @{
  CommandLine = ('cmd.exe /d /s /c ""{0}" run.mjs --watch >>"{1}" 2>&1"' -f $node, $log)
  CurrentDirectory = $PSScriptRoot
}
if ($result.ReturnValue -ne 0) { throw "Launch failed: $($result.ReturnValue)" }
Write-Output "Launcher PID $($result.ProcessId), log $log. Check results/worker.pid for the Node PID."
