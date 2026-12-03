@echo off
cd /d "%~dp0"
node "%~dp0demo\control.cjs" prepare
if errorlevel 1 pause
