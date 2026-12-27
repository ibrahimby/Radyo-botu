@echo off
chcp 65001 >nul
title Trip Bot
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden kurup tekrar dene.
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" copy ".env.example" ".env" >nul
  echo .env dosyasi olusturuldu. Icine BOT_TOKEN yazip kaydet, sonra tekrar baslat.
  notepad ".env"
  pause
  exit /b 1
)

if not exist "node_modules\discord.js" (
  echo Paketler kuruluyor, biraz surebilir...
  call npm install
  if errorlevel 1 (
    echo npm install hata verdi.
    pause
    exit /b 1
  )
)

echo Bot baslatiliyor...
node index.js
echo.
echo Bot kapandi.
pause