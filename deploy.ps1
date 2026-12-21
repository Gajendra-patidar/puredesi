param(
    [switch]$ZipOnly,
    [switch]$SkipNpmCi
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host "=== Pure Desi Manual Hostinger Deploy ===" -ForegroundColor Cyan

# 1. Build React Frontend inside Laravel (server/public/build/)
$serverDir = Join-Path $root 'server'
Push-Location $serverDir
try {
    if (-not $SkipNpmCi) {
        Write-Host "[1/5] Installing Node dependencies in server/ (npm ci)..." -ForegroundColor Yellow
        npm ci
    } else {
        Write-Host "[1/5] Skipping npm ci (-SkipNpmCi)..." -ForegroundColor DarkGray
    }

    Write-Host "[2/5] Building React frontend in server/ (npm run build)..." -ForegroundColor Yellow
    npm run build
} finally {
    Pop-Location
}

# 2. Prepare clean staging directory
$stage = Join-Path $env:TEMP 'puredesi-deploy'
if (Test-Path $stage) {
    Remove-Item $stage -Recurse -Force
}
New-Item -ItemType Directory -Path $stage | Out-Null

Write-Host "[3/5] Copying production files to $stage ..." -ForegroundColor Yellow
$null = robocopy $root $stage /E `
    /XD .git node_modules server\node_modules server\vendor server\storage\logs server\public\uploads `
    /XF .env server\.env *.sqlite puredesi-deploy.zip deploy.ps1

# robocopy exit codes 0-7 indicate success
if ($LASTEXITCODE -gt 7) {
    throw "robocopy failed with exit code $LASTEXITCODE"
}
$global:LASTEXITCODE = 0

# 3. Install Laravel production dependencies (--no-dev)
Write-Host "[4/5] Installing Laravel production dependencies (--no-dev)..." -ForegroundColor Yellow
$phpExe = 'php'
$localPhp = 'C:\Users\GOLU\AppData\Local\Programs\php\php.exe'
if (Test-Path $localPhp) {
    $phpExe = $localPhp
}

$composerPhar = 'C:\Users\GOLU\AppData\Local\Programs\php\composer.phar'
Push-Location (Join-Path $stage 'server')
try {
    if (Test-Path $composerPhar) {
        & $phpExe $composerPhar install --no-dev --optimize-autoloader --no-interaction --prefer-dist
    } else {
        composer install --no-dev --optimize-autoloader --no-interaction --prefer-dist
    }
    if ($LASTEXITCODE -ne 0) {
        throw "Composer install failed with exit code $LASTEXITCODE"
    }
} finally {
    Pop-Location
}

# Prepare uploads directory and deploy .gitignore
New-Item -ItemType Directory -Path (Join-Path $stage 'server\public\uploads\products') -Force | Out-Null
New-Item -ItemType File -Path (Join-Path $stage 'server\public\uploads\products\.gitkeep') -Force | Out-Null
Remove-Item (Join-Path $stage 'server\.gitignore') -ErrorAction SilentlyContinue

@"
/node_modules
/server/node_modules
/server/.env
/server/database/*.sqlite
/server/storage/logs/*.log
/server/public/uploads/products/*
!/server/public/uploads/products/.gitkeep
"@ | Set-Content -Path (Join-Path $stage '.gitignore') -Encoding UTF8

if ($ZipOnly) {
    $zipPath = Join-Path $env:TEMP 'puredesi-hostinger-deploy.zip'
    if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
    Write-Host "[5/5] Creating Hostinger upload ZIP at $zipPath ..." -ForegroundColor Yellow
    Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zipPath -Force
    Write-Host "DONE! Upload and extract $zipPath inside Hostinger public_html/." -ForegroundColor Green
    exit 0
}

# 4. Commit and force-push orphan deploy branch
Write-Host "[5/5] Pushing clean build to origin/deploy ..." -ForegroundColor Yellow
$sha = (git rev-parse --short HEAD).Trim()
Push-Location $stage
try {
    git init
    git checkout -b deploy
    git add -A
    git commit -m "Deploy build for pure-desi.com ($sha)"
    git remote add origin https://github.com/Gajendra-patidar/puredesi.git
    git push --force origin deploy
} finally {
    Pop-Location
}

Write-Host "DONE! origin/deploy updated. Click Deploy (or wait for auto-pull) in Hostinger hPanel -> Git." -ForegroundColor Green
