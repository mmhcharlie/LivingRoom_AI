# -----------------------------------------------------------------------------
#  LivingRoom AI - one-command runner for Windows (PowerShell)
#
#    run.cmd                 set everything up (first time) and start the app
#    run.cmd start           production build + server (faster pages)
#    run.cmd share           start + a temporary public link others can open
#    run.cmd test            run the test suite
#    run.cmd e2e             run the iteration-4 acceptance tests in a real browser (run.cmd e2e 1 for iteration 1)
#    run.cmd record-demo     record the iteration-4 demo video with the AI from .env.local (output in demo-output)
#    run.cmd record-demo step   same, but the browser is shown and each step waits for Enter
#    run.cmd setup           only prepare the environment, don't start
#    run.cmd reset-data      delete local data and accounts (start completely fresh)
#    run.cmd clean           remove the environment (.venv + node_modules)
#
#  (In PowerShell you can also call:  .\run.ps1 <command>)
#
#  Everything lives inside this folder:
#    .venv\node        a private copy of Node.js (nothing installed system-wide)
#    .venv\npm-cache   npm's download cache
#    node_modules\     project dependencies
#    .data\            your accounts and worlds (local mode)
#
#  Options (set before running, e.g. in PowerShell:  $env:PORT=3001; .\run.cmd):
#    PORT=3001             use another port
#    NO_BROWSER=1          don't open the browser automatically
#    NODE_MIRROR=https://...  custom Node.js download mirror
#    NPM_REGISTRY=https://... custom npm registry
#    SHARE_OPEN=1          share without an invite code
#    ITERATION=2           show the features of a given course iteration (1-4)
# -----------------------------------------------------------------------------
param([string]$Command = "dev", [string]$Arg = "")

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"   # the progress bar makes downloads very slow in Windows PowerShell
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}

$NodeVersion = "22.22.2"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root
$Venv = Join-Path $Root ".venv"
$NodeHome = Join-Path $Venv "node"
$NextBin = Join-Path $Root "node_modules/next/dist/bin/next"
$OnWindows = ($PSVersionTable.PSEdition -eq "Desktop") -or $IsWindows
$Port = 3000
if ($env:PORT) { $Port = [int]$env:PORT }

function Say($m)  { Write-Host ""; Write-Host "  $m" -ForegroundColor White }
function Info($m) { Write-Host "    $m" -ForegroundColor DarkGray }
function Ok($m)   { Write-Host "    [ok] $m" -ForegroundColor Green }
function Warn($m) { Write-Host "    [!] $m" -ForegroundColor Yellow }
function Die($m)  { Write-Host "    [x] $m" -ForegroundColor Red; exit 1 }

# -- platform -----------------------------------------------------------------
function Get-Platform {
  if ($OnWindows) {
    $a = $env:PROCESSOR_ARCHITECTURE
    if ($env:PROCESSOR_ARCHITEW6432) { $a = $env:PROCESSOR_ARCHITEW6432 }
    switch ($a) { "AMD64" { $arch = "x64" } "ARM64" { $arch = "arm64" } default { Die "Unsupported CPU: $a" } }
    $script:Pkg = "node-v$NodeVersion-win-$arch"
    $script:Ext = "zip"
    $script:NodeBin = $NodeHome
    $script:NodeExe = Join-Path $NodeHome "node.exe"
    $script:CfName = "cloudflared-windows-$(if ($arch -eq 'arm64') { 'arm64' } else { 'amd64' }).exe"
  } else {
    $m = (uname -m)
    if ($m -eq "x86_64") { $arch = "x64" } elseif ($m -eq "aarch64" -or $m -eq "arm64") { $arch = "arm64" } else { Die "Unsupported CPU: $m" }
    $os = "linux"; if ((uname -s) -eq "Darwin") { $os = "darwin" }
    $script:Pkg = "node-v$NodeVersion-$os-$arch"
    $script:Ext = "tar.gz"
    $script:NodeBin = Join-Path $NodeHome "bin"
    $script:NodeExe = Join-Path $script:NodeBin "node"
    $script:CfName = "cloudflared-$os-$(if ($arch -eq 'arm64') { 'arm64' } else { 'amd64' })"
  }
}

function Get-Url($url, $dest) {
  Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing -TimeoutSec 600
}

