@echo off
setlocal
cd /d "%~dp0"
if exist "X:\VERDANT_ROADS_RENDER_READY\package.json" (
 set "GAME=X:\VERDANT_ROADS_RENDER_READY"
) else (
 set /p "GAME=Paste the full path of your existing VERDANT V19 game folder: "
)
if not exist "%GAME%\package.json" (
 echo Game folder not found. No files changed.
 pause
 exit /b 1
)
node "%~dp0apply-v191.mjs" "%GAME%"
if errorlevel 1 (
 echo Update failed. Do not push to GitHub.
) else (
 echo Local validation passed. Test the game in two browsers before pushing.
)
pause
