@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title DNS Control Pro

rem A porta 53 exige privilegios de administrador: reabre este .bat elevado.
net session >nul 2>&1
if not "%errorlevel%"=="0" (
    echo Solicitando privilegios de administrador...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

set "PY=python"
where py >nul 2>&1 && set "PY=py -3"

%PY% --version >nul 2>&1
if errorlevel 1 (
    echo.
    echo Python nao encontrado neste computador.
    echo Instale em https://www.python.org/downloads/ e marque "Add Python to PATH".
    echo.
    pause
    exit /b 1
)

echo Iniciando DNS Control Pro...
echo.
%PY% app.py %*
echo.
echo O DNS Control Pro foi encerrado.
pause
