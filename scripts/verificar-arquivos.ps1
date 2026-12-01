param(
  [ValidateRange(1, 3)]
  [int]$Parte = 1,

  [ValidateRange(1, 3)]
  [int]$TotalPartes = 1,

  [ValidateRange(0, 5000)]
  [int]$AtrasoMs = 500
)

$ErrorActionPreference = "Stop"
$raiz = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path.TrimEnd("\")
$ignoradas = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
foreach ($nome in ".git", "node_modules", ".next", ".teste-local") {
  [void]$ignoradas.Add($nome)
}

$pastas = [System.Collections.Generic.Stack[string]]::new()
$arquivos = [System.Collections.Generic.List[string]]::new()
$falhasDeEnumeracao = [System.Collections.Generic.List[string]]::new()
$pastas.Push($raiz)

while ($pastas.Count -gt 0) {
  $pasta = $pastas.Pop()
  try {
    foreach ($arquivo in [System.IO.Directory]::GetFiles($pasta)) {
      $arquivos.Add($arquivo)
    }
  } catch {
    $falhasDeEnumeracao.Add("$pasta : $($_.Exception.Message)")
  }

  try {
    foreach ($subpasta in [System.IO.Directory]::GetDirectories($pasta)) {
      $nome = [System.IO.Path]::GetFileName($subpasta.TrimEnd("\"))
      if (-not $ignoradas.Contains($nome)) {
        $pastas.Push($subpasta)
      }
    }
  } catch {
    $falhasDeEnumeracao.Add("$pasta : $($_.Exception.Message)")
  }
}

$arquivos.Sort([System.StringComparer]::OrdinalIgnoreCase)
$minhaParte = [System.Collections.Generic.List[string]]::new()
for ($i = 0; $i -lt $arquivos.Count; $i++) {
  if (($i % $TotalPartes) -eq ($Parte - 1)) {
    $minhaParte.Add($arquivos[$i])
  }
}

Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [INFO] Raiz: $raiz" -ForegroundColor Cyan
Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [INFO] Arquivos encontrados: $($arquivos.Count); parte $($Parte)/$($TotalPartes): $($minhaParte.Count)" -ForegroundColor Cyan
Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [INFO] Ignorados: .git, node_modules, .next, .teste-local" -ForegroundColor DarkGray

$verificados = 0
$falhas = 0
[long]$totalBytes = 0
$buffer = New-Object byte[] 65536

foreach ($arquivo in $minhaParte) {
  $relativo = $arquivo.Substring($raiz.Length).TrimStart("\")
  $stream = $null
  Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [CHECK] $relativo" -ForegroundColor Gray
  try {
    $stream = [System.IO.File]::Open(
      $arquivo,
      [System.IO.FileMode]::Open,
      [System.IO.FileAccess]::Read,
      [System.IO.FileShare]::ReadWrite
    )
    [long]$bytesLidos = 0
    while (($lidos = $stream.Read($buffer, 0, $buffer.Length)) -gt 0) {
      $bytesLidos += $lidos
    }
    $stream.Dispose()
    $stream = $null
    $totalBytes += $bytesLidos
    $verificados++
    Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [OK] $relativo | $bytesLidos bytes lidos" -ForegroundColor Green
  } catch {
    $falhas++
    Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [FALHA] $relativo | $($_.Exception.Message)" -ForegroundColor Red
  } finally {
    if ($stream) {
      $stream.Dispose()
    }
  }
  if ($AtrasoMs -gt 0) {
    Start-Sleep -Milliseconds $AtrasoMs
  }
}

foreach ($falha in $falhasDeEnumeracao) {
  $falhas++
  Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [FALHA] Nao foi possivel listar: $falha" -ForegroundColor Red
}

Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [RESUMO] verificados=$verificados falhas=$falhas bytes=$totalBytes parte=$Parte/$TotalPartes" -ForegroundColor Cyan
if ($falhas -gt 0) {
  exit 1
}
