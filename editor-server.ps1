$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 8765
$owner = 'farezadms'

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  EDITOR SERVER LOKAL AKTIF -> http://localhost:$port/editor.html" -ForegroundColor Green
Write-Host "  Simpan Lokal: HANYA simpan di laptop (aman untuk preview)." -ForegroundColor White
Write-Host "  Update Repo Privat: Push khusus ke repo privat pilihanmu." -ForegroundColor Yellow
Write-Host "  Jangan tutup jendela ini selama mengedit." -ForegroundColor Gray
Write-Host "============================================================" -ForegroundColor Cyan

Start-Process "http://localhost:$port/editor.html"

$mimeMap = @{
  '.html' = 'text/html; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.gif'  = 'image/gif'
  '.svg'  = 'image/svg+xml'
  '.mp3'  = 'audio/mpeg'
  '.wav'  = 'audio/wav'
  '.ogg'  = 'audio/ogg'
}

function Send-Text($res, [int]$code, [string]$text) {
  $res.StatusCode = $code
  $res.ContentType = 'text/plain; charset=utf-8'
  $buf = [System.Text.Encoding]::UTF8.GetBytes($text)
  $res.ContentLength64 = $buf.Length
  $res.OutputStream.Write($buf, 0, $buf.Length)
  $res.Close()
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    $res.Headers.Add('Cache-Control', 'no-cache, no-store, must-revalidate')

    $path = $req.Url.AbsolutePath

    # 1. SIMPAN LOKAL SAJA (tidak menyentuh repo publik!)
    if ($req.HttpMethod -eq 'POST' -and $path -eq '/save-data') {
      try {
        $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
        $body = $reader.ReadToEnd()
        $reader.Close()
        [System.IO.File]::WriteAllText((Join-Path $root 'data.js'), $body, (New-Object System.Text.UTF8Encoding($false)))
        Write-Host "[SIMPAN LOKAL] data.js diperbarui ($(Get-Date -Format 'HH:mm:ss'))" -ForegroundColor Green
        Send-Text $res 200 'OK'
      } catch {
        Send-Text $res 500 $_.Exception.Message
      }
      continue
    }

    # 2. UPLOAD FOTO KE FOLDER foto/ LOKAL
    if ($req.HttpMethod -eq 'POST' -and $path -eq '/upload-photo') {
      try {
        $rawName = $req.QueryString['name']
        if ([string]::IsNullOrWhiteSpace($rawName)) { $rawName = "foto_$(Get-Date -Format 'yyyyMMdd_HHmmss').jpg" }
        $safeName = ($rawName -replace '[^a-zA-Z0-9._-]', '_')
        $fotoDir = Join-Path $root 'foto'
        if (-not (Test-Path $fotoDir)) { New-Item -ItemType Directory -Path $fotoDir | Out-Null }
        $dest = Join-Path $fotoDir $safeName
        $fs = [System.IO.File]::Create($dest)
        $req.InputStream.CopyTo($fs)
        $fs.Close()
        Write-Host "[FOTO] Disimpan ke foto/$safeName" -ForegroundColor Cyan
        Send-Text $res 200 "foto/$safeName"
      } catch {
        Send-Text $res 500 $_.Exception.Message
      }
      continue
    }

    # 3. PUSH KHUSUS KE REPO PRIVAT PILIHAN USER
    if ($req.HttpMethod -eq 'POST' -and $path -eq '/push-private') {
      try {
        $repoParam = $req.QueryString['repo']
        if ([string]::IsNullOrWhiteSpace($repoParam)) {
          Send-Text $res 400 'Nama repo privat kosong.'
          continue
        }
        $repoParam = $repoParam.Trim()
        if ($repoParam -like '*/*') {
          $repoFull = $repoParam
        } else {
          $repoFull = "$owner/$repoParam"
        }
        $repoUrl = "https://github.com/$repoFull.git"
        $stageDir = Join-Path $env:TEMP ("hb-private-sync-" + ($repoFull -replace '[^a-zA-Z0-9_-]', '_'))

        Write-Host "[PUSH PRIVAT] Menyiapkan pengiriman ke $repoFull ..." -ForegroundColor Yellow

        if (Test-Path $stageDir) { Remove-Item -Recurse -Force $stageDir }
        New-Item -ItemType Directory -Path $stageDir | Out-Null

        if (Test-Path (Join-Path $root 'data.js')) {
          Copy-Item (Join-Path $root 'data.js') (Join-Path $stageDir 'data.js') -Force
        }
        if (Test-Path (Join-Path $root 'foto')) {
          Copy-Item (Join-Path $root 'foto') (Join-Path $stageDir 'foto') -Recurse -Force
        }
        if (Test-Path (Join-Path $root 'music')) {
          Copy-Item (Join-Path $root 'music') (Join-Path $stageDir 'music') -Recurse -Force
        }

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

        Push-Location $stageDir
        try {
          & git init 2>&1 | Out-Null
          & git config core.autocrlf false 2>$null
          & git config core.safecrlf false 2>$null
          & git branch -M main 2>&1 | Out-Null
          & git remote add origin $repoUrl 2>&1 | Out-Null
          & git add -A 2>&1 | Out-Null
          $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
          & git commit -m "Update material privat ($ts)" 2>&1 | Out-Null
          $pushOut = (& git push -u origin main --force 2>&1) -join "`n"
          if ($LASTEXITCODE -eq 0) {
            Write-Host "[SUKSES] Push ke $repoFull berhasil!" -ForegroundColor Green
            Send-Text $res 200 'OK'
          } else {
            Write-Host "[GAGAL] $pushOut" -ForegroundColor Red
            Send-Text $res 500 $pushOut
          }
        } finally {
          Pop-Location
        }
      } catch {
        Send-Text $res 500 $_.Exception.Message
      }
      continue
    }

    # 4. STATIC FILE SERVER (untuk editor.html & Preview index.html)
    $rel = $path.TrimStart('/')
    if ([string]::IsNullOrWhiteSpace($rel)) { $rel = 'index.html' }
    $rel = [Uri]::UnescapeDataString($rel)
    $filePath = Join-Path $root ($rel -replace '/', '\')

    if ((Test-Path $filePath) -and -not (Get-Item $filePath).PSIsContainer) {
      $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
      $res.ContentType = if ($mimeMap.ContainsKey($ext)) { $mimeMap[$ext] } else { 'application/octet-stream' }
      $bytes = [System.IO.File]::ReadAllBytes($filePath)
      $res.StatusCode = 200
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      $res.Close()
    } else {
      Send-Text $res 404 'Not Found'
    }
  }
} finally {
  $listener.Stop()
}
