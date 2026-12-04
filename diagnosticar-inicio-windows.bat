@echo off
setlocal
title DNS Control Ultimate - Diagnostico de inicializacao
cd /d "%~dp0"
echo ============================================================
echo  DNS Control Ultimate - Diagnostico Windows (BETA)
echo ============================================================
echo.
if not exist "DNS-Control-Ultimate.exe" (
  echo [ERRO] Nao encontrei DNS-Control-Ultimate.exe nesta pasta.
  echo Extraia TODO o ZIP. Copie este .bat para a pasta do executavel.
  echo.
  pause
  exit /b 1
)
echo Executando: "%CD%\DNS-Control-Ultimate.exe"
echo.
echo Se o Windows pedir autorizacao de administrador, confirme.
echo Se fechar ou apresentar erro, copie a mensagem exibida.
echo Nao compartilhe senhas ou tokens.
echo.
"DNS-Control-Ultimate.exe" %*
set "CODE=%ERRORLEVEL%"
echo.
echo ============================================================
echo  O programa terminou. Codigo de saida: %CODE%
echo  Se nao apareceu o painel, envie a mensagem de erro.
echo ============================================================
pause
exit /b %CODE%
