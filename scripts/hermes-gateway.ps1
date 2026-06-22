# Start Hermes gateway + API server for Rankhackers local dev.
# Keeps running in this window - leave it open while developing.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts\hermes-gateway.ps1

. "$PSScriptRoot\hermes-common.ps1"

$paths = Get-HermesPaths
$ProjectRoot = Split-Path $PSScriptRoot -Parent
Initialize-HermesEnvironment -Paths $paths

Write-Host ""
Write-Host "Hermes Gateway - Rankhackers dev" -ForegroundColor Cyan
Write-Host "  Config:  $($paths.Home)"
Write-Host "  Project: $ProjectRoot"
Write-Host ""

# Ensure API server flags (Rankhackers dashboard uses localhost:8642)
Invoke-Hermes -Paths $paths config set API_SERVER_ENABLED true
Invoke-Hermes -Paths $paths config set API_SERVER_HOST 127.0.0.1
Invoke-Hermes -Paths $paths config set API_SERVER_PORT 8642
Invoke-Hermes -Paths $paths config set API_SERVER_CORS_ORIGINS http://localhost:3000

Write-Host "-> Auth status" -ForegroundColor Yellow
$codexStatus = & $paths.PythonExe $paths.Runner auth status openai-codex 2>&1 | Out-String
Write-Host $codexStatus.Trim()

if ($codexStatus -match "logged out") {
    Write-Host ""
    Write-Host "[!] Codex not logged in - chat will fail until you run:" -ForegroundColor Yellow
    Write-Host "    npm run hermes:codex-setup" -ForegroundColor Gray
}

Write-Host ""
Write-Host "-> Starting gateway (API server on http://127.0.0.1:8642) ..." -ForegroundColor Yellow
Write-Host "   Press Ctrl+C to stop." -ForegroundColor Gray
Write-Host ""

Set-Location $ProjectRoot
& $paths.PythonExe $paths.Runner gateway run --accept-hooks --replace
