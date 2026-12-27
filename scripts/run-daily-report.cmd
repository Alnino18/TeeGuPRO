@echo off
cd /d "%~dp0\.."
where node >nul 2>nul
if %errorlevel% equ 0 (
  node scripts\send-daily-report.js >> scripts\daily-report.log 2>&1
) else (
  "C:\Program Files\nodejs\node.exe" scripts\send-daily-report.js >> scripts\daily-report.log 2>&1
)
