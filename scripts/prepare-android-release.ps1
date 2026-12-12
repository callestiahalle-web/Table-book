# Run in PowerShell 7 with Android build-tools on PATH. Input must already be signed.
param([Parameter(Mandatory)][string]$Apk, [string]$Output = 'dist/android')
$ErrorActionPreference = 'Stop'
$signer = 'e42703129a4cf159f5c7c87820d10106c357c4538acf01f4e189ae0636cf26df'
$certs = & apksigner.bat verify --print-certs $Apk
if ($LASTEXITCODE -ne 0 -or $certs -notcontains "Signer #1 certificate SHA-256 digest: $signer") {
    throw 'Unexpected Table book signing certificate'
}
$info = & aapt.exe dump badging $Apk
if ($LASTEXITCODE -ne 0 -or $info -contains 'application-debuggable' -or
    $info[0] -notmatch "^package: name='ru\.tablebook\.app' versionCode='([0-9]+)' versionName='([0-9]+\.[0-9]+\.[0-9]+)'") {
    throw 'Expected a non-debuggable Table book release APK'
}
$code = [int]$Matches[1]
$name = $Matches[2]
if ($name -ne (Get-Content "$PSScriptRoot/../package.json" -Raw | ConvertFrom-Json).version) {
    throw 'package.json and APK versions differ'
}
New-Item $Output -ItemType Directory -Force | Out-Null
$target = Join-Path $Output "Table-book-$name.apk"
Copy-Item -LiteralPath $Apk -Destination $target -Force
$manifest = [ordered]@{
    versionCode = $code
    versionName = $name
    size = (Get-Item $target).Length
    sha256 = (Get-FileHash $target -Algorithm SHA256).Hash.ToLowerInvariant()
}
$manifest | ConvertTo-Json | Set-Content -Encoding utf8NoBOM (Join-Path $Output 'update.json')
Write-Output "Ready for GitHub release android-v$name (upload both update.json and Table-book-$name.apk)"
