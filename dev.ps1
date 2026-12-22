# Start backend (reload) and Vite dev server together. Open http://127.0.0.1:5173
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not (Test-Path (Join-Path $root "frontend\node_modules"))) {
    Push-Location (Join-Path $root "frontend")
    try { npm install --no-audit --no-fund } finally { Pop-Location }
}

$backend = Start-Process -FilePath "python" `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000", "--reload" `
    -WorkingDirectory (Join-Path $root "backend") `
    -PassThru

Write-Host "Backend started (PID $($backend.Id)): http://127.0.0.1:8000"
Write-Host "Starting Vite dev server: http://127.0.0.1:5173 (Ctrl+C to stop both)"

try {
    Push-Location (Join-Path $root "frontend")
    try { npm run dev } finally { Pop-Location }
}
finally {
    if ($backend -and -not $backend.HasExited) {
        Stop-Process -Id $backend.Id -Force
        Write-Host "Backend stopped."
    }
}
