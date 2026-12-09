@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 20 or newer from nodejs.org and try again. & pause & exit /b 1)
set VERDANT_HOST=0.0.0.0
set VERDANT_PORT=8080
echo Same-Wi-Fi multiplayer host. Share the IPv4 address for your active Wi-Fi adapter:
ipconfig
echo Your friend opens http://YOUR-LAN-IP:8080 in a browser.
echo Keep this window open. Allow private-network access in Windows Firewall if prompted.
node server.mjs --open
pause
