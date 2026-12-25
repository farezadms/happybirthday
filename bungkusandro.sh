#!/usr/bin/env bash
# ==============================================================================
# bungkusandro.sh — Pembungkus Web Ucapan Ulang Tahun menjadi APK Android
# ==============================================================================
# Fitur:
# - Aman untuk update: folder asli TIDAK disentuh; semua proses di ./android-build/
# - Mendukung 2 mode:
#     1) Mode Offline (default): semua foto, musik & kode masuk ke dalam .apk
#        Jalankan: ./bungkusandro.sh
#     2) Mode Live-Update (GitHub Pages): APK memuat link web, update tanpa kirim APK baru
#        Jalankan: ./bungkusandro.sh --url "https://username.github.io/nama-repo/"
# - Opsi tambahan:
#     --name "Nama Aplikasi"   (default: "Ucapan Ulang Tahun")
#     --id   "com.ultah.app"   (default: "com.ucapan.ultah.ascii")
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/android-build"
WWW_DIR="$BUILD_DIR/www"
OUT_DIR="$SCRIPT_DIR/output-apk"

APP_NAME="Ucapan Ulang Tahun"
APP_ID="com.ucapan.ultah.ascii"
LIVE_URL=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --name) APP_NAME="${2:-$APP_NAME}"; shift 2 ;;
    --id)   APP_ID="${2:-$APP_ID}"; shift 2 ;;
    --url)  LIVE_URL="${2:-}"; shift 2 ;;
    -h|--help)
      echo "Penggunaan: ./bungkusandro.sh [--name "Nama App"] [--id "com.app.id"] [--url "https://..."]"
      exit 0
      ;;
    *) echo "Opsi tidak dikenal: $1"; exit 1 ;;
  esac
done

echo "============================================================"
echo "  PEMBUNGKUS APK ANDROID — ASCII FLOWERS BIRTHDAY"
echo "============================================================"
echo "  Nama Aplikasi : $APP_NAME"
echo "  App ID        : $APP_ID"
if [[ -n "$LIVE_URL" ]]; then
  echo "  Mode          : Live-Update (URL: $LIVE_URL)"
else
  echo "  Mode          : Offline Standalone (semua aset di dalam APK)"
fi
echo "============================================================"
echo ""

# 1. Cek Node.js & npm
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[ERROR] Node.js dan npm belum terpasang."
  echo "Silakan install Node.js LTS dulu dari: https://nodejs.org/"
  exit 1
fi

