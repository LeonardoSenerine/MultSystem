@echo off
setlocal
set "VERIFICADOR=%~dp0verificar-arquivos.ps1"

start "Verificacao de arquivos do projeto" "%ComSpec%" /k powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%VERIFICADOR%" -Parte 1 -TotalPartes 1 -AtrasoMs 500

endlocal
