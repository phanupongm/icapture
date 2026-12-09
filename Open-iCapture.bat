@echo off
setlocal DisableDelayedExpansion
set "portable=%~dp0dist\iCapture-Portable-1.0.10-Windows-x64.exe"
if not exist "%portable%" set "portable=%~dp0dist\iCapture 1.0.10.exe"
if not exist "%portable%" (
  echo Portable app not found: "%portable%"
  echo Keep this BAT file beside the dist folder.
  pause
  exit /b 1
)
start "" "%portable%"
exit /b 0
