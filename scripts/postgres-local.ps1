# Project-local PostgreSQL 17 cluster (port 5434). No Docker. No system postgres password needed.
param(
  [ValidateSet("start", "stop", "status", "init")]
  [string]$Action = "start",
  [int]$Port = 5434,
  [string]$PgRoot = "C:\Program Files\PostgreSQL\17"
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path $PSScriptRoot -Parent
$dataDir = Join-Path $projectRoot ".postgres-data"
$logFile = Join-Path $projectRoot ".postgres.log"
$initdb = Join-Path $PgRoot "bin\initdb.exe"
$pgCtl = Join-Path $PgRoot "bin\pg_ctl.exe"
$psql = Join-Path $PgRoot "bin\psql.exe"
$superUser = "rankhackers"
$superPassword = "rankhackers"

if (-not (Test-Path $initdb)) {
  throw "PostgreSQL 17 not found at $PgRoot. Install from https://www.postgresql.org/download/windows/"
}

function Initialize-Cluster {
  if (Test-Path $dataDir) { return }
  Write-Host "Initializing new PostgreSQL cluster in .postgres-data ..."
  $pwFile = Join-Path $projectRoot ".postgres-pwfile.tmp"
  Set-Content -Path $pwFile -Value $superPassword -NoNewline
  & $initdb -D $dataDir -U $superUser --pwfile=$pwFile --encoding=UTF8 --locale=C
  Remove-Item $pwFile -Force
  Write-Host "Cluster initialized. Superuser: $superUser / $superPassword"
}

function Start-Cluster {
  Initialize-Cluster
  $status = & $pgCtl status -D $dataDir 2>&1 | Out-String
  if ($status -match "server is running") {
    Write-Host "PostgreSQL already running on port $Port"
    return
  }
  Write-Host "Starting PostgreSQL on port $Port ..."
  & $pgCtl start -D $dataDir -l $logFile -o "-p $Port"
  Start-Sleep -Seconds 2
  Write-Host "PostgreSQL ready at localhost:$Port"
}

function Stop-Cluster {
  if (-not (Test-Path $dataDir)) { return }
  & $pgCtl stop -D $dataDir -m fast 2>$null
  Write-Host "PostgreSQL stopped."
}

switch ($Action) {
  "init" { Initialize-Cluster }
  "start" { Start-Cluster }
  "stop" { Stop-Cluster }
  "status" { & $pgCtl status -D $dataDir }
}