# 2. Siapkan folder build terisolasi (folder asli aman tidak terganggu)
mkdir -p "$WWW_DIR" "$OUT_DIR"
rm -rf "$WWW_DIR"/*

CORE_FILES=(
  "index.html"
  "cake.html"
  "style.css"
  "app.js"
  "bouquet.js"
  "envelope-ascii.js"
  "data.js"
)

echo "[1/5] Menyalin file web inti ke android-build/www/..."
for f in "${CORE_FILES[@]}"; do
  if [[ -f "$SCRIPT_DIR/$f" ]]; then
    cp "$SCRIPT_DIR/$f" "$WWW_DIR/"
  else
    echo "  [PERINGATAN] File $f tidak ditemukan, dilewati."
  fi
done

if [[ -d "$SCRIPT_DIR/foto" ]]; then
  mkdir -p "$WWW_DIR/foto"
  cp -r "$SCRIPT_DIR/foto/." "$WWW_DIR/foto/" 2>/dev/null || true
fi

if [[ -d "$SCRIPT_DIR/music" ]]; then
  mkdir -p "$WWW_DIR/music"
  cp -r "$SCRIPT_DIR/music/." "$WWW_DIR/music/" 2>/dev/null || true
fi

# 3. Inisialisasi proyek Capacitor (hanya install npm sekali, update berikutnya cepat!)
cd "$BUILD_DIR"

if [[ ! -f "package.json" ]]; then
  echo "[2/5] Membuat proyek Capacitor pertama kali..."
  cat > package.json <<EOF
{
  "name": "ucapan-ultah-android",
  "version": "1.0.0",
  "private": true,
  "dependencies": {
    "@capacitor/core": "^6.0.0",
    "@capacitor/android": "^6.0.0"
  },
  "devDependencies": {
    "@capacitor/cli": "^6.0.0"
  }
}
EOF
  npm install --no-audit --no-fund
else
  echo "[2/5] Proyek Capacitor sudah ada, melewati npm install (mode update cepat)."
fi

# 4. Tulis capacitor.config.json sesuai mode (Offline atau Live URL)
echo "[3/5] Mengatur konfigurasi aplikasi Android..."
if [[ -n "$LIVE_URL" ]]; then
  cat > capacitor.config.json <<EOF
{
  "appId": "$APP_ID",
  "appName": "$APP_NAME",
  "webDir": "www",
  "server": {
    "url": "$LIVE_URL",
    "cleartext": false
  },
  "android": {
    "allowMixedContent": true,
    "backgroundColor": "#fff5f0"
  }
}
EOF
else
  cat > capacitor.config.json <<EOF
{
  "appId": "$APP_ID",
  "appName": "$APP_NAME",
  "webDir": "www",
  "android": {
    "allowMixedContent": true,
    "backgroundColor": "#fff5f0"
  }
}
EOF
fi

if [[ ! -d "$BUILD_DIR/android" ]]; then
  npx cap add android
fi

echo "[4/5] Menyinkronkan aset terbaru ke proyek Android..."
npx cap sync android

# 5. Build APK jika Java + Android SDK tersedia di komputer ini
SDK_DIR="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -z "$SDK_DIR" ]]; then
  for guess in "$HOME/Android/Sdk" "$HOME/AppData/Local/Android/Sdk" "$HOME/Library/Android/sdk"; do
    if [[ -d "$guess" ]]; then
      SDK_DIR="$guess"
      export ANDROID_HOME="$SDK_DIR"
      export ANDROID_SDK_ROOT="$SDK_DIR"
      break
    fi
  done
fi

if command -v java >/dev/null 2>&1 && [[ -n "$SDK_DIR" && -d "$SDK_DIR" ]]; then
  echo "[5/5] Membangun file APK (Gradle assembleDebug)..."
  # Gunakan mirror resmi Google untuk Maven Central agar tidak kena limit 429 di GitHub Actions
  mkdir -p "$HOME/.gradle/init.d"
  cat > "$HOME/.gradle/init.d/maven-mirror.gradle" <<'GRADLE_EOF'
allprojects {
    buildscript {
        repositories {
            maven { url "https://maven-central.storage-download.googleapis.com/maven2" }
            google()
            mavenCentral()
        }
    }
    repositories {
        maven { url "https://maven-central.storage-download.googleapis.com/maven2" }
        google()
        mavenCentral()
    }
}
GRADLE_EOF

  cd "$BUILD_DIR/android"
  chmod +x ./gradlew
  ./gradlew assembleDebug --no-daemon

  APK_SRC="$BUILD_DIR/android/app/build/outputs/apk/debug/app-debug.apk"
  APK_DEST="$OUT_DIR/ucapan-ultah-android.apk"
  if [[ -f "$APK_SRC" ]]; then
    cp "$APK_SRC" "$APK_DEST"
    echo ""
    echo "============================================================"
    echo "  [SUKSES] APK SIAP KIRIM!"
    echo "  Lokasi file: $APK_DEST"
    echo "============================================================"
    echo "  Tips Update: Jika nanti ubah foto/teks lewat buka-editor.bat,"
    echo "  cukup jalankan ./bungkusandro.sh lagi -> kirim APK baru."
    echo "  Karena App ID sama ($APP_ID), HP penerima cukup klik Update."
  else
    echo "[ERROR] Build selesai tetapi file APK tidak ditemukan di $APK_SRC"
    exit 1
  fi
else
  echo ""
  echo "============================================================"
  echo "  [SIAP BUILD] Proyek Android sudah tersusun rapi di:"
  echo "  $BUILD_DIR/android"
  echo "============================================================"
  echo "  Komputer ini belum mendeteksi Java JDK 17+ / Android SDK."
  echo "  Kamu punya 2 pilihan mudah untuk jadi .apk:"
  echo "  1) Buka folder '$BUILD_DIR/android' di Android Studio ->"
  echo "     Menu Build > Build Bundle(s) / APK(s) > Build APK(s)."
  echo "  2) ATAU tanpa install Android Studio: upload folder proyek ke"
  echo "     GitHub, lalu jalankan tab Actions -> 'Build Android APK'."
  echo "     File .apk akan otomatis dibuatkan gratis oleh GitHub!"
fi
