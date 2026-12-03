@echo off
cd /d "%~dp0"
node "%~dp0demo\control.cjs" stop
if errorlevel 1 pause
