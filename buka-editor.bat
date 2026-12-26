@echo off
cd /d "%~dp0"
title Editor Ucapan Ulang Tahun
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0editor-server.ps1"
pause
