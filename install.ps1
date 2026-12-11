<#
.SYNOPSIS
  KidLab installer for Windows (PowerShell 5.1+ / 7+).

.DESCRIPTION
  Clones or updates the public repository, starts the right compose file, and
  prints the first-run setup token from the container log. Idempotent: it never
  deletes the data directory or volume.

  One-command install:
    irm https://raw.githubusercontent.com/niels-emmer/KidLab/main/install.ps1 | iex

  With options:
    irm https://raw.githubusercontent.com/niels-emmer/KidLab/main/install.ps1 -OutFile install.ps1
    powershell -ExecutionPolicy Bypass -File .\install.ps1 --port 3000

  Requirements: Docker Desktop with Compose >= 2.24 and git for Windows.
#>

$ErrorActionPreference = 'Stop'

$RepoUrl = if ($env:KIDLAB_REPO_URL) { $env:KIDLAB_REPO_URL } else { 'https://github.com/niels-emmer/KidLab.git' }
$SetupLabel = 'KIDLAB FIRST-RUN SETUP TOKEN:'
$ComposeMinMajor = 2
$ComposeMinMinor = 24

$Dir = $null
$Port = 3000
$Mode = 'lan'
$ProxyNetwork = 'proxy-net'
$Data = $null
$NoStart = $false
$CreateNetwork = $false
$VolumeName = if ($env:KIDLAB_VOLUME) { $env:KIDLAB_VOLUME } else { 'kidlab-data' }

function Write-Info([string]$Message) { Write-Host $Message }
function Write-Warn([string]$Message) { Write-Host "KidLab install: warning: $Message" -ForegroundColor Yellow }
function Fail([string]$Message) {
  Write-Host "KidLab install: $Message" -ForegroundColor Red
  exit 1
}

function Show-Usage {
  @'
KidLab installer (Windows)

Usage: install.ps1 [options]

Options:
  --dir PATH            Install directory (default: %USERPROFILE%\kidlab)
  --port N              LAN port to publish (default: 3000)
  --lan                 Serve on the LAN directly (default)
  --proxy               Run behind an external reverse-proxy network
  --proxy-network NAME  External proxy network (default: proxy-net)
  --data PATH           Host data directory for LAN mode (default: <dir>\data)
  --create-network      Create --proxy-network if it does not exist
  --no-start            Clone and configure only; do not start containers
  --help                Show this help

LAN mode publishes http://<lan-ip>:<port> and stores data in <dir>\data.
Proxy mode publishes no host port; point Nginx Proxy Manager (or another proxy)
at http://kidlab:3000 on the external network. It writes an optional .env with
TRUST_PROXY=1, PROXY_NETWORK=<name> and the volume name, and creates the
external data volume before starting. Select an image with KIDLAB_IMAGE (for
example KIDLAB_IMAGE=kidlab:1.5.0).

A fresh install prints a first-run setup token. Complete setup before exposing
the app publicly.
'@ | Write-Host
}

if ($PSVersionTable.PSVersion.Major -lt 5) {
  Fail 'PowerShell 5.1 or newer is required.'
}

# --- Flags (accept --dir or -dir, with a value or key=value) ----------------

$i = 0
while ($i -lt $args.Count) {
  $raw = [string]$args[$i]
  $eq = $raw.IndexOf('=')
  if ($eq -ge 0) {
    $key = $raw.Substring(0, $eq)
    $inline = $raw.Substring($eq + 1)
  } else {
    $key = $raw
    $inline = $null
  }
  $key = $key.TrimStart('-').ToLowerInvariant()

  switch ($key) {
    'dir' {
      if ($null -ne $inline) { $Dir = $inline }
      else {
        $i++
        if ($i -ge $args.Count) { Fail '--dir needs a value' }
        $Dir = [string]$args[$i]
      }
    }
    'port' {
      if ($null -ne $inline) { $PortText = $inline }
      else {
        $i++
        if ($i -ge $args.Count) { Fail '--port needs a value' }
        $PortText = [string]$args[$i]
      }
      $parsed = 0
      if (-not [int]::TryParse($PortText, [ref]$parsed)) { Fail '--port must be a whole number' }
      $Port = $parsed
    }
    'data' {
      if ($null -ne $inline) { $Data = $inline }
      else {
        $i++
        if ($i -ge $args.Count) { Fail '--data needs a value' }
        $Data = [string]$args[$i]
      }
    }
    'lan' { $Mode = 'lan' }
    'proxy' { $Mode = 'proxy' }
    'proxy-network' {
      if ($null -ne $inline) { $ProxyNetwork = $inline }
      else {
        $i++
        if ($i -ge $args.Count) { Fail '--proxy-network needs a value' }
        $ProxyNetwork = [string]$args[$i]
      }
    }
    'create-network' { $CreateNetwork = $true }
    'no-start' { $NoStart = $true }
    'help' { Show-Usage; exit 0 }
    '' { }
    default { Fail "unknown option: $raw (try --help)" }
  }
  $i++
}

