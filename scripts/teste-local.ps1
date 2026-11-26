<#
  Ambiente de teste local: sobe o backend (pedidos) e o site juntos, com dados de teste separados dos reais.

  Uso (no CMD, na pasta do projeto):
    teste-local                 sobe backend + site e abre o painel
    teste-local -Exemplos       apaga os pedidos de teste e cria pedidos de exemplo em cada estado
    teste-local -Limpar         apaga os pedidos de teste (começa do zero)
    teste-local -Parar          fecha o backend e o site de teste

  Como funciona:
  - O backend roda numa cópia em .teste-local\backend (ignorada pelo git). A cada execução o código
    de "Backend Multsystems\src" é copiado de novo para lá, então você testa sempre a versão atual,
    sem instalar nada nem gravar nada na pasta do backend (que é enviada para a Discloud).
  - Os pedidos de teste ficam em .teste-local\dados\pedidos.json e as contas em .teste-local\dados\contas.json.
    Os reais nunca são tocados.
  - O token entre site e backend é o PEDIDOS_API_TOKEN do .env.local do site (o mesmo valor é passado
    ao backend como SITE_API_TOKEN). A senha do painel é a PAINEL_SENHA do .env.local.
#>
param(
  [switch]$Exemplos,
  [switch]$Limpar,
  [switch]$Parar
)

$ErrorActionPreference = "Stop"
$site = Split-Path -Parent $PSScriptRoot
$backendOrigem = Join-Path (Split-Path -Parent $site) "Backend Multsystems"
$teste = Join-Path $site ".teste-local"
$backendTeste = Join-Path $teste "backend"
$dados = Join-Path $teste "dados"
$arquivoPedidos = Join-Path $dados "pedidos.json"
$arquivoContas = Join-Path $dados "contas.json"
$node = Join-Path $env:LOCALAPPDATA "Programs\node-v26.13.1-win-x64"
$env:PATH = "$node;$env:PATH"

function Escrever($texto, $cor = "Cyan") { Write-Host $texto -ForegroundColor $cor }

function PararPorta($porta) {
  $conexoes = Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conexoes) {
    try { Stop-Process -Id $c.OwningProcess -Force -ErrorAction Stop; Escrever "  Porta $porta liberada." "DarkGray" } catch {}
  }
}

function LerVariavel($nome) {
  $arquivo = Join-Path $site ".env.local"
  if (-not (Test-Path $arquivo)) { return $null }
  $linha = Select-String -Path $arquivo -Pattern "^$nome=" | Select-Object -Last 1
  if (-not $linha) { return $null }
  return ($linha.Line -replace "^$nome=", "").Trim().Trim('"')
}

function EsperarPorta($porta, $segundos) {
  for ($i = 0; $i -lt $segundos; $i++) {
    if (Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue) { return $true }
    Start-Sleep 1
  }
  return $false
}

if ($Parar) {
  Escrever "Parando o ambiente de teste..."
  PararPorta 8080
  PararPorta 3000
  Escrever "Pronto." "Green"
  exit 0
}

# ---------- Conferências ----------
if (-not (Test-Path (Join-Path $node "node.exe"))) { throw "Node não encontrado em $node." }
if (-not (Test-Path $backendOrigem)) { throw "Pasta do backend não encontrada: $backendOrigem" }
$token = LerVariavel "PEDIDOS_API_TOKEN"
$url = LerVariavel "PEDIDOS_API_URL"
if (-not $token -or -not $url -or -not (LerVariavel "PAINEL_SENHA") -or -not (LerVariavel "PAINEL_SEGREDO")) {
  throw "Faltam variáveis no .env.local do site (PEDIDOS_API_URL, PEDIDOS_API_TOKEN, PAINEL_SENHA, PAINEL_SEGREDO). Veja o .env.example."
}

New-Item -ItemType Directory -Force $backendTeste, $dados | Out-Null

