# Universal Calendar — start Expo Go for the iPhone on the same Wi-Fi.
# Does not require Supabase secrets: the public publishable key is bundled in src/lib/supabase.ts.
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js is missing. Install Node.js LTS from https://nodejs.org/"
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw "npm is missing. Install Node.js LTS from https://nodejs.org/"
}
Write-Host "Installing project dependencies..." -ForegroundColor Cyan
npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw "npm install failed." }

Write-Host "Checking Expo dependencies..." -ForegroundColor Cyan
npx expo install --check
if ($LASTEXITCODE -ne 0) { throw "Expo dependency check failed." }

Write-Host "Checking your Expo account..." -ForegroundColor Cyan
npx expo whoami
if ($LASTEXITCODE -ne 0) {
  Write-Host "Sign in with the SAME Expo account used in Expo Go on the iPhone." -ForegroundColor Yellow
  npx expo login
  if ($LASTEXITCODE -ne 0) { throw "Expo login failed." }
}

Write-Host "Make sure the Windows PC and iPhone are connected to the same Wi-Fi." -ForegroundColor Yellow
Write-Host "Keep this PowerShell window running and scan the QR code using the iPhone Camera." -ForegroundColor Green
npx expo start --lan -c
