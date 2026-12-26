$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoUrl = 'https://github.com/farezadms/material-happybirthday-Fatin.git'
$stageDir = Join-Path $env:TEMP 'material-happybirthday-Fatin-sync'

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  AUTO-PUSH MATERIAL PRIVAT -> material-happybirthday-Fatin' -ForegroundColor White
Write-Host '============================================================' -ForegroundColor Cyan
Write-Host ''

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host '[ERROR] Git tidak ditemukan di laptop ini.' -ForegroundColor Red
  pause
  exit 1
}

if (Test-Path $stageDir) {
  Remove-Item -Recurse -Force $stageDir
}
New-Item -ItemType Directory -Path $stageDir | Out-Null

# 1. Salin data.js, foto/, music/ dari folder proyek utama
if (Test-Path (Join-Path $root 'data.js')) {
  Copy-Item (Join-Path $root 'data.js') (Join-Path $stageDir 'data.js') -Force
  Write-Host '[OK] data.js disalin.' -ForegroundColor Green
} else {
  Write-Host '[PERINGATAN] data.js tidak ditemukan di folder ini!' -ForegroundColor Yellow
}

if (Test-Path (Join-Path $root 'foto')) {
  Copy-Item (Join-Path $root 'foto') (Join-Path $stageDir 'foto') -Recurse -Force
  Write-Host '[OK] folder foto/ disalin.' -ForegroundColor Green
}

if (Test-Path (Join-Path $root 'music')) {
  Copy-Item (Join-Path $root 'music') (Join-Path $stageDir 'music') -Recurse -Force
  Write-Host '[OK] folder music/ disalin.' -ForegroundColor Green
}

# 2. Buat otomatis .github/workflows/trigger-deploy.yml
$wfDir = Join-Path $stageDir '.github\workflows'
New-Item -ItemType Directory -Path $wfDir -Force | Out-Null
$triggerYml = @"
name: Trigger Update ke Website Utama

on:
  push:
    branches: ["main"]
  workflow_dispatch:

jobs:
  trigger:
    runs-on: ubuntu-latest
    steps:
      - name: Kirim sinyal rebuild ke repo happybirthday
        run: |
          curl -X POST \
            -H "Accept: application/vnd.github+json" \
            -H "Authorization: Bearer `${{ secrets.DISPATCH_TOKEN }}" \
            https://api.github.com/repos/farezadms/happybirthday/dispatches \
            -d '{"event_type":"material-updated"}'
"@
[System.IO.File]::WriteAllText((Join-Path $wfDir 'trigger-deploy.yml'), $triggerYml, (New-Object System.Text.UTF8Encoding($false)))
Write-Host '[OK] trigger-deploy.yml disiapkan.' -ForegroundColor Green

# 3. Init Git & Force-Push ke repo privat
Push-Location $stageDir
try {
  & git init | Out-Null
  & git config core.autocrlf false 2>$null
  & git config core.safecrlf false 2>$null
  & git branch -M main
  & git remote add origin $repoUrl
  & git add -A
  $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  & git commit -m "Update material privat ($ts)"
  Write-Host ''
  Write-Host '[PUSH] Mengirim ke repo privat GitHub...' -ForegroundColor Yellow
  & git push -u origin main --force
  if ($LASTEXITCODE -eq 0) {
    Write-Host ''
    Write-Host '============================================================' -ForegroundColor Green
    Write-Host '  [SUKSES] Semua material sudah masuk ke repo privat!' -ForegroundColor White
    Write-Host '  Website happybirthday akan otomatis update dalam ~1 menit.' -ForegroundColor Cyan
    Write-Host '============================================================' -ForegroundColor Green
  } else {
    Write-Host ''
    Write-Host '[GAGAL] Push gagal. Cek login Git atau koneksi internet.' -ForegroundColor Red
  }
} finally {
  Pop-Location
}

Write-Host ''
pause
