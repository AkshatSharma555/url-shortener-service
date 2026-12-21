# Run once per new local project. Never overwrite an existing credential set.
$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot '../.service-secrets'
if (Test-Path -LiteralPath $dir) {throw 'Credential directory exists. Reuse it or review manually.'}
New-Item -ItemType Directory -Path $dir | Out-Null
function New-ServiceSecret { [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)) }
function Write-ServiceSecret($name, $content) {
  Set-Content -LiteralPath (Join-Path $dir $name) -Value $content -Encoding utf8NoBOM -NoNewline
}
$db = New-ServiceSecret
$redis = New-ServiceSecret
Write-ServiceSecret 'postgres' $db
Write-ServiceSecret 'redis.conf' "requirepass $redis`nappendonly yes`n"
Write-ServiceSecret 'redis.env' "REDISCLI_AUTH=$redis"
Write-ServiceSecret 'app.env' "DATABASE_URL=postgresql://atlas:$db@postgres:5432/atlas_links`nREDIS_URL=redis://:$redis@redis:6379`nAPI_KEY=$(New-ServiceSecret)"
Write-ServiceSecret 'metrics' (New-ServiceSecret)
Write-Output 'Created ignored local secrets. Preserve them with the stack data.'
