@echo off
setlocal EnableExtensions EnableDelayedExpansion
set "ROOT=%~dp0.."
pushd "%ROOT%"

if "%~1"=="1" (
  set "ETAPA=API E PEDIDOS"
  set "FILA=HTTP-ENDPOINTS"
) else if "%~1"=="2" (
  set "ETAPA=CONTAS E PAINEL"
  set "FILA=AUTH-WEB"
) else (
  set "ETAPA=BACKEND E CATALOGO"
  set "FILA=DATA-SERVICES"
)

title CHECK !FILA!
color 0A
cls
echo [%DATE% %TIME:~0,8%] [BOOT] Source diagnostics iniciado
echo [%DATE% %TIME:~0,8%] [INFO] Escopo: arquivos locais do projeto
echo [%DATE% %TIME:~0,8%] [INFO] Modo: leitura de arquivos e assinaturas

:ciclo
set "OK_COUNT=0"
set "WARN_COUNT=0"
set "FAIL_COUNT=0"
echo.
echo [%DATE% %TIME:~0,8%] [SCAN] !ETAPA! / ciclo !RANDOM!

if "%~1"=="1" (
  call :verificar "app\api\retirada\route.ts" "POST /api/retirada" "export async function POST"
  call :verificar "app\api\meus-pedidos\route.ts" "POST /api/meus-pedidos" "export async function POST"
  call :verificar "app\api\pedido\[id]\editar\route.ts" "POST /api/pedido/:id/editar" "export async function POST"
  call :verificar "app\api\botconversa\entrada\route.ts" "POST /api/botconversa/entrada" "export async function POST"
  call :verificar "app\api\produtos\route.ts" "GET /api/produtos" ""
) else if "%~1"=="2" (
  call :verificar "src\lib\conta-actions.ts" "Acoes de conta" "export async function entrarAction"
  call :verificar "src\lib\contas-api.ts" "Cliente da API de contas" "export const criarContaNoBackend"
  call :verificar "src\lib\conta-auth.ts" "Sessao de cliente" "export async function contaAtual"
  call :verificar "app\conta\entrar\page.tsx" "Tela de login" "export default"
  call :verificar "app\painel\page.tsx" "Painel da loja" "export default"
  call :verificar "app\painel\contas\page.tsx" "Painel de contas" "export default"
) else (
  call :verificar "..\Backend Multsystems\src\routes\pedidosRoutes.ts" "Backend de pedidos" "router.post('/pedidos'"
  call :verificar "..\Backend Multsystems\src\routes\contasRoutes.ts" "Backend de contas" "router.post('/contas'"
  call :verificar "..\Backend Multsystems\src\routes\limitesRoutes.ts" "API de limites" "router.post('/limites/:politica'"
  call :verificar "..\Backend Multsystems\src\services\pedidoService.ts" "Servico de pedidos" ""
  call :verificar "..\Backend Multsystems\src\services\contaService.ts" "Servico de contas" ""
  call :verificar "src\lib\catalogo.ts" "Catalogo do site" "export function"
  call :verificar "src\data\horario-loja.ts" "Dados de horario" ""
)

echo [%DATE% %TIME:~0,8%] [SUMMARY] encontrados=!OK_COUNT! avisos=!WARN_COUNT! falhas=!FAIL_COUNT!
timeout /t 4 /nobreak >nul
goto ciclo

:verificar
set "ARQUIVO=%~1"
set "ROTULO=%~2"
set "MARCADOR=%~3"
echo [%DATE% %TIME:~0,8%] [CHECK] !ROTULO!
if not exist "%ROOT%\!ARQUIVO!" (
  echo [%DATE% %TIME:~0,8%] [FAIL] arquivo ausente: !ARQUIVO!
  set /a FAIL_COUNT+=1
  exit /b
)
if "!MARCADOR!"=="" (
  echo [%DATE% %TIME:~0,8%] [OK] arquivo encontrado: !ARQUIVO!
  set /a OK_COUNT+=1
  exit /b
)
findstr /c:"!MARCADOR!" "%ROOT%\!ARQUIVO!" >nul 2>&1
if errorlevel 1 (
  echo [%DATE% %TIME:~0,8%] [WARN] arquivo presente; assinatura nao encontrada
  set /a WARN_COUNT+=1
) else (
  echo [%DATE% %TIME:~0,8%] [OK] arquivo e assinatura encontrados
  set /a OK_COUNT+=1
)
exit /b
