# Saves the iPhone signing files as GitHub secrets for .github/workflows/ios.yml. Run it in PowerShell.
# The folder holds: the private key (.key), the certificate (.cer) and the two profiles (.mobileprovision).
# gh asks for the Apple ID and the app-specific password itself, so neither ends up in the history.
param([Parameter(Mandatory)][string]$Folder)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
function Get-One([string]$Filter) {
    # -like as well: on Windows, -Filter '*.cer' also finds .certSigningRequest (short file names)
    $f = @(Get-ChildItem -LiteralPath $Folder -Filter $Filter -File | Where-Object { $_.Name -like $Filter })
    if ($f.Count -ne 1) { throw "Expected exactly one $Filter in $Folder, found $($f.Count)." }
    $f[0].FullName
}
$files = [ordered]@{ IOS_SIGNING_KEY = Get-One '*.key'; IOS_CERTIFICATE = Get-One '*.cer' }
foreach ($p in @(Get-ChildItem -LiteralPath $Folder -Filter '*.mobileprovision' -File)) {
    $text = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($p.FullName))
    if ($text -match '<string>[A-Z0-9]{10}\.dandev\.Wiss-Stundenplan\.Widget</string>') { $files['IOS_PROFILE_WIDGET'] = $p.FullName }
    elseif ($text -match '<string>[A-Z0-9]{10}\.dandev\.Wiss-Stundenplan</string>') { $files['IOS_PROFILE_APP'] = $p.FullName }
}
foreach ($n in 'IOS_PROFILE_APP', 'IOS_PROFILE_WIDGET') { if (-not $files.Contains($n)) { throw "$n is missing: no fitting .mobileprovision in $Folder." } }
foreach ($n in $files.Keys) {
    [Convert]::ToBase64String([IO.File]::ReadAllBytes($files[$n])) | gh secret set $n
    if ($LASTEXITCODE -ne 0) { throw "Could not save $n." }
}
foreach ($n in 'IOS_APPLE_ID', 'IOS_APP_PASSWORD') {
    Write-Host "Now $n" -ForegroundColor Cyan
    gh secret set $n
    if ($LASTEXITCODE -ne 0) { throw "Could not save $n." }
}
Write-Host 'Done. Next: GitHub > Actions > iPhone app > Run workflow, tick "upload".' -ForegroundColor Green
