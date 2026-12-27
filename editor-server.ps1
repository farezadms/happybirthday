$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 8765

# Matikan proses lama di port 8765 jika masih nyangkut
Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | ForEach-Object {
  Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$port/")
$listener.Start()

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  EDITOR SERVER LOKAL AKTIF -> http://127.0.0.1:$port/editor.html" -ForegroundColor Green
Write-Host "  Mode Publik/Lokal: Hanya menyimpan di komputer ini." -ForegroundColor White
Write-Host "  Jangan tutup jendela ini selama mengedit." -ForegroundColor Gray
Write-Host "============================================================" -ForegroundColor Cyan

Start-Process "http://127.0.0.1:$port/editor.html"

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

    if ($req.HttpMethod -eq 'POST' -and $path -eq '/save-data') {
      try {
        $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
        $body = $reader.ReadToEnd()
        $reader.Close()
        [System.IO.File]::WriteAllText((Join-Path $root 'data.js'), $body, (New-Object System.Text.UTF8Encoding($false)))
        Write-Host "[SIMPAN LOKAL] data.js diperbarui ($(Get-Date -Format 'HH:mm:ss'))" -ForegroundColor Green
        Send-Text $res 200 'OK'
      } catch { Send-Text $res 500 $_.Exception.Message }
      continue
    }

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
      } catch { Send-Text $res 500 $_.Exception.Message }
      continue
    }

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