if ($Limpar -or $Exemplos) {
  if (Test-Path $arquivoPedidos) { Remove-Item $arquivoPedidos -Force }
  if (Test-Path $arquivoContas) { Remove-Item $arquivoContas -Force }
  # Sobra de versões antigas deste script, que gravavam "pedidos.json " (com espaço no fim).
  cmd /c "del /f /q `"\\?\$arquivoPedidos `" 2>nul" | Out-Null
  Escrever "Pedidos e contas de teste apagados." "Yellow"
}

# ---------- Backend de teste ----------
Escrever "Copiando o código atual do backend..."
robocopy (Join-Path $backendOrigem "src") (Join-Path $backendTeste "src") /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
Copy-Item (Join-Path $backendOrigem "package.json"), (Join-Path $backendOrigem "package-lock.json") $backendTeste -Force

# Instala as dependências só na primeira vez ou quando o package-lock mudar.
$marca = Join-Path $backendTeste ".lock-instalado"
$hashLock = (Get-FileHash (Join-Path $backendTeste "package-lock.json")).Hash
if (-not (Test-Path (Join-Path $backendTeste "node_modules")) -or -not (Test-Path $marca) -or (Get-Content $marca) -ne $hashLock) {
  Escrever "Instalando as dependências do backend de teste (só na primeira vez)..."
  Push-Location $backendTeste
  try { & npm ci --no-audit --no-fund --loglevel=error; if ($LASTEXITCODE -ne 0) { throw "npm ci falhou." } } finally { Pop-Location }
  Set-Content $marca $hashLock
}

PararPorta 8080
PararPorta 3000

# Variáveis só deste backend de teste (não usam nem alteram o .env do backend real).
$csv = Join-Path $backendOrigem "produtos.csv"
# `set "NOME=valor"` com aspas: sem elas, o CMD grava o espaço antes do && no fim do valor
# (era assim que o arquivo de pedidos virava "pedidos.json " e o -Limpar não o achava).
$varsBackend = @(
  "set `"NODE_ENV=development`"",
  "set `"PORT=8080`"",
  "set `"SITE_API_TOKEN=$token`"",
  "set `"PEDIDOS_PATH=$arquivoPedidos`"",
  "set `"CONTAS_PATH=$arquivoContas`"",
  "set `"CSV_PATH=$csv`"",
  "set `"BACKUP_DIR=$(Join-Path $teste 'backups')`"",
  "set `"UPLOADS_DIR=$(Join-Path $teste 'uploads')`"",
  "set `"PATH=$node;%PATH%`""
) -join " && "
Escrever "Subindo o backend de teste (porta 8080)..."
Start-Process cmd.exe -ArgumentList "/k title Backend de teste (8080) && $varsBackend && cd /d `"$backendTeste`" && node --import tsx src/index.ts" -WorkingDirectory $backendTeste
if (-not (EsperarPorta 8080 40)) { throw "O backend de teste não subiu. Veja a janela 'Backend de teste'." }
Escrever "  Backend no ar." "Green"

# ---------- Pedidos de exemplo ----------
if ($Exemplos) {
  Escrever "Criando pedidos de exemplo..."
  & node (Join-Path $PSScriptRoot "pedidos-exemplo.mjs") "http://localhost:8080" $token
  if ($LASTEXITCODE -ne 0) { throw "Falha ao criar os pedidos de exemplo." }
}

# ---------- Site ----------
Escrever "Subindo o site (porta 3000)..."
Start-Process cmd.exe -ArgumentList "/k title Site de teste (3000) && set `"PATH=$node;%PATH%`" && cd /d `"$site`" && node node_modules/next/dist/bin/next dev --port 3000" -WorkingDirectory $site
if (-not (EsperarPorta 3000 90)) { throw "O site não subiu. Veja a janela 'Site de teste'." }
try { Invoke-WebRequest "http://localhost:3000/painel/login" -UseBasicParsing -TimeoutSec 120 | Out-Null } catch {}

Escrever ""
Escrever "Ambiente de teste pronto:" "Green"
Escrever "  Site ............ http://localhost:3000"
Escrever "  Carrinho ........ http://localhost:3000/carrinho"
Escrever "  Painel .......... http://localhost:3000/painel   (senha: PAINEL_SENHA do .env.local)"
Escrever "  Pedidos de teste  $arquivoPedidos"
Escrever "Para fechar: teste-local -Parar (ou feche as duas janelas)."
Start-Process "http://localhost:3000/painel"