if ($Port -lt 1 -or $Port -gt 65535) { Fail '--port must be between 1 and 65535' }
if ([string]::IsNullOrWhiteSpace($ProxyNetwork)) { Fail '--proxy-network cannot be empty' }
if ([string]::IsNullOrWhiteSpace($Dir)) { $Dir = Join-Path $env:USERPROFILE 'kidlab' }
if ($Dir -eq '~') { $Dir = $env:USERPROFILE }
elseif ($Dir -like '~/*' -or $Dir -like '~\*') { $Dir = Join-Path $env:USERPROFILE $Dir.Substring(2) }
if (-not [IO.Path]::IsPathRooted($Dir)) { $Dir = Join-Path (Get-Location) $Dir }
$Dir = [IO.Path]::GetFullPath($Dir)

if ([string]::IsNullOrWhiteSpace($Data)) {
  $Data = Join-Path $Dir 'data'
} else {
  if ($Data -eq '~') { $Data = $env:USERPROFILE }
  elseif ($Data -like '~/*' -or $Data -like '~\*') { $Data = Join-Path $env:USERPROFILE $Data.Substring(2) }
  if (-not [IO.Path]::IsPathRooted($Data)) { $Data = Join-Path (Get-Location) $Data }
  $Data = [IO.Path]::GetFullPath($Data)
}

$ComposeRel = if ($Mode -eq 'proxy') { 'docker/docker-compose.homeserver.yml' } else { 'docker/docker-compose.yml' }

# --- Preflight --------------------------------------------------------------

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Fail 'Docker is not installed. Install Docker Desktop first.'
}
& docker info *> $null
if ($LASTEXITCODE -ne 0) { Fail 'The Docker daemon is not reachable. Start Docker Desktop and try again.' }
& docker compose version *> $null
if ($LASTEXITCODE -ne 0) { Fail 'Docker Compose v2 is required (docker compose). Update Docker Desktop.' }

$ComposeMajor = 0
$ComposeMinor = 0
try {
  $versionText = (& docker compose version --short 2>$null | Out-String).Trim().TrimStart('v')
  $versionParts = $versionText.Split('.')
  [void][int]::TryParse($versionParts[0], [ref]$ComposeMajor)
  if ($versionParts.Count -gt 1) { [void][int]::TryParse($versionParts[1], [ref]$ComposeMinor) }
} catch {
  $ComposeMajor = 0
  $ComposeMinor = 0
}
if ($ComposeMajor -lt $ComposeMinMajor -or ($ComposeMajor -eq $ComposeMinMajor -and $ComposeMinor -lt $ComposeMinMinor)) {
  Fail "Docker Compose $ComposeMinMajor.$ComposeMinMinor+ is required for optional env files (found '$versionText'). Update Docker Desktop."
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Fail 'git is required (the installer clones the repository). Install Git for Windows.'
}

function Test-PortInUse([int]$PortToCheck) {
  try {
    $listeners = @(Get-NetTCPConnection -LocalPort $PortToCheck -State Listen -ErrorAction Stop)
    if ($listeners.Count -gt 0) { return $true }
  } catch {
    try {
      $client = New-Object System.Net.Sockets.TcpClient
      $async = $client.BeginConnect('127.0.0.1', $PortToCheck, $null, $null)
      $connected = $async.AsyncWaitHandle.WaitOne(300) -and $client.Connected
      $client.Close()
      return $connected
    } catch {
      return $false
    }
  }
  return $false
}

if ($Mode -eq 'lan' -and -not $NoStart -and (Test-PortInUse $Port)) {
  $published = (& docker ps --filter 'name=^kidlab$' --format '{{.Ports}}' 2>$null) -join ' '
  if ($published -match ":$Port->3000/tcp") {
    Write-Info "KidLab is already running on port $Port; updating in place."
  } else {
    Fail "port $Port is already in use. Pick another with --port N."
  }
}

# --- Repository -------------------------------------------------------------

if (Test-Path -LiteralPath $Dir) {
  $existing = @(Get-ChildItem -Force -LiteralPath $Dir -ErrorAction SilentlyContinue)
} else {
  New-Item -ItemType Directory -Force -Path $Dir | Out-Null
  $existing = @()
}