# -- 1. private Node.js -------------------------------------------------------
function Ensure-Node {
  if (Test-Path $NodeExe) {
    $v = ""; try { $v = (& $NodeExe -v) } catch {}
    if ($v -eq "v$NodeVersion") { Ok "Node.js $v (private, in .venv)"; return }
    Warn "Found Node.js $v in .venv, expected v$NodeVersion - reinstalling"
    Remove-Item -Recurse -Force $NodeHome
  }
  Say "Setting up a private Node.js v$NodeVersion for this project..."
  New-Item -ItemType Directory -Force -Path $Venv | Out-Null
  $tmp = Join-Path $Venv ("tmp-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null
  $mirrors = @()
  if ($env:NODE_MIRROR) { $mirrors += $env:NODE_MIRROR.TrimEnd("/") }
  $mirrors += "https://nodejs.org/dist", "https://npmmirror.com/mirrors/node"
  $file = Join-Path $tmp "$Pkg.$Ext"
  $got = $false
  foreach ($mirror in $mirrors) {
    Info "Downloading from $mirror ..."
    try { Get-Url "$mirror/v$NodeVersion/$Pkg.$Ext" $file } catch { Warn "Couldn't download from $mirror"; continue }
    try {
      $sums = Join-Path $tmp "SHASUMS256.txt"
      Get-Url "$mirror/v$NodeVersion/SHASUMS256.txt" $sums
      $line = Get-Content $sums | Where-Object { $_ -match "\s$([regex]::Escape("$Pkg.$Ext"))$" } | Select-Object -First 1
      if ($line) {
        $want = ($line -split "\s+")[0]
        $have = (Get-FileHash -Algorithm SHA256 $file).Hash
        if ($want -ne $have) { Warn "Checksum mismatch from $mirror - trying the next source"; continue }
        Ok "Checksum verified"
      }
    } catch {}
    $got = $true
    break
  }
  if (-not $got) { Remove-Item -Recurse -Force $tmp; Die "Could not download Node.js. Check your internet connection, or set NODE_MIRROR to a reachable mirror." }

  Info "Unpacking (this can take a minute)..."
  if ($Ext -eq "zip") {
    $tarExe = Join-Path $env:SystemRoot "System32\tar.exe"
    $unpacked = $false
    if ($env:SystemRoot -and (Test-Path $tarExe)) {
      & $tarExe -xf $file -C $tmp
      if ($LASTEXITCODE -eq 0) { $unpacked = $true }
    }
    if (-not $unpacked) { Expand-Archive -Path $file -DestinationPath $tmp -Force }
  } else {
    & tar -xzf $file -C $tmp
    if ($LASTEXITCODE -ne 0) { Die "Couldn't unpack Node.js" }
  }
  if (Test-Path $NodeHome) { Remove-Item -Recurse -Force $NodeHome }
  Move-Item (Join-Path $tmp $Pkg) $NodeHome
  Remove-Item -Recurse -Force $tmp
  Ok "Node.js $(& $NodeExe -v) installed in .venv\node"
}

function Activate {
  $sep = [IO.Path]::PathSeparator
  $env:PATH = "$NodeBin$sep$(Join-Path $Root 'node_modules/.bin')$sep$env:PATH"
  $env:npm_config_cache = Join-Path $Venv "npm-cache"
  $env:npm_config_update_notifier = "false"
  $env:npm_config_fund = "false"
  $env:npm_config_audit = "false"
  $env:NEXT_TELEMETRY_DISABLED = "1"
}

function Npm {
  # npm ships as npm.cmd on Windows and as a script elsewhere; call its JS entry directly so both work.
  $cli = Join-Path $NodeBin "node_modules/npm/bin/npm-cli.js"
  if (-not (Test-Path $cli)) { $cli = Join-Path $NodeHome "lib/node_modules/npm/bin/npm-cli.js" }
  & $NodeExe $cli @args | Out-Host
  return $LASTEXITCODE
}

# -- 2. dependencies (only reinstalled when package-lock.json changes) --------
function Ensure-Deps {
  $stamp = Join-Path $Venv ".deps-hash"
  $hash = (Get-FileHash -Algorithm SHA256 (Join-Path $Root "package-lock.json")).Hash + (& $NodeExe -v) + $(if ($OnWindows) { "win" } else { "unix" })
  if ((Test-Path (Join-Path $Root "node_modules")) -and (Test-Path $stamp) -and ((Get-Content $stamp -Raw).Trim() -eq $hash)) {
    Ok "Dependencies up to date"; return
  }
  Say "Installing dependencies (first time takes a few minutes)..."
  $reg = @()
  if ($env:NPM_REGISTRY) { $reg = @("--registry", $env:NPM_REGISTRY) }
  $code = Npm ci --loglevel=error @reg
  if ($code -ne 0) {
    Warn "Install failed - retrying with a mirror registry (registry.npmmirror.com)"
    $code = Npm ci --loglevel=error --registry https://registry.npmmirror.com
    if ($code -ne 0) { Die "Couldn't install dependencies. Check your internet connection and try again." }
  }
  Set-Content -Path $stamp -Value $hash
  Ok "Dependencies installed"
}

# -- 3. config ----------------------------------------------------------------
function Get-EnvValue($key) {
  $f = Join-Path $Root ".env.local"
  if (-not (Test-Path $f)) { return "" }
  $line = Get-Content $f | Where-Object { $_ -match "^$key=" } | Select-Object -Last 1
  if ($line) { return ($line -replace "^$key=", "").Trim() }
  return ""
}

function Ensure-Env {
  $f = Join-Path $Root ".env.local"
  if (-not (Test-Path $f)) {
    Copy-Item (Join-Path $Root ".env.example") $f
    Ok "Created .env.local (edit it to add an OpenAI key or Supabase - optional)"
  }
  if (-not (Select-String -Path $f -Pattern "^NEXT_PUBLIC_LIVINGROOM_ITERATION=" -Quiet)) {
    Add-Content -Path $f -Value "`n# Course iteration (1-4), see lib/features.ts`nNEXT_PUBLIC_LIVINGROOM_ITERATION=4"
  }
  if ($env:ITERATION) { $env:NEXT_PUBLIC_LIVINGROOM_ITERATION = $env:ITERATION }
  $it = $env:NEXT_PUBLIC_LIVINGROOM_ITERATION; if (-not $it) { $it = Get-EnvValue "NEXT_PUBLIC_LIVINGROOM_ITERATION" }
  Info "Iteration: $it (change NEXT_PUBLIC_LIVINGROOM_ITERATION in .env.local)"
  if ((Get-EnvValue "OPENAI_API_KEY") -or ((Get-EnvValue "AI_PROVIDER") -eq "ollama")) {
    Info "AI: using the provider configured in .env.local"
  } else {
    Info "AI: offline demo replies (add OPENAI_API_KEY to .env.local for real characters)"
  }
  if (Get-EnvValue "NEXT_PUBLIC_SUPABASE_URL") { Info "Data: Supabase (accounts + Postgres)" }
  else { Info "Data: stored on this computer in .data\ - sign up on the first visit (built-in accounts)" }
}

function Setup-All {
  Get-Platform
  Ensure-Node
  Activate
  Ensure-Deps
  Ensure-Env
}

# -- helpers ------------------------------------------------------------------
function Test-Port($p) {
  $c = New-Object Net.Sockets.TcpClient
  try { $c.Connect("127.0.0.1", $p); return $true } catch { return $false } finally { $c.Close() }
}

function Pick-Port {
  $p = $script:Port
  while (Test-Port $p) { $p++ }
  if ($p -ne $script:Port) { Warn "Port $($script:Port) is busy - using $p" }
  $script:Port = $p
}

function Wait-Port($p, $seconds) {
  for ($i = 0; $i -lt $seconds; $i++) { if (Test-Port $p) { return $true }; Start-Sleep -Seconds 1 }
  return $false
}

function Open-BrowserWhenReady {
  if ($env:NO_BROWSER -eq "1") { return }
  $null = Start-Job -ArgumentList $Port -ScriptBlock {
    param($p)
    for ($i = 0; $i -lt 180; $i++) {
      $c = New-Object Net.Sockets.TcpClient
      try { $c.Connect("127.0.0.1", $p); $c.Close(); Start-Sleep -Seconds 2; Start-Process "http://localhost:$p"; return } catch { $c.Close(); Start-Sleep -Seconds 1 }
    }
  }
}

function Banner {
  Write-Host ""
  Write-Host "  LivingRoom AI is starting -> http://localhost:$Port" -ForegroundColor Green
  Info "Press Ctrl+C to stop."
  Write-Host ""
}

function Stop-Tree($proc) {
  if (-not $proc -or $proc.HasExited) { return }
  $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  try {
    if ($OnWindows) { & taskkill /PID $proc.Id /T /F 2>&1 | Out-Null } else { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
  } catch {} finally { $ErrorActionPreference = $old }
}

function Build-App {
  Say "Building for production..."
  & $NodeExe $NextBin build
  if ($LASTEXITCODE -ne 0) { Die "Build failed" }
}

function Start-Next($port, $log) {
  # Start-Process needs two different files for stdout and stderr
  return Start-Process -FilePath $NodeExe -ArgumentList @("`"$NextBin`"", "start", "-p", "$port") -WorkingDirectory $Root `
    -RedirectStandardOutput $log -RedirectStandardError "$log.err" -PassThru -NoNewWindow
}

# -- share --------------------------------------------------------------------
function Ensure-Cloudflared {
  $bin = Join-Path $Venv "bin/$CfName"
  if (Test-Path $bin) { $script:Cloudflared = $bin; Ok "Sharing tool ready"; return }
  Say "Downloading the sharing tool (cloudflared)..."
  New-Item -ItemType Directory -Force -Path (Join-Path $Venv "bin") | Out-Null
  $base = "https://github.com/cloudflare/cloudflared/releases/latest/download"
  try {
    if ($CfName -like "cloudflared-darwin*") {
      $tgz = Join-Path $Venv "cloudflared.tgz"; Get-Url "$base/$CfName.tgz" $tgz
      & tar -xzf $tgz -C (Join-Path $Venv "bin"); Move-Item (Join-Path $Venv "bin/cloudflared") $bin; Remove-Item $tgz
    } else { Get-Url "$base/$CfName" $bin }
    if (-not $OnWindows) { & chmod +x $bin }
  } catch { Die "Couldn't set up cloudflared. You can install it yourself: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/" }
  $script:Cloudflared = $bin
  Ok "Sharing tool installed in .venv\bin"
}

function Share {
  Setup-All
  Ensure-Cloudflared
  if (-not $env:LIVINGROOM_INVITE_CODE -and -not (Get-EnvValue "LIVINGROOM_INVITE_CODE") -and $env:SHARE_OPEN -ne "1") {
    $env:LIVINGROOM_INVITE_CODE = "cozy-" + (Get-Random -Minimum 1000 -Maximum 9999)
  }
  if (-not $env:AI_DAILY_REPLY_LIMIT -and -not (Get-EnvValue "AI_DAILY_REPLY_LIMIT")) { $env:AI_DAILY_REPLY_LIMIT = "150" }
  Build-App
  Pick-Port
  $logs = Join-Path $Venv "logs"; New-Item -ItemType Directory -Force -Path $logs | Out-Null
  $tunnelLog = Join-Path $logs "tunnel.log"
  Set-Content -Path $tunnelLog -Value ""
  $server = Start-Next $Port (Join-Path $logs "server.log")
  $tunnel = Start-Process -FilePath $Cloudflared -ArgumentList @("tunnel", "--no-autoupdate", "--url", "http://localhost:$Port") `
    -RedirectStandardOutput "$tunnelLog.out" -RedirectStandardError $tunnelLog -PassThru -NoNewWindow
  try {
    Info "Opening a public link (takes a few seconds)..."
    $url = ""
    for ($i = 0; $i -lt 60 -and -not $url; $i++) {
      Start-Sleep -Seconds 1
      $m = Select-String -Path $tunnelLog -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($m) { $url = $m.Matches[0].Value }
      if ($tunnel.HasExited) { break }
    }
    if (-not $url) {
      Warn "Couldn't create the public link. Details: .venv\logs\tunnel.log"
      Warn "The app still works on this computer at http://localhost:$Port"
    } else {
      Write-Host ""
      Write-Host "  LivingRoom AI is shared!" -ForegroundColor Green
      Write-Host ""
      Write-Host "    Link:         $url" -ForegroundColor Green
      if ($env:LIVINGROOM_INVITE_CODE) { Write-Host "    Invite code:  $($env:LIVINGROOM_INVITE_CODE)   (needed to create an account)" -ForegroundColor Green }
      else { Write-Host "    No invite code - anyone with the link can sign up." -ForegroundColor Yellow }
      if ($env:AI_DAILY_REPLY_LIMIT) { Info "Each person can get up to $($env:AI_DAILY_REPLY_LIMIT) AI replies per day." }
      Write-Host ""
      Info "Send the link (and code) to your friends. It works while this window stays open."
      Info "The link changes every time you run share. Press Ctrl+C to stop sharing."
      Write-Host ""
    }
    Wait-Process -Id $server.Id
  } finally {
    Stop-Tree $server; Stop-Tree $tunnel
  }
}

# -- e2e ----------------------------------------------------------------------
function E2E {
  Setup-All
  $pwdir = Join-Path $Venv "e2e"
  if (-not $env:PLAYWRIGHT_BROWSERS_PATH) { $env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $Venv "browsers" }
  if (-not (Test-Path (Join-Path $pwdir "node_modules/playwright"))) {
    Say "Installing Playwright for the browser tests (one time)..."
    New-Item -ItemType Directory -Force -Path $pwdir | Out-Null
    $code = Npm install --prefix $pwdir --no-save --no-audit --no-fund --loglevel=error "playwright@1.56.0"
    if ($code -ne 0) { Die "Couldn't install Playwright" }
  }
  if (-not $env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD) {
    & $NodeExe (Join-Path $pwdir "node_modules/playwright/cli.js") install chromium
    if ($LASTEXITCODE -ne 0) { Die "Couldn't download Chromium for the tests" }
  }
  Ok "Playwright ready"

  $tmp = Join-Path $Venv ("e2e-run-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null
  $saved = @{}
  foreach ($k in "NEXT_PUBLIC_LIVINGROOM_ITERATION", "AI_PROVIDER", "LIVINGROOM_DATA_FILE", "LIVINGROOM_INVITE_CODE", "AI_DAILY_REPLY_LIMIT") { $saved[$k] = [Environment]::GetEnvironmentVariable($k) }
  $it = if ($Arg) { $Arg } else { "4" }
  if (-not (Test-Path (Join-Path $Root "e2e/iteration$it.acceptance.cjs"))) { Die "No acceptance tests for iteration $it" }
  $env:NEXT_PUBLIC_LIVINGROOM_ITERATION = $it
  $env:AI_PROVIDER = "demo"
  $env:LIVINGROOM_DATA_FILE = Join-Path $tmp "livingroom.json"
  $env:LIVINGROOM_INVITE_CODE = " "   # blank = no invite code (an empty value would unset the variable)
  $env:AI_DAILY_REPLY_LIMIT = "0"
  $server = $null
  $code = 1
  try {
    Say "Building iteration $it..."
    $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    & $NodeExe $NextBin build *> (Join-Path $tmp "build.log")
    $buildCode = $LASTEXITCODE; $ErrorActionPreference = $old
    if ($buildCode -ne 0) { Get-Content (Join-Path $tmp "build.log") -Tail 30; Die "Build failed" }
    $script:Port = 3999; Pick-Port
    Say "Starting a test server on port $Port (throwaway data, demo AI)..."
    $server = Start-Next $Port (Join-Path $tmp "server.log")
    if (-not (Wait-Port $Port 90)) { Get-Content (Join-Path $tmp "server.log.err") -Tail 20; Die "Test server didn't start" }
    $env:PW = Join-Path $pwdir "node_modules/playwright"
    $env:BASE_URL = "http://localhost:$Port"
    & $NodeExe (Join-Path $Root "e2e/iteration$it.acceptance.cjs")
    $code = $LASTEXITCODE
  } finally {
    Stop-Tree $server
    foreach ($k in $saved.Keys) { [Environment]::SetEnvironmentVariable($k, $saved[$k]) }
    Start-Sleep -Milliseconds 500
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  }
  exit $code
}

# -- record-demo --------------------------------------------------------------
function Record-Demo {
  Setup-All
  $pwdir = Join-Path $Venv "e2e"
  if (-not $env:PLAYWRIGHT_BROWSERS_PATH) { $env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $Venv "browsers" }
  $need = @("playwright", "ffmpeg-static", "docx") | Where-Object { -not (Test-Path (Join-Path $pwdir "node_modules/$_")) }
  if ($need) {
    Say "Installing the recording tools (one time)..."
    New-Item -ItemType Directory -Force -Path $pwdir | Out-Null
    $code = Npm install --prefix $pwdir --no-save --no-audit --no-fund --loglevel=error "playwright@1.56.0" "ffmpeg-static@5" "docx@9"
    if ($code -ne 0) { Die "Couldn't install the recording tools" }
  }
  & $NodeExe (Join-Path $pwdir "node_modules/playwright/cli.js") install chromium
  if ($LASTEXITCODE -ne 0) { Die "Couldn't download Chromium for the recording" }
  $ffmpeg = (& $NodeExe -e "console.log(require(process.argv[1]))" (Join-Path $pwdir "node_modules/ffmpeg-static")).Trim()
  if (-not (Test-Path $ffmpeg)) { Die "ffmpeg wasn't downloaded. Delete .venv\e2e and try again." }
  Ok "Recording tools ready"

  $tmp = Join-Path $Venv ("rec-run-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null
  $saved = @{}
  foreach ($k in "NEXT_PUBLIC_LIVINGROOM_ITERATION", "AI_PROVIDER", "LIVINGROOM_DATA_FILE", "LIVINGROOM_INVITE_CODE", "AI_DAILY_REPLY_LIMIT", "STEP") { $saved[$k] = [Environment]::GetEnvironmentVariable($k) }
  $env:NEXT_PUBLIC_LIVINGROOM_ITERATION = "4"
  [Environment]::SetEnvironmentVariable("AI_PROVIDER", $null)   # use the provider from .env.local
  $env:LIVINGROOM_DATA_FILE = Join-Path $tmp "livingroom.json"
  $env:LIVINGROOM_INVITE_CODE = " "
  $env:AI_DAILY_REPLY_LIMIT = "0"
  $server = $null
  $code = 1
  try {
    Say "Building iteration 4..."
    $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    & $NodeExe $NextBin build *> (Join-Path $tmp "build.log")
    $buildCode = $LASTEXITCODE; $ErrorActionPreference = $old
    if ($buildCode -ne 0) { Get-Content (Join-Path $tmp "build.log") -Tail 30; Die "Build failed" }
    $script:Port = 3998; Pick-Port
    Say "Starting a recording server on port $Port (throwaway data, AI from .env.local)..."
    $server = Start-Next $Port (Join-Path $tmp "server.log")
    if (-not (Wait-Port $Port 90)) { Get-Content (Join-Path $tmp "server.log.err") -Tail 20; Die "Recording server didn't start" }
    if ($Arg -eq "step") { Say "Step mode: a browser window opens; press Enter in this window for each step." } else { Say "Recording (about 4-5 minutes; leave it running)..." }
    $env:STEP = $Arg
    $env:PW = Join-Path $pwdir "node_modules/playwright"
    $env:DOCX = Join-Path $pwdir "node_modules/docx"
    $env:FFMPEG = $ffmpeg
    $env:BASE_URL = "http://localhost:$Port"
    $env:OUT = Join-Path $Root "demo-output"
    & $NodeExe (Join-Path $Root "scripts/record-demo.cjs")
    $code = $LASTEXITCODE
  } finally {
    Stop-Tree $server
    foreach ($k in $saved.Keys) { [Environment]::SetEnvironmentVariable($k, $saved[$k]) }
    Start-Sleep -Milliseconds 500
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  }
  exit $code
}

# -- commands -----------------------------------------------------------------
switch ($Command.ToLower()) {
  { $_ -in "dev", "" } {
    Setup-All; Pick-Port; Banner; Open-BrowserWhenReady
    & $NodeExe $NextBin dev -p $Port
    exit $LASTEXITCODE
  }
  { $_ -in "start", "prod" } {
    Setup-All; Build-App; Pick-Port; Banner; Open-BrowserWhenReady
    & $NodeExe $NextBin start -p $Port
    exit $LASTEXITCODE
  }
  "share" { Share }
  "test" {
    Setup-All
    & $NodeExe (Join-Path $Root "node_modules/vitest/vitest.mjs") run
    exit $LASTEXITCODE
  }
  "e2e" { E2E }
  "record-demo" { Record-Demo }
  "setup" { Setup-All; Write-Host ""; Ok "Ready. Start with:  run.cmd" }
  "reset-data" {
    if (Test-Path (Join-Path $Root ".data")) { Remove-Item -Recurse -Force (Join-Path $Root ".data") }
    Ok "Local data and accounts removed - sign up again to start fresh."
  }
  "clean" {
    foreach ($d in ".venv", "node_modules", ".next") { if (Test-Path (Join-Path $Root $d)) { Remove-Item -Recurse -Force (Join-Path $Root $d) } }
    Ok "Removed .venv, node_modules and .next (your .data and .env.local are kept)."
  }
  { $_ -in "help", "-h", "--help" } {
    Get-Content $PSCommandPath -TotalCount 28 | Select-Object -Skip 1 | ForEach-Object { $_ -replace "^# ?", "" }
  }
  default { Die "Unknown command: $Command   (try: run.cmd help)" }
}
