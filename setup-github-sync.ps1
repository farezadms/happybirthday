$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  AUTO-SETUP REPO PUBLIK (happybirthday) + REPO PRIVAT' -ForegroundColor White
Write-Host '============================================================' -ForegroundColor Cyan
Write-Host ''

$owner = 'farezadms'
$publicRepo = 'happybirthday'

$privateRepoName = Read-Host '1. Masukkan NAMA repo privat kamu (contoh: material-happybirthday-nama1)'
$privateRepoName = $privateRepoName.Trim()
if ($privateRepoName -like '*/*') {
  $materialRepoFull = $privateRepoName
  $privateRepoOnly = ($privateRepoName -split '/')[-1]
} else {
  $materialRepoFull = "$owner/$privateRepoName"
  $privateRepoOnly = $privateRepoName
}

$token = Read-Host '2. Tempel Token GitHub (ghp_...) lalu tekan Enter'
$token = $token.Trim()

if ([string]::IsNullOrWhiteSpace($privateRepoOnly) -or [string]::IsNullOrWhiteSpace($token)) {
  Write-Host '[ERROR] Nama repo privat dan token tidak boleh kosong.' -ForegroundColor Red
  pause
  exit 1
}

$headers = @{
  Authorization = "Bearer $token"
  Accept        = 'application/vnd.github+json'
  'X-GitHub-Api-Version' = '2022-11-28'
}

Write-Host ''
Write-Host '[1/4] Mengatur GitHub Pages Source -> GitHub Actions...' -ForegroundColor Yellow
try {
  $bodyPages = @{ build_type = 'workflow' } | ConvertTo-Json
  Invoke-RestMethod -Method Put -Uri "https://api.github.com/repos/$owner/$publicRepo/pages" -Headers $headers -Body $bodyPages -ContentType 'application/json' | Out-Null
  Write-Host '  [OK] GitHub Pages sekarang memakai GitHub Actions.' -ForegroundColor Green
} catch {
  Write-Host "  [INFO] Pages mungkin sudah memakai GitHub Actions atau perlu dicek: $($_.Exception.Message)" -ForegroundColor DarkYellow
}

Write-Host '[2/4] Mengatur Variable MATERIAL_REPO di repo happybirthday...' -ForegroundColor Yellow
$varBody = @{ name = 'MATERIAL_REPO'; value = $materialRepoFull } | ConvertTo-Json
try {
  Invoke-RestMethod -Method Patch -Uri "https://api.github.com/repos/$owner/$publicRepo/actions/variables/MATERIAL_REPO" -Headers $headers -Body $varBody -ContentType 'application/json' | Out-Null
  Write-Host "  [OK] Variable MATERIAL_REPO diperbarui -> $materialRepoFull" -ForegroundColor Green
} catch {
  try {
    Invoke-RestMethod -Method Post -Uri "https://api.github.com/repos/$owner/$publicRepo/actions/variables" -Headers $headers -Body $varBody -ContentType 'application/json' | Out-Null
    Write-Host "  [OK] Variable MATERIAL_REPO dibuat -> $materialRepoFull" -ForegroundColor Green
  } catch {
    Write-Host "  [GAGAL] Gagal set Variable MATERIAL_REPO: $($_.Exception.Message)" -ForegroundColor Red
  }
}

Write-Host '[3/4] Mengatur Secret MATERIAL_TOKEN & DISPATCH_TOKEN...' -ForegroundColor Yellow
$hasGh = Get-Command gh -ErrorAction SilentlyContinue
if ($hasGh) {
  $env:GH_TOKEN = $token
  $token | & gh secret set MATERIAL_TOKEN --repo "$owner/$publicRepo"
  $token | & gh secret set DISPATCH_TOKEN --repo "$materialRepoFull"
  Write-Host '  [OK] Kedua Secret berhasil dipasang otomatis lewat GitHub CLI!' -ForegroundColor Green
} else {
  Set-Clipboard -Value $token
  Write-Host '  [INFO] Token sudah otomatis di-COPY ke clipboard!' -ForegroundColor Cyan
  Write-Host '  Membuka halaman Secret di browser... kamu tinggal Ctrl+V lalu klik Add secret:' -ForegroundColor White
  Write-Host "    - Di happybirthday   -> Name: MATERIAL_TOKEN  | Secret: (Ctrl+V)" -ForegroundColor Gray
  Write-Host "    - Di $privateRepoOnly -> Name: DISPATCH_TOKEN  | Secret: (Ctrl+V)" -ForegroundColor Gray
  Start-Process "https://github.com/$owner/$publicRepo/settings/secrets/actions/new"
  Start-Process "https://github.com/$owner/$privateRepoOnly/settings/secrets/actions/new"
  Write-Host ''
  Read-Host '  Tekan Enter di sini kalau sudah klik Add secret di kedua tab browser'
}

Write-Host '[4/4] Push workflow deploy-pages.yml ke GitHub...' -ForegroundColor Yellow
if (Test-Path (Join-Path $root '.github\workflows\deploy-pages.yml')) {
  & git config core.autocrlf false 2>$null
  & git config core.safecrlf false 2>$null
  & git add .github/workflows/deploy-pages.yml
  & git commit -m "Aktifkan deploy GitHub Pages dengan repo privat" 2>$null
  & git push
  Write-Host '  [OK] Workflow berhasil di-push!' -ForegroundColor Green
} else {
  Write-Host '  [INFO] File .github\workflows\deploy-pages.yml belum ada di folder ini.' -ForegroundColor Yellow
  Write-Host '         Pastikan sudah ekstrak asciiFlowers-v15-theme-and-private-sync.zip ke folder ini.' -ForegroundColor Yellow
}

Write-Host ''
Write-Host '============================================================' -ForegroundColor Green
Write-Host '  SELESAI! Cek tab Actions di repo happybirthday (~1 menit).' -ForegroundColor White
Write-Host '============================================================' -ForegroundColor Green
Start-Process "https://github.com/$owner/$publicRepo/actions"
pause
