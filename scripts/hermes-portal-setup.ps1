# Opens an interactive Hermes Portal login (OAuth device code + browser).
# Double-click or run: powershell -ExecutionPolicy Bypass -File scripts\hermes-portal-setup.ps1

$HermesHome = if ($env:HERMES_HOME) { $env:HERMES_HOME } else { "$env:LOCALAPPDATA\hermes" }
$HermesExe = Join-Path $HermesHome "hermes-agent\venv\Scripts\hermes.exe"

if (-not (Test-Path $HermesExe)) {
  Write-Host "[X] Hermes not found at $HermesExe" -ForegroundColor Red
  Write-Host "    Run: iex (irm https://hermes-agent.nousresearch.com/install.ps1)"
  Read-Host "Press Enter to close"
  exit 1
}

$env:HERMES_HOME = $HermesHome
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

Write-Host ""
Write-Host "Hermes Portal setup — sign in with your Nous / ChatGPT account in the browser." -ForegroundColor Cyan
Write-Host "Config dir: $HermesHome"
Write-Host ""

Write-Host "-> Updating config..." -ForegroundColor Yellow
"n" | & $HermesExe config migrate 2>&1 | Out-Null

Write-Host "-> Starting Portal OAuth (browser will open)..." -ForegroundColor Yellow
Write-Host ""

& $HermesExe setup --portal

Write-Host ""
Write-Host "-> Checking auth status..." -ForegroundColor Yellow
& $HermesExe auth status nous 2>&1
& $HermesExe doctor 2>&1 | Select-String -Pattern "Nous Portal|Auth Providers" -Context 0,3

Write-Host ""
Write-Host "Done. If login succeeded, run: hermes" -ForegroundColor Green
Read-Host "Press Enter to close"