if (Test-Path -LiteralPath (Join-Path $Dir '.git')) {
  $dirty = & git -C $Dir status --porcelain 2>$null
  if ($dirty) {
    Write-Warn "$Dir has local changes; leaving them untouched and skipping the git update."
  } else {
    Write-Info "Updating KidLab in $Dir..."
    & git -C $Dir fetch --quiet origin
    if ($LASTEXITCODE -ne 0) { Fail 'git fetch failed. Check your network connection.' }
    & git -C $Dir checkout --quiet main
    if ($LASTEXITCODE -ne 0) { Fail 'git checkout main failed.' }
    & git -C $Dir pull --quiet --ff-only origin main
    if ($LASTEXITCODE -ne 0) { Fail 'git pull --ff-only failed.' }
  }
} elseif ($existing.Count -gt 0) {
  Fail "$Dir is not empty and is not a KidLab checkout. Choose another directory with --dir."
} else {
  Write-Info "Cloning KidLab into $Dir..."
  & git clone --quiet $RepoUrl $Dir
  if ($LASTEXITCODE -ne 0) { Fail 'git clone failed. Check your network connection.' }
}

function Get-ComposeEnvArgs {
  $file = Join-Path $Dir '.env'
  if (Test-Path -LiteralPath $file) { return @('--env-file', $file) }
  return @()
}

function Invoke-ComposeRaw([string[]]$ComposeArgs) {
  $envArgs = @(Get-ComposeEnvArgs)
  Push-Location $Dir
  try {
    return (& docker compose @envArgs -f $ComposeRel @ComposeArgs 2>$null)
  } finally {
    Pop-Location
  }
}

function Start-Compose {
  $envArgs = @(Get-ComposeEnvArgs)
  Push-Location $Dir
  try {
    & docker compose @envArgs -f $ComposeRel up -d --build
    $code = $LASTEXITCODE
  } finally {
    Pop-Location
  }
  if ($code -ne 0) { Fail 'docker compose up failed. Read the output above.' }
}

function Get-Config {
  if ($Mode -eq 'lan') {
    try {
      return Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/config" -TimeoutSec 3
    } catch {
      return $null
    }
  }
  $nodeScript = 'fetch("http://127.0.0.1:3000/api/config").then(r=>r.text()).then(t=>process.stdout.write(t)).catch(()=>process.exit(1))'
  $text = Invoke-ComposeRaw @('exec', '-T', 'kidlab', 'node', '-e', $nodeScript)
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace(($text -join ''))) { return $null }
  try { return (($text -join "`n") | ConvertFrom-Json) } catch { return $null }
}

function Wait-Config {
  for ($attempt = 0; $attempt -lt 60; $attempt++) {
    $config = Get-Config
    if ($null -ne $config) { return $config }
    Start-Sleep -Seconds 2
  }
  return $null
}

function Read-SetupToken {
  for ($attempt = 0; $attempt -lt 45; $attempt++) {
    $logs = @(Invoke-ComposeRaw @('logs', '--no-color', 'kidlab'))
    $line = $logs | Where-Object { $_ -like "*$SetupLabel*" } | Select-Object -Last 1
    if ($line) {
      $at = ([string]$line).IndexOf($SetupLabel)
      $token = ([string]$line).Substring($at + $SetupLabel.Length).Trim()
      if ($token) { return $token }
    }
    Start-Sleep -Seconds 2
  }
  return $null
}

function Get-LanIp {
  try {
    $ip = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
      Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
      Sort-Object InterfaceMetric |
      Select-Object -First 1 -ExpandProperty IPAddress
    if ($ip) { return $ip }
  } catch { }
  return '127.0.0.1'
}

function Set-EnvValue([string]$File, [string]$Key, [string]$Value) {
  if (-not (Test-Path -LiteralPath $File)) {
    Set-Content -LiteralPath $File -Value '# KidLab installer configuration (optional; safe to edit).' -Encoding ASCII
  }
  $lines = @(Get-Content -LiteralPath $File)
  $found = $false
  $pattern = '^\s*' + [regex]::Escape($Key) + '='
  $output = foreach ($line in $lines) {
    if ($line -match $pattern) {
      $found = $true
      "$Key=$Value"
    } else {
      $line
    }
  }
  if (-not $found) { $output = @($output) + "$Key=$Value" }
  Set-Content -LiteralPath $File -Value @($output) -Encoding ASCII
}

