@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title PIN de Site Sheet
set "PROYECTO_CF=site-sheet"

REM ---- Colores ----
set "ESC="
for /f %%E in ('echo prompt $E ^| cmd') do set "ESC=%%E"
set "AZUL=" & set "VERDE=" & set "ROJO=" & set "FIN="
if defined ESC set "AZUL=%ESC%[38;2;31;148;249m"
if defined ESC set "VERDE=%ESC%[38;2;63;185;80m"
if defined ESC set "ROJO=%ESC%[38;2;248;81;73m"
if defined ESC set "FIN=%ESC%[0m"

echo.
if exist "%~dp0logo-animado.js" node "%~dp0logo-animado.js" giro marca 0 12 2>nul
echo.
echo   %AZUL%PIN DE SITE SHEET%FIN%   (poner o cambiar el PIN de site-sheet.pages.dev)
echo   ----------------------------------------------------
echo   Se crea un PIN de 8 numeros al azar y se guarda en Cloudflare.
echo   Se muestra UNA vez aqui abajo: anotalo. No se guarda en ningun archivo.
echo   Al cambiarlo se cierran las sesiones que ya estaban abiertas.
echo.

where node >nul 2>&1
if errorlevel 1 goto NONODE

REM ---- Llave de Cloudflare (si existe la de Electrobot; se usa solo aqui) ----
if exist "%USERPROFILE%\.electrobot-cf.txt" for /f "usebackq delims=" %%T in ("%USERPROFILE%\.electrobot-cf.txt") do set "CLOUDFLARE_API_TOKEN=%%T"

REM ---- [1/3] PIN al azar (queda solo en un archivo temporal, se borra al terminar) ----
echo   %AZUL%[1/3]%FIN%  Crear el PIN
set "FPIN=%TEMP%\ss_pin_%RANDOM%.tmp"
node -e "const c=require('crypto');process.stdout.write(String(c.randomInt(10000000,100000000)))" > "%FPIN%" 2>nul
set "PIN="
set /p PIN=<"%FPIN%"
if not defined PIN goto FALLOPIN
echo          listo

REM ---- [2/3] Guardarlo en Cloudflare ----
echo   %AZUL%[2/3]%FIN%  Guardar en Cloudflare (puede tardar un minuto)
set "LOGF=%TEMP%\ss_pin_log.txt"
type "%FPIN%" | call npx --yes wrangler pages secret put APP_PIN --project-name %PROYECTO_CF% > "%LOGF%" 2>&1
if not errorlevel 1 goto GUARDADO
REM La llave guardada puede no servir para Pages: se intenta con la sesion normal de wrangler (pide Allow una vez)
echo          la llave guardada no sirvio para Pages; entro con tu cuenta de Cloudflare
echo          (se abre el navegador: da clic en Allow)
set "CLOUDFLARE_API_TOKEN="
call npx --yes wrangler login
type "%FPIN%" | call npx --yes wrangler pages secret put APP_PIN --project-name %PROYECTO_CF% > "%LOGF%" 2>&1
if errorlevel 1 goto FALLOCF

:GUARDADO
echo          listo

REM ---- [3/3] Que se publique de nuevo (los secretos entran con la siguiente publicacion) ----
echo   %AZUL%[3/3]%FIN%  Pedir publicacion nueva
> "%~dp0docs\version.txt" echo pin %DATE% %TIME%
echo          listo: el auto de esta PC la sube en unos minutos (o corre 5-SUBIR-TODO.bat)

del /f /q "%FPIN%" >nul 2>&1
echo.
echo   %VERDE%LISTO.%FIN%  Tu PIN de Site Sheet es:
echo.
echo        %VERDE%!PIN!%FIN%
echo.
echo   Anotalo ahora: no se vuelve a mostrar. Para cambiarlo, corre este archivo otra vez.
echo   Entra en https://site-sheet.pages.dev en 5 a 10 minutos.
echo.
set "PIN="
pause
exit /b 0

:NONODE
echo   %ROJO%x  FALTA NODE%FIN%   Instala Node.js (nodejs.org) y vuelve a correr este archivo.
pause
exit /b 1

:FALLOPIN
echo   %ROJO%x  No pude crear el PIN.%FIN%   Vuelve a correr este archivo.
del /f /q "%FPIN%" >nul 2>&1
pause
exit /b 1

:FALLOCF
del /f /q "%FPIN%" >nul 2>&1
echo   %ROJO%x  Cloudflare no dejo guardar el PIN.%FIN%
echo      Avisale a Claude: el detalle quedo en %LOGF% (no lo copies).
pause
exit /b 1
