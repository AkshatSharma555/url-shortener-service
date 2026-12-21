$ErrorActionPreference = 'Stop'
$env:ATLAS_TEST_RUN = [guid]::NewGuid().ToString('N')
$env:TEST_SECRET = [guid]::NewGuid().ToString('N')
$env:API_KEY = [guid]::NewGuid().ToString('N')
$env:NODE_ENV = 'test'
$name = "atlas-it-$env:ATLAS_TEST_RUN"
$argsIT = @('compose','--env-file','.env.example','-p',$name,'-f','compose.integration.yml')
$existing = docker ps -aq --filter "label=com.docker.compose.project=$name"
if ($LASTEXITCODE -or $existing) {throw 'Cannot establish fresh project'}
function Get-TestPort($service,$port) {
  $id = docker @argsIT ps -q $service
  if (!$id -or $LASTEXITCODE) { throw 'Missing container' }
  $state = docker inspect $id | ConvertFrom-Json
  $binding = $state.NetworkSettings.Ports."$port/tcp"
  if ($state.Config.Labels.'com.docker.compose.project' -ne $name -or
      $state.Config.Labels.'com.docker.compose.service' -ne $service -or
      $state.State.Health.Status -ne 'healthy' -or $binding.Count -ne 1 -or
      $binding[0].HostIp -ne '127.0.0.1' -or [int]$binding[0].HostPort -le 1024) {throw 'Ownership or binding mismatch'}
  return [int]$binding[0].HostPort
}
try {
  docker @argsIT up -d --wait --wait-timeout 80
  if ($LASTEXITCODE) { throw 'Test startup failed' }
  $pg = Get-TestPort db 5432
  $rd = Get-TestPort cache 6379
  if ($pg -eq $rd -or $pg -eq 5432 -or $rd -eq 6379) {throw 'Unexpected mapping'}
  $dbName = "atlas_test_$env:ATLAS_TEST_RUN"
  $actual = docker @argsIT exec -T db psql -U atlas_test -d $dbName -Atc 'SELECT current_database()'
  if ($actual -ne $dbName -or (docker @argsIT exec -T cache redis-cli dbsize) -ne '0') {throw 'Store identity mismatch'}
  Write-Output 'Verified project, fresh stores, loopback mappings and health'
  $env:DATABASE_URL = "postgresql://atlas_test:$env:TEST_SECRET@127.0.0.1:$pg/$dbName"
  $env:REDIS_URL = "redis://:$env:TEST_SECRET@127.0.0.1:$rd"
  $env:CHECKPOINT_DISABLE = '1'
  $migration = & .\node_modules\.bin\prisma.cmd migrate deploy 2>&1
  if ($LASTEXITCODE) {throw 'Test migration failed'}
  $run = & .\node_modules\.bin\vitest.cmd run tests/integration --reporter=dot 2>&1
  $run | Where-Object {$_ -match 'Test Files|Tests  |FAIL  |❯ tests/' -and $_ -notmatch 'reqId|requestId'}
  if ($LASTEXITCODE) { throw 'Integration failure' }
} finally {
  docker @argsIT down --timeout 8
}
