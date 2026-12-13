@echo off
setlocal
cd /d "%~dp0"

echo Starting Holy Grail War local host...

start "HGW Server (8787)" cmd /k "npm run dev:server"
start "HGW Client (5173)" cmd /k "npm run dev:client"

timeout /t 4 /nobreak >nul
start "" "http://localhost:5173/"

echo Host started! You can close this launcher window.
endlocal
