# Shared Hermes paths and launcher for Rankhackers scripts.
# Uses python.exe + hermes-run.py when hermes.exe is blocked by App Control.

function Get-HermesPaths {
    $HermesHome = if ($env:HERMES_HOME) { $env:HERMES_HOME } else { Join-Path $env:LOCALAPPDATA "hermes" }
    $PythonExe = Join-Path $HermesHome "hermes-agent\venv\Scripts\python.exe"
    $HermesExe = Join-Path $HermesHome "hermes-agent\venv\Scripts\hermes.exe"
    $HermesRunner = Join-Path $PSScriptRoot "hermes-run.py"

    [PSCustomObject]@{
        Home = $HermesHome
        PythonExe = $PythonExe
        HermesExe = $HermesExe
        Runner = $HermesRunner
    }
}

function Initialize-HermesEnvironment {
    param([Parameter(Mandatory = $true)] $Paths)

    if (-not (Test-Path $Paths.PythonExe)) {
        Write-Host "[X] Hermes Python not found at $($Paths.PythonExe)" -ForegroundColor Red
        Write-Host "    Install: iex (irm https://hermes-agent.nousresearch.com/install.ps1)"
        exit 1
    }

    if (-not (Test-Path $Paths.Runner)) {
        Write-Host "[X] Hermes runner not found at $($Paths.Runner)" -ForegroundColor Red
        exit 1
    }

    $env:HERMES_HOME = $Paths.Home
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
}

function Invoke-Hermes {
    param(
        [Parameter(Mandatory = $true)] $Paths,
        [Parameter(ValueFromRemainingArguments = $true)]
        [string[]] $HermesArgs
    )

    & $Paths.PythonExe $Paths.Runner @HermesArgs
    if ($LASTEXITCODE -ne 0) {
        exit $LASTEXITCODE
    }
}
