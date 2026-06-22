# Connect Hermes to your ChatGPT / Codex subscription (no OpenAI API key billing).
# Run: powershell -ExecutionPolicy Bypass -File scripts\hermes-codex-setup.ps1

. "$PSScriptRoot\hermes-common.ps1"

$paths = Get-HermesPaths
Initialize-HermesEnvironment -Paths $paths

Write-Host ""
Write-Host "Hermes -> OpenAI Codex (ChatGPT subscription)" -ForegroundColor Cyan
Write-Host "This uses OAuth device login - not your OPENAI_API_KEY." -ForegroundColor Gray
Write-Host ""

Write-Host "-> Setting provider to openai-codex / gpt-5.5 ..." -ForegroundColor Yellow
Invoke-Hermes -Paths $paths config set model.provider openai-codex
Invoke-Hermes -Paths $paths config set model.default gpt-5.5

Write-Host "-> Starting Codex OAuth (browser + one-time code)..." -ForegroundColor Yellow
Write-Host "   If you already use Codex CLI, Hermes may offer to import ~/.codex/auth.json" -ForegroundColor Gray
Write-Host ""

Invoke-Hermes -Paths $paths auth add openai-codex --type oauth

Write-Host ""
Write-Host "-> Auth status:" -ForegroundColor Yellow
Invoke-Hermes -Paths $paths auth status openai-codex

Write-Host ""
Write-Host "Restart Hermes Desktop or run npm run hermes:gateway so the API server picks up Codex auth." -ForegroundColor Green
