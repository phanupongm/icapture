@echo off
setlocal DisableDelayedExpansion
set "installer=%~dp0dist\iCapture-Setup-1.0.10-Windows-x64.exe"
if not exist "%installer%" set "installer=%~dp0dist\iCapture Setup 1.0.10.exe"
if not exist "%installer%" (
  echo Installer not found: "%installer%"
  echo Keep this BAT file beside the dist folder.
  pause
  exit /b 1
)
start "" "%installer%"
exit /b 0
