@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.12+ or 24 LTS, then try again.
  pause
  exit /b 1
)
if exist ".local-demo\settings.json" (
  node "%~dp0demo\control.cjs" status >nul 2>nul
  if not errorlevel 1 (
    echo Kustomize is running at http://127.0.0.1:5173
    if /i not "%~1"=="--no-open" start "" "http://127.0.0.1:5173"
    exit /b 0
  )
)
if not exist "backend\node_modules\mongoose" goto setup
if not exist "frontend\node_modules\vite" goto setup
if not exist ".local-demo\mongodb" goto setup
goto run
:setup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0demo\setup.ps1"
if errorlevel 1 (
  pause
  exit /b 1
)
:run
node "%~dp0demo\run.cjs" %*
if errorlevel 1 pause
