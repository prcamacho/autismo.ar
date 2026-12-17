# Read-only Graph confirmation. Only return a verified public permalink and ID.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][ValidateSet('instagram','facebook')][string]$Red,
    [Parameter(Mandatory=$true)][ValidatePattern('^[1-9]\d{1,24}$')][string]$Media,
    [Parameter(Mandatory=$true)][ValidatePattern('^[1-9]\d{1,24}$')][string]$Cuenta,
    [Parameter(Mandatory=$true)][ValidatePattern('^[a-z0-9_.]+$')][string]$Nombre,
    [Parameter(Mandatory=$true)][ValidatePattern('^[a-f0-9]{64}$')][string]$Huella,
    [switch]$Contenedor
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$headers = $null
$secure = $null
$sha = [Security.Cryptography.SHA256]::Create()
function Read-PublicReel([string]$resource) {
    $response = Invoke-RestMethod -Method Get -Uri ('https://graph.facebook.com/v27.0/' + $resource) -Headers $headers -MaximumRedirection 0 -TimeoutSec 25
    if (!$response -or $response.error) { throw 'Graph' }
    return $response
}
function Test-Caption([string]$text) {
    $bytes = [Text.Encoding]::UTF8.GetBytes(($text -replace '\r','').Trim())
    $hash = [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-','')
    return $hash -eq $Huella
}
try {
    $file = Join-Path $env:LOCALAPPDATA 'autismo.ar\pagina.dpapi'
    $secure = ConvertTo-SecureString (Get-Content -LiteralPath $file -Raw).Trim()
    $headers = @{Authorization='Bearer '+[Net.NetworkCredential]::new('', $secure).Password.Trim()}
    if ($Red -eq 'instagram') {
        $fields = 'id,permalink,media_product_type,username,caption'
        if ($Contenedor) {
            # A pending IG marker holds a creation container, never a media ID.
            $container = Read-PublicReel ($Media+'?fields=id,status_code')
            if ($container.id -cne $Media -or $container.status_code -cne 'PUBLISHED') { throw 'Pending' }
            $feed = Read-PublicReel ($Cuenta+'/media?fields='+$fields+'&limit=50')
            $matchesFound = @($feed.data | Where-Object {
                $_.username -ceq $Nombre -and $_.media_product_type -ceq 'REELS' -and (Test-Caption $_.caption)
            })
            if ($matchesFound.Count -ne 1) { throw 'Ambiguous' }
            $Media = [string]$matchesFound[0].id
            if ($Media -notmatch '^[1-9]\d{1,24}$') { throw 'Invalid' }
        }
        $reel = Read-PublicReel ($Media+'?fields='+$fields)
        $permalink = [string]$reel.permalink
        if ($reel.id -cne $Media -or $reel.username -cne $Nombre -or $reel.media_product_type -cne 'REELS' -or
            $permalink -cnotmatch '^https://www\.instagram\.com/reel/[-_a-zA-Z0-9]+/$' -or !(Test-Caption $reel.caption)) { throw 'Mismatch' }
    } else {
        $reel = Read-PublicReel ($Media+'?fields=id,permalink_url,from,description,status,published,privacy')
        $phase = $reel.status.publishing_phase
        $path = '/reel/'+$Media+'/'
        $permalink = 'https://www.facebook.com'+$path
        if ($reel.id -cne $Media -or $reel.from.id -cne $Cuenta -or $reel.published -ne $true -or
            $reel.privacy.value -cne 'EVERYONE' -or $reel.status.video_status -cne 'ready' -or
            $phase.status -cnotin @('complete','completed') -or $phase.publish_status -cne 'published' -or
            $reel.permalink_url -cnotin @($path,$permalink) -or !(Test-Caption $reel.description)) { throw 'Mismatch' }
    }
    @{id=$Media;permalink=$permalink} | ConvertTo-Json -Compress
} catch {
    # Never forward Graph errors, signed URLs, credentials or the local profile path.
    exit 1
} finally {
    if ($null -ne $secure) { $secure.Dispose() }
    $sha.Dispose()
    $headers = $null
}
