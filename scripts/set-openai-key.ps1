param(
  [string[]]$EnvFiles = @(".env", ".env.local")
)

$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")

function Convert-SecureStringToPlainText {
  param([securestring]$SecureString)

  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureString)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  }
  finally {
    if ($bstr -ne [IntPtr]::Zero) {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
  }
}

function Set-EnvValue {
  param(
    [string]$Path,
    [string]$Name,
    [string]$Value
  )

  $line = "$Name=`"$Value`""

  if (Test-Path -LiteralPath $Path) {
    $content = Get-Content -LiteralPath $Path
    $found = $false
    $updated = foreach ($existingLine in $content) {
      if ($existingLine -match "^\s*$([regex]::Escape($Name))=") {
        $found = $true
        $line
      }
      else {
        $existingLine
      }
    }

    if (-not $found) {
      $updated += $line
    }

    Set-Content -LiteralPath $Path -Value $updated -Encoding utf8
  }
  else {
    Set-Content -LiteralPath $Path -Value @($line) -Encoding utf8
  }
}

$secureKey = Read-Host "Paste OPENAI_API_KEY" -AsSecureString
$plainKey = Convert-SecureStringToPlainText $secureKey
$plainKey = $plainKey.Trim().Trim('"').Trim("'")

if ([string]::IsNullOrWhiteSpace($plainKey)) {
  throw "OPENAI_API_KEY cannot be empty."
}

if ($plainKey -notmatch "^sk-[A-Za-z0-9_-]+") {
  throw "That does not look like an OpenAI API key. Paste the raw key only, without labels or extra text."
}

try {
  foreach ($envFile in $EnvFiles) {
    $envPath = Join-Path $repoRoot $envFile
    Set-EnvValue -Path $envPath -Name "OPENAI_API_KEY" -Value $plainKey
    Write-Host "Updated $envFile"
  }
}
finally {
  $plainKey = $null
  $secureKey.Dispose()
}

Write-Host "Done. Restart npm run dev so Next.js picks up the updated key."
