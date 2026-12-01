@echo off
rem One-time setup, and again after every update of the app: installs the libraries (no compiler needed),
rem prepares the database and builds the app. Needs internet. Run it by double-clicking.
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install Node.js 24 LTS from https://nodejs.org, then run setup.bat again.
  goto failed
)
for /f "tokens=1 delims=." %%v in ('node -v') do set "NODE_MAJOR=%%v"
if not "%NODE_MAJOR%"=="v24" (
  echo PDP Audit needs Node.js 24. This computer has:
  node -v
  echo Install Node.js 24 LTS from https://nodejs.org, then run setup.bat again.
  goto failed
)

echo [1/3] Installing the libraries (npm ci) ...
call npm ci
if errorlevel 1 goto failed

echo [2/3] Preparing the database ...
call npm run db:migrate
if errorlevel 1 goto failed

echo [3/3] Building the app (1-2 minutes) ...
call npm run build
if errorlevel 1 goto failed

echo.
echo Setup done. Double-click "Start PDP Audit.bat" to start.
if /i not "%~1"=="nopause" pause
exit /b 0

:failed
echo.
echo Setup did not finish: see the messages above.
if /i not "%~1"=="nopause" pause
exit /b 1
