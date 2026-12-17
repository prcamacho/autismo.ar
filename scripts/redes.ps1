# Windows DPAPI ties each credential to the current Windows user.
[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)]
  [ValidateSet('conectar','estado','revisar','publicar')]
  [string] $Accion,
  [ValidateSet('instagram','facebook','ambas')]
  [string] $Red = 'ambas',
  [string] $Video = '',
  [string] $Texto = '',
  [switch] $EntradaLocal,
  [switch] $GeneradoConIA,
  [switch] $ConfirmarPublicacionPublica
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ([Environment]::OSVersion.Platform -ne 'Win32NT') { throw 'Este comando usa la proteccion de credenciales de Windows.' }
$Red = $Red.ToLowerInvariant()
$Accion = $Accion.ToLowerInvariant()
if ($Accion -eq 'conectar' -and $Red -ne 'ambas') { throw 'La conexion comprueba las dos cuentas vinculadas.' }
if ($EntradaLocal -and ($Accion -ne 'conectar' -or ![Console]::IsInputRedirected)) { throw 'Entrada local invalida.' }
if ($Accion -eq 'publicar' -and !$ConfirmarPublicacionPublica) { throw 'La audiencia del Reel es publica. Revisa el contenido antes de confirmar.' }
$root = Join-Path $env:LOCALAPPDATA 'autismo.ar'
$networks = if ($Red -eq 'ambas') { 'instagram','facebook' } else { $Red }
$grants = @()
$saved = $null
$file = Join-Path $root 'pagina.dpapi'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
if ($Accion -in 'revisar','publicar') {
  if ($Video -notmatch '(?i)\.mp4$' -or $Texto -notmatch '(?i)\.txt$' -or $Video -match '^[\\/]{2}' -or $Texto -match '^[\\/]{2}') {
    throw 'Se necesita un MP4 y un TXT en el disco local.'
  }
  $Video = (Resolve-Path -LiteralPath $Video).ProviderPath
  $Texto = (Resolve-Path -LiteralPath $Texto).ProviderPath
  if ((Get-Item -LiteralPath $Texto).Length -gt 16384) { throw 'Texto demasiado largo.' }
}
$token = ''
if ($Accion -ne 'revisar') {
  if ($Accion -eq 'conectar') {
    $secure = if ($EntradaLocal) {
      ConvertTo-SecureString -String ([Console]::In.ReadLine()) -AsPlainText -Force
    } else { Read-Host 'Pega el token de la pagina de Meta para verificar ambas redes y pulsa Entrar' -AsSecureString }
    if (!$secure.Length) { throw 'Cancelado. No se reemplazo ninguna credencial.' }
    $saved = ConvertFrom-SecureString -SecureString $secure
  } else {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw 'Falta conectar la pagina en esta computadora.' }
    $secure = ConvertTo-SecureString (Get-Content -LiteralPath $file -Raw).Trim()
  }
  try { $token = [System.Net.NetworkCredential]::new('', $secure).Password.Trim() }
  finally { $secure.Dispose() }
}
foreach ($network in $networks) {
  $grants += @{ network=$network; token=$token }
}
$payload = @{action=$Accion; grants=$grants; path=$Video; captionPath=$Texto; ai=[bool]$GeneradoConIA; publicConsent=[bool]$ConfirmarPublicacionPublica}
Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
  $payload | ConvertTo-Json -Compress -Depth 4 | node --import tsx scripts/meta.ts
  if ($LASTEXITCODE -ne 0) { throw 'Operacion incompleta. No se guardaron credenciales nuevas.' }
  if ($Accion -eq 'conectar') {
    [void][System.IO.Directory]::CreateDirectory($root)
    $temp = Join-Path $root ([Guid]::NewGuid().ToString('N') + '.dpapi')
    [System.IO.File]::WriteAllText($temp, $saved)
    if ([System.IO.File]::Exists($file)) { [System.IO.File]::Replace($temp, $file, [NullString]::Value) }
    else { [System.IO.File]::Move($temp, $file) }
    Write-Host 'Acceso de las dos redes verificado y guardado para este usuario de Windows.'
  }
} finally {
  $payload = $null
  $token = $null
  $grants = $null
  Pop-Location
}
