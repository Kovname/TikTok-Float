@echo off
rem Social Float — запуск с консолью для отладки.
set ELECTRON_RUN_AS_NODE=
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  echo Electron не установлен. Выполни: npm install
  pause
  exit /b 1
)
"node_modules\electron\dist\electron.exe" "%~dp0"
