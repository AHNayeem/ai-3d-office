@echo off
rem Double-click this file to start the office. Keep the window that opens; closing it stops the office.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node -e "process.exit(+process.versions.node.split('.')[0] >= 20 ? 0 : 1)"
if errorlevel 1 goto nonode
node app.mjs
if errorlevel 1 echo The office stopped with an error.
pause
exit /b

:nonode
echo Node.js 20 or newer was not found. Install it from https://nodejs.org and double-click this file again.
start "" https://nodejs.org
pause
exit /b 1
