@echo off
cd /d "%~dp0"
node test-grandtour.mjs || goto fail
node test-jolt.mjs || goto fail
node test-ride-v11.mjs || goto fail
node test-v18.mjs || goto fail
node test-v186.mjs || goto fail
node test-rooms.mjs || goto fail
echo All local validation suites passed. Browser/GPU/device tests are separate.
pause
exit /b 0
:fail
echo Validation failed. See console and reports.
pause
exit /b 1
