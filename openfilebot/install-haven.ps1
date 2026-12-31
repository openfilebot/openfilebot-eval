$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$dest = '/data/openfilebot-eval'
function Check { if ($LASTEXITCODE -ne 0) { throw "Container installation failed ($LASTEXITCODE)" } }
foreach ($f in 'results/api.lock','results/api-requests.json') {
  if (Test-Path $f) { throw "Reconcile host $f before migrating" }
}
$archive = "ofb-" + [guid]::NewGuid() + ".tar"
try {
  $files = @(git ls-files -- curation)
  $files = $files | Sort-Object -Unique
  Check
  tar.exe -cf $archive @files
  Check
  wslc exec haven-mausbot mkdir -p -m 700 $dest
  Check
  wslc exec -w $dest haven-mausbot test ! -e results/api.lock
  Check
  wslc cp $archive "haven-mausbot:$dest/"
  Check
  wslc exec -w $dest haven-mausbot tar -xf $archive
  Check
  wslc exec -w $dest haven-mausbot rm $archive
  Check
  wslc exec -w "$dest/curation" haven-mausbot npm ci --ignore-scripts --no-audit --no-fund
  Check
  wslc exec -w $dest haven-mausbot node curation/transport.test.mjs
  Check
  wslc exec -w $dest haven-mausbot node curation/reliability.test.mjs
  Check
  wslc exec -w $dest haven-mausbot node curation/native.test.mjs
  Check
} finally { Remove-Item -LiteralPath $archive -ErrorAction SilentlyContinue }
