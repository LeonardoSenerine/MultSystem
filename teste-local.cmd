@echo off
rem Ambiente de teste local (backend de pedidos + site). Veja scripts\teste-local.ps1.
rem   teste-local            sobe tudo
rem   teste-local -Exemplos  recria pedidos de exemplo em cada estado
rem   teste-local -Limpar    apaga os pedidos de teste
rem   teste-local -Parar     fecha tudo
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\teste-local.ps1" %*
