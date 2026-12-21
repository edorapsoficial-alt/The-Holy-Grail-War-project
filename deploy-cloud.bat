@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

set "WORKER_URL_HTTP=https://hgw-server-production.edorapsoficial.workers.dev"
set "WORKER_URL_WS=wss://hgw-server-production.edorapsoficial.workers.dev"
set "PAGES_PROJECT=infinite-grail-war"

echo ========================================================
echo   INFINITE GRAIL WAR - CLOUDFLARE DEPLOY TOOL
echo ========================================================
echo.
echo   [1] Deploy ALL (Server + Client) [Recommended]
echo   [2] Deploy Client ONLY (Cloudflare Pages)
echo   [3] Deploy Server ONLY (Cloudflare Workers)
echo   [0] Cancel
echo.
set /p "CHOICE=Choose an option (1/2/3/0): "

if "%CHOICE%"=="0" goto :end
if not "%CHOICE%"=="1" if not "%CHOICE%"=="2" if not "%CHOICE%"=="3" (
  echo.
  echo Invalid choice.
  goto :fail
)

echo.
echo [1/4] Checking Wrangler authentication...
call npx wrangler whoami >nul 2>&1
if errorlevel 1 (
  echo.
  echo [ERROR] Wrangler is not authenticated.
  echo Run: npx wrangler login
  goto :fail
)

echo [2/4] Running workspace typecheck...
call npm run typecheck
if errorlevel 1 (
  echo.
  echo [ERROR] Typecheck failed! Cloud deploy aborted so live V1 is untouched.
  goto :fail
)

if "%CHOICE%"=="1" goto :deploy_server
if "%CHOICE%"=="3" goto :deploy_server
goto :deploy_client

:deploy_server
echo.
echo [3/4] Deploying Server (Cloudflare Workers + Durable Objects)...
pushd apps\server
call npx wrangler deploy --env production
set "SRV_ERR=%errorlevel%"
popd
if not "%SRV_ERR%"=="0" (
  echo.
  echo [ERROR] Server deploy failed!
  goto :fail
)
if "%CHOICE%"=="3" goto :done

:deploy_client
echo.
echo [4/4] Building and Deploying Client (Cloudflare Pages)...
set "VITE_ENABLE_DEBUG_TOOLS=false"
set "VITE_SERVER_HTTP_URL=%WORKER_URL_HTTP%"
set "VITE_SERVER_WS_URL=%WORKER_URL_WS%"

call npm --workspace=@hgw/client run build
if errorlevel 1 (
  echo.
  echo [ERROR] Client build failed!
  goto :fail
)

call npx wrangler pages deploy apps/client/dist --project-name %PAGES_PROJECT% --branch main --commit-dirty=true
if errorlevel 1 (
  echo.
  echo [ERROR] Cloudflare Pages deploy failed!
  goto :fail
)

:done
echo.
echo ========================================================
echo   DEPLOY COMPLETE!
echo   Client: https://%PAGES_PROJECT%.pages.dev
echo   Server: %WORKER_URL_HTTP%
echo ========================================================
echo.
pause
goto :end

:fail
echo.
pause
exit /b 1

:end
endlocal
