@echo off
title Rankhackers.io dev server
cd /d "%~dp0"

echo.
echo  ============================================
echo   Rankhackers.io - starting dev environment
echo  ============================================
echo.

echo [1/3] Starting local Postgres (skips if already running)...
call npm run db:postgres:start
if errorlevel 1 echo     (Postgres may already be running - continuing)

echo.
echo [2/3] Opening http://localhost:3000 in your browser...
start "" "http://localhost:3000"

echo.
echo [3/3] Starting Next.js dev server (Ctrl+C to stop)...
echo.
call npm run dev

pause
