<#
  Baixa (ou restaura) os pedidos e as contas do backend de produção (Discloud) para o seu computador.

  Por que existe: os pedidos e as contas ficam em arquivos dentro do backend. Se a hospedagem apagar a pasta do app a
  cada novo envio do código, os arquivos se perdem. Baixe ANTES de enviar uma versão nova e, se faltar dado depois,
  restaure. Também serve como cópia de segurança de rotina (por exemplo, toda sexta).

  Uso (no CMD ou PowerShell, na pasta do projeto):
    powershell -ExecutionPolicy Bypass -File scripts\baixar-backup.ps1 -Url https://multsystemsapi.discloud.app
    powershell -ExecutionPolicy Bypass -File scripts\baixar-backup.ps1 -Url https://... -Restaurar C:\caminho\pedidos-2026-12-01-0900.json -Tipo pedidos
    ... -Restaurar <arquivo> -Tipo pedidos -Forcar     (substitui mesmo se já houver pedidos; o arquivo atual é guardado antes)

  O login é o de administrador do backend (ADMIN_EMAIL / ADMIN_PASSWORD, o mesmo do envio do CSV). O script pergunta o
  e-mail e a senha, ou lê as variáveis de ambiente MULT_ADMIN_EMAIL e MULT_ADMIN_SENHA. A senha não aparece na tela nem
  é gravada em lugar nenhum.

  Os arquivos baixados têm dados pessoais dos clientes (nome e WhatsApp): guarde numa pasta sua, sem compartilhar.
#>
param(
  [Parameter(Mandatory = $true)][string]$Url,
  [string]$Pasta = (Join-Path ([Environment]::GetFolderPath("MyDocuments")) "backup-multsystems"),
  [string]$Restaurar,
  [ValidateSet("pedidos", "contas")][string]$Tipo,
  [switch]$Forcar
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Url = $Url.TrimEnd("/")
if ($Url -notmatch '^https://' -and $Url -notmatch '^http://(localhost|127\.0\.0\.1)(:\d+)?$') {
  throw "Use o endereço https:// do backend (http:// só vale para localhost)."
}

# ---------- Login de administrador ----------
$email = $env:MULT_ADMIN_EMAIL
if (-not $email) { $email = Read-Host "E-mail do administrador do backend" }
$senhaTexto = $env:MULT_ADMIN_SENHA
if (-not $senhaTexto) {
  $seguro = Read-Host "Senha do administrador" -AsSecureString
  $senhaTexto = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($seguro))
}

function LerErro($erro) {
  try {
    $resposta = $erro.Exception.Response
    $leitor = New-Object IO.StreamReader($resposta.GetResponseStream())
    $texto = $leitor.ReadToEnd()
    return @{ Status = [int]$resposta.StatusCode; Texto = $texto }
  } catch {
    return @{ Status = 0; Texto = $erro.Exception.Message }
  }
}

try {
  $login = Invoke-RestMethod -Uri "$Url/api/admin/login" -Method Post -ContentType "application/json" `
    -Body (@{ email = $email; password = $senhaTexto } | ConvertTo-Json) -TimeoutSec 60
} catch {
  $e = LerErro $_
  if ($e.Status -eq 401) { throw "E-mail ou senha de administrador incorretos." }
  throw "Não consegui entrar no backend ($($e.Status)): $($e.Texto)"
}
$senhaTexto = $null
$cabecalho = @{ Authorization = "Bearer $($login.token)" }

# ---------- Restaurar ----------
if ($Restaurar) {
  if (-not $Tipo) { throw "Informe -Tipo pedidos ou -Tipo contas junto com -Restaurar." }
  if (-not (Test-Path $Restaurar)) { throw "Arquivo não encontrado: $Restaurar" }
  $corpo = [IO.File]::ReadAllBytes((Resolve-Path $Restaurar))
  $consulta = if ($Forcar) { "?forcar=1" } else { "" }
  try {
    $r = Invoke-RestMethod -Uri "$Url/api/backup/restaurar/$Tipo$consulta" -Method Put -Headers $cabecalho `
      -ContentType "application/json; charset=utf-8" -Body $corpo -TimeoutSec 300
    Write-Host "Restaurado: $($r.registros) registros de $Tipo." -ForegroundColor Green
    if ($r.copiaAnterior) { Write-Host "  O arquivo que estava lá foi guardado como $($r.copiaAnterior)." }
  } catch {
    $e = LerErro $_
    if ($e.Status -eq 409) { Write-Host "O backend já tem $Tipo guardados. Se quiser substituir mesmo assim, repita com -Forcar." -ForegroundColor Yellow; exit 2 }
    throw "Falha ao restaurar ($($e.Status)): $($e.Texto)"
  }
  exit 0
}

# ---------- Baixar ----------
New-Item -ItemType Directory -Force $Pasta | Out-Null
$carimbo = Get-Date -Format "yyyy-MM-dd-HHmm"
$baixou = 0
foreach ($t in "pedidos", "contas") {
  $destino = Join-Path $Pasta "$t-$carimbo.json"
  $temporario = "$destino.baixando"
  try {
    Invoke-WebRequest -Uri "$Url/api/backup/atual/$t" -Headers $cabecalho -OutFile $temporario -UseBasicParsing -TimeoutSec 300 | Out-Null
    Move-Item $temporario $destino -Force
    # No PowerShell 5.1 a lista vem como um objeto só pelo "pipe": por isso o resultado vai primeiro para uma variável.
    $lista = ConvertFrom-Json (Get-Content $destino -Raw -Encoding UTF8)
    $quantos = @($lista).Count
    Write-Host "  ${t} -> $destino ($quantos registros)" -ForegroundColor Green
    $baixou++
  } catch {
    Remove-Item $temporario -Force -ErrorAction SilentlyContinue
    $e = LerErro $_
    if ($e.Status -eq 404) { Write-Host "  ${t}: ainda não há dados no backend." -ForegroundColor Yellow }
    else { throw "Falha ao baixar ${t} ($($e.Status)): $($e.Texto)" }
  }
}
Write-Host ""
Write-Host "Pasta dos backups: $Pasta" -ForegroundColor Cyan
if ($baixou -eq 0) { Write-Host "Nada para guardar ainda." }
