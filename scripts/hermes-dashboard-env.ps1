# Sync Rankhackers dashboard credentials into Hermes local env.
# Reads DASHBOARD_ACCESS_TOKEN from this project's .env.local / .env.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts\hermes-dashboard-env.ps1

$ProjectRoot = Split-Path $PSScriptRoot -Parent
$HermesHome = if ($env:HERMES_HOME) { $env:HERMES_HOME } else { Join-Path $env:LOCALAPPDATA "hermes" }
$HermesEnv = Join-Path $HermesHome ".env"

function Read-DotEnvValue {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [Parameter(Mandatory = $true)][string]$Key
    )

    if (-not (Test-Path $FilePath)) { return $null }

    foreach ($line in Get-Content $FilePath) {
        if ($line -match "^\s*$Key\s*=\s*(.+)\s*$") {
            return $Matches[1].Trim().Trim('"').Trim("'")
        }
    }

    return $null
}

$token = Read-DotEnvValue (Join-Path $ProjectRoot ".env.local") "DASHBOARD_ACCESS_TOKEN"
if (-not $token) {
    $token = Read-DotEnvValue (Join-Path $ProjectRoot ".env") "DASHBOARD_ACCESS_TOKEN"
}

$repSlug = Read-DotEnvValue (Join-Path $ProjectRoot ".env.local") "DEFAULT_SPONSOR_SLUG"
if (-not $repSlug) {
    $repSlug = Read-DotEnvValue (Join-Path $ProjectRoot ".env") "DEFAULT_SPONSOR_SLUG"
}
if (-not $repSlug) {
    $repSlug = "benjamin-smokovich"
}

$dashboardUrl = Read-DotEnvValue (Join-Path $ProjectRoot ".env.local") "APP_BASE_URL"
if (-not $dashboardUrl -or $dashboardUrl -notmatch "^https?://") {
    $dashboardUrl = "http://localhost:3000"
}

if (-not $token) {
    Write-Host "[X] DASHBOARD_ACCESS_TOKEN not found in .env.local or .env" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path $HermesHome)) {
    New-Item -ItemType Directory -Path $HermesHome -Force | Out-Null
}

$block = @"

# =============================================================================
# Rankhackers.io dashboard (synced by scripts/hermes-dashboard-env.ps1)
# =============================================================================
RANKHACKERS_DASHBOARD_URL=$dashboardUrl
RANKHACKERS_DASHBOARD_ACCESS_TOKEN=$token
RANKHACKERS_REP_SLUG=$repSlug
"@

if (Test-Path $HermesEnv) {
    $existing = Get-Content $HermesEnv -Raw
    if ($existing -match "(?ms)^# =+\r?\n# Rankhackers\.io dashboard.*") {
        $existing = $existing -replace "(?ms)^# =+\r?\n# Rankhackers\.io dashboard[\s\S]*$", ""
    }
    ($existing.TrimEnd() + "`r`n" + $block.Trim() + "`r`n") | Set-Content -Path $HermesEnv -Encoding utf8
} else {
    Set-Content -Path $HermesEnv -Value ($block.Trim() + "`r`n") -Encoding utf8
}

Write-Host ""
Write-Host "Hermes dashboard credentials synced" -ForegroundColor Green
Write-Host "  Hermes env: $HermesEnv"
Write-Host "  URL:        $dashboardUrl"
Write-Host "  Rep slug:   $repSlug"
Write-Host "  Token:      $($token.Substring(0, [Math]::Min(6, $token.Length)))..."
Write-Host ""
Write-Host "Restart Hermes gateway so the agent picks up the new env vars." -ForegroundColor Yellow
