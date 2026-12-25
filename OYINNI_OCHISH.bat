@echo off
chcp 65001 >nul
title TUNGI SMENA: 24/7 — v3.0
set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
cd /d "%~dp0"
echo.
echo   TUNGI SMENA: 24/7 (v3.0) ishga tushirilmoqda...
echo.
where node >nul 2>&1
if errorlevel 1 (
  echo [XATO] Node.js topilmadi! Iltimos Node.js o'rnating.
  pause
  exit /b 1
)
node "%~dp0serve_game.mjs"
pause