function Write-TokenOrFallback {
  $token = Read-SetupToken
  Write-Info ''
  if ($token) {
    Write-Info "KidLab first-run setup token: $token"
    Write-Info 'Enter it on the setup screen. It is printed once per boot while setup is'
    Write-Info 'pending, so restarting before setup issues a new token.'
  } else {
    Write-Info 'Could not read the setup token yet. Show it with:'
    Write-Info "  cd `"$Dir`"; docker compose -f $ComposeRel logs kidlab | Select-String 'KIDLAB FIRST-RUN SETUP TOKEN'"
  }
}

Write-Info "Mode: $Mode"
Write-Info "Directory: $Dir"

# --- LAN mode ---------------------------------------------------------------

if ($Mode -eq 'lan') {
  New-Item -ItemType Directory -Force -Path $Data | Out-Null
  $env:KIDLAB_PORT = "$Port"
  $env:KIDLAB_DATA = $Data

  $lanEnv = Join-Path $Dir '.env'
  if ((Test-Path -LiteralPath $lanEnv) -and (Select-String -LiteralPath $lanEnv -Pattern '^\s*TRUST_PROXY=(1|true|yes|on)\s*$' -Quiet)) {
    Write-Warn "$lanEnv sets TRUST_PROXY; do not trust forwarded headers when serving on the LAN directly. Remove that line or use a separate --dir."
  }

  $lanIp = Get-LanIp
  $appUrl = if ($lanIp -eq '127.0.0.1') { "http://localhost:$Port" } else { "http://${lanIp}:$Port" }

  if ($NoStart) {
    Write-Info ''
    Write-Info 'Configured only (--no-start). Start it with:'
    Write-Info "  cd `"$Dir`"; `$env:KIDLAB_PORT='$Port'; `$env:KIDLAB_DATA='$Data'; docker compose -f $ComposeRel up -d --build"
    Write-Info "Then open $appUrl"
    exit 0
  }

  Write-Info 'Building and starting KidLab...'
  Start-Compose

  Write-Info ''
  Write-Info "KidLab is starting at $appUrl"
  Write-Info "Data directory: $Data"

  $config = Wait-Config
  if ($null -ne $config -and -not $config.needsSetup) {
    Write-Info ''
    Write-Info "This install is already set up. Open $appUrl and sign in as the parent."
    exit 0
  }
  if ($null -eq $config) {
    Write-Warn 'the app did not answer /api/config yet; it may still be starting.'
  }
  Write-TokenOrFallback
  exit 0
}

# --- Proxy mode -------------------------------------------------------------

& docker network inspect $ProxyNetwork *> $null
if ($LASTEXITCODE -eq 0) {
  Write-Info "External network '$ProxyNetwork' found."
} elseif ($CreateNetwork) {
  Write-Info "Creating external network '$ProxyNetwork'..."
  & docker network create $ProxyNetwork *> $null
  if ($LASTEXITCODE -ne 0) { Fail "could not create network '$ProxyNetwork'." }
} else {
  Write-Info ''
  Write-Info "KidLab install: external network '$ProxyNetwork' does not exist."
  Write-Info ''
  Write-Info 'Nginx Proxy Manager (and most reverse-proxy stacks) own this network.'
  Write-Info 'Create it once, then re-run:'
  Write-Info ''
  Write-Info "  docker network create $ProxyNetwork"
  Write-Info ''
  Write-Info 'Or pass --create-network. Do not point this at a network you do not control.'
  exit 1
}

$EnvFile = Join-Path $Dir '.env'
Set-EnvValue $EnvFile 'TRUST_PROXY' '1'
Set-EnvValue $EnvFile 'PROXY_NETWORK' $ProxyNetwork
Set-EnvValue $EnvFile 'KIDLAB_VOLUME' $VolumeName
if ($env:KIDLAB_IMAGE) { Set-EnvValue $EnvFile 'KIDLAB_IMAGE' $env:KIDLAB_IMAGE }
Write-Info "Wrote proxy settings to $EnvFile (existing values and other keys are preserved)."

Write-Info "Ensuring external data volume '$VolumeName'..."
& docker volume create $VolumeName *> $null
if ($LASTEXITCODE -ne 0) { Fail "could not create volume '$VolumeName'." }

$env:PROXY_NETWORK = $ProxyNetwork
$env:KIDLAB_VOLUME = $VolumeName

if ($NoStart) {
  Write-Info ''
  Write-Info 'Configured only (--no-start). Start it with:'
  Write-Info "  cd `"$Dir`"; docker compose --env-file .env -f $ComposeRel up -d --build"
  Write-Info 'Then point your reverse proxy at http://kidlab:3000'
  exit 0
}

Write-Info "Building and starting KidLab on '$ProxyNetwork'..."
Start-Compose

Write-Info ''
Write-Info 'KidLab is starting with no host port.'
Write-Info 'Nginx Proxy Manager target: http://kidlab:3000'
Write-Info 'Set APP_URL and COOKIE_SECURE in Grown-ups -> Settings after setup.'
Write-Info 'IMPORTANT: complete setup before exposing the app publicly.'

$config = Wait-Config
if ($null -ne $config -and -not $config.needsSetup) {
  Write-Info ''
  Write-Info 'This install is already set up. Open it through your proxy host.'
  exit 0
}
if ($null -eq $config) {
  Write-Warn 'the app did not answer /api/config yet; it may still be starting.'
}
Write-TokenOrFallback
