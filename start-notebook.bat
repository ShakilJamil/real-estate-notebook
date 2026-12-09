@echo off
title Property Notebook Server
cd /d "%~dp0"

if not exist "node_modules" (
  echo Installing required packages...
  call npm install
)

if not exist "dist" (
  echo Building app...
  call npm run build
)

echo Starting server on http://localhost:3001 ...
start "" "http://localhost:3001"
node --no-warnings server/index.js
pause
