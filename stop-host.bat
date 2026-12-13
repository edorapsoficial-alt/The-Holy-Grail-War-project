@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo Stopping Holy Grail War local host (ports 8787 and 5173)...

set "FOUND=0"

for %%P in (8787 5173) do (
  for /f "tokens=5" %%A in ('netstat -ano ^| findstr /R /C:":%%P .*LISTENING"') do (
    if not "%%A"=="0" (
      echo Stopping process PID %%A on port %%P...
      taskkill /F /T /PID %%A >nul 2>&1
      set "FOUND=1"
    )
  )
)

rem Close launcher cmd windows opened by start-host.bat if still open
taskkill /F /FI "WINDOWTITLE eq HGW Server (8787)*" >nul 2>&1
taskkill /F /FI "WINDOWTITLE eq HGW Client (5173)*" >nul 2>&1

if "!FOUND!"=="0" (
  echo No active server or client was listening on ports 8787 or 5173.
) else (
  echo Holy Grail War local host stopped.
)

endlocal
