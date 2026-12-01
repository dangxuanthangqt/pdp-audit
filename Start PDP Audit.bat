@echo off
rem Double-click to start PDP Audit (web app + worker). The browser opens by itself.
rem Keep this window open while you work; close it (or press Ctrl+C) to stop.
setlocal
title PDP Audit
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install Node.js 24 LTS from https://nodejs.org, then double-click setup.bat.
  pause
  exit /b 1
)
for /f "tokens=1 delims=." %%v in ('node -v') do set "NODE_MAJOR=%%v"
if not "%NODE_MAJOR%"=="v24" (
  echo PDP Audit needs Node.js 24. This computer has:
  node -v
  echo Install Node.js 24 LTS from https://nodejs.org, then try again.
  pause
  exit /b 1
)

rem First start on this computer: install the libraries and build the app once.
if not exist "node_modules\tsx\package.json" (
  echo First start: running setup.bat. This takes a few minutes and needs internet.
  call "%~dp0setup.bat" nopause
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

node --import tsx "%~dp0scripts\start.ts" %*
if errorlevel 1 pause
endlocal
