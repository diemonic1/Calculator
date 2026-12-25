@echo off
rem Updates C1.png - C12.png in the "screenshots" folder. Requires Node.js 22+ and Microsoft Edge or Google Chrome.
rem Usage: make-screenshots.bat [output folder]
setlocal
set "OUT=%~1"
if "%OUT%"=="" set "OUT=%~dp0..\..\screenshots"
node "%~dp0shoot.js" --out "%OUT%"
set "CODE=%ERRORLEVEL%"
if not "%CODE%"=="0" echo Failed. Old screenshots are kept.
if "%~1"=="" pause
exit /b %CODE%
