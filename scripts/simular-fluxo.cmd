@echo off
setlocal
set "TELA=%~dp0simular-fluxo-tela.cmd"

start "Ingestao de dados" "%ComSpec%" /k ""%TELA%" 1"
start "Validacao do pipeline" "%ComSpec%" /k ""%TELA%" 2"
start "Monitoramento de fluxo" "%ComSpec%" /k ""%TELA%" 3"

endlocal
