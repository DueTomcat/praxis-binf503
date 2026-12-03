param([switch]$InstallChecks)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 22.12+ or 24 LTS, then run this again.' }
node -e "const [a,b]=process.versions.node.split('.').map(Number);if(a<22||(a===22&&b<12))process.exit(1)"
if ($LASTEXITCODE -ne 0) { throw 'Node.js 22.12+ or 24 LTS is required.' }
$runtime = Join-Path $projectRoot '.local-demo'
New-Item -ItemType Directory -Path $runtime -Force | Out-Null
if (-not (Test-Path -LiteralPath "$runtime/.gitignore")) { Set-Content -LiteralPath "$runtime/.gitignore" -Value "*`n!.gitignore" }
$folders = @('backend', 'frontend')
if ($InstallChecks) { $folders += 'qa' }
foreach ($folder in $folders) {
    Write-Host "Installing $folder dependencies from the lockfile..."
    npm.cmd ci --prefix $folder --cache "$runtime/npm-cache" --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed for $folder." }
}
$mongod = Get-ChildItem -LiteralPath "$runtime/mongodb" -Filter mongod.exe -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $mongod) {
    $archive = Join-Path $runtime 'mongodb-8.0.38.zip'
    $expected = '85147ae32f9bb9a2e5a0a3875b0ffcc4423ab7a49bc4f75cb4bbc9811883d3de'
    if (-not (Test-Path -LiteralPath $archive)) {
        Write-Host 'Downloading portable MongoDB 8.0.38 from MongoDB (first setup only)...'
        Invoke-WebRequest 'https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-8.0.38.zip' -OutFile $archive
    }
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $expected) { throw 'MongoDB archive checksum mismatch. Rename the incomplete archive and retry.' }
    Expand-Archive -LiteralPath $archive -DestinationPath "$runtime/mongodb"
}
Write-Host 'Setup finished. Run START-DEMO.cmd. No existing application files or .env files were changed.'
