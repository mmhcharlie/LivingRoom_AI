@echo off
rem LivingRoom AI for Windows: double-click to start, or run "run.cmd help" in a terminal.
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run.ps1" %*
set "code=%ERRORLEVEL%"
if not "%code%"=="0" pause
exit /b %code%
