@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 20 or newer from nodejs.org and try again. & pause & exit /b 1)
set VERDANT_HOST=127.0.0.1
set VERDANT_PORT=8080
if not exist "vendor\jolt-physics.wasm-compat.js" (echo Missing bundled runtime. Extract the complete ZIP before running. & pause & exit /b 1)
node server.mjs --open
pause
