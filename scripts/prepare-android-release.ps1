# Local verification and packaging only. Does not sign or publish an APK.
# PowerShell 7 + Android build-tools 35.0.0. Check the original and rotated
# certificates against the exact same pins that the Android client uses.
param(
    [Parameter(Mandatory)][string]$Apk,
    [string]$BridgeApk,
    [string]$PublishedBridgeSha256,
    [string]$Output = 'dist/android/staged'
)
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '..'
$policy = Get-Content -Raw -LiteralPath (Join-Path $root 'android/app/src/main/java/ru/tablebook/app/SigningPolicy.java')
function Get-TableBookPin([string]$Name) {
    if ($policy -cnotmatch ('\b' + $Name + ' = "([a-f0-9]{64})";')) { throw "Missing $Name pin" }
    return $Matches[1]
}
$original = Get-TableBookPin 'ORIGINAL'
$release = Get-TableBookPin 'RELEASE'
if ($release -eq $original -or $policy -notmatch 'ROTATION_SDK = 33;') { throw 'Check signing policy' }

function Read-TableBookArtifact([string]$File, [bool]$IsBridge) {
    $File = (Resolve-Path -LiteralPath $File).Path
    $info = & aapt.exe dump badging $File
    if ($LASTEXITCODE -ne 0 -or $info -contains 'application-debuggable' -or
        $info[0] -notmatch "^package: name='ru\.tablebook\.app' versionCode='([0-9]+)' versionName='([0-9]+\.[0-9]+\.[0-9]+)'") {
        throw 'Expected a non-debuggable Table book APK'
    }
    $code = [int]$Matches[1]
    $name = $Matches[2]
    if ($IsBridge) {
        if ($code -ne 53 -or $name -ne '1.0.52') { throw 'Expected the original bridge, 1.0.52 (53)' }
    } elseif ($code -le 53 -or [version]$name -le [version]'1.0.52') {
        throw 'The post-rotation version must be newer than the bridge'
    }
    $summary = & apksigner.bat verify --verbose --print-certs $File
    if ($LASTEXITCODE -ne 0) { throw 'APK signature validation failed' }
    $certs = @($summary | Where-Object { $_ -match ' certificate SHA-256 digest: ' })
    if ($IsBridge) {
        if ($certs.Count -ne 1 -or $certs[0] -cne "Signer #1 certificate SHA-256 digest: $original") {
            throw 'The installed app can only accept an original-key bridge'
        }
    } else {
        if ($certs.Count -ne 2 -or
            $certs -cnotcontains "Signer (minSdkVersion=24, maxSdkVersion=32) certificate SHA-256 digest: $original" -or
            $certs -cnotcontains "Signer (minSdkVersion=33, maxSdkVersion=2147483647) certificate SHA-256 digest: $release" -or
            $summary -notcontains 'Verified using v3.1 scheme (APK Signature Scheme v3.1): true') {
            throw 'Expected SDK 33+ key rotation and the original signer through API 32'
        }
        $proof = & apksigner.bat lineage --in $File --print-certs
        if ($LASTEXITCODE -ne 0 -or
            $proof -cnotcontains "Signer #1 in lineage certificate SHA-256 digest: $original" -or
            $proof -cnotcontains "Signer #2 in lineage certificate SHA-256 digest: $release" -or
            @($proof | Where-Object { $_ -match 'in lineage certificate SHA-256 digest:' }).Count -ne 2) {
            throw 'Expected a two-certificate proof of rotation'
        }
        $first = (($proof -join [Environment]::NewLine) -split 'Signer #2 in lineage')[0]
        if ($first -notmatch 'Has installed data capability\s*:\s*true' -or
            $first -notmatch 'Has rollback capability\s*:\s*false') {
            throw 'Unsafe signing lineage capabilities'
        }
    }
    $size = (Get-Item -LiteralPath $File).Length
    if ($size -gt 128MB) { throw 'Update exceeds the Android client size limit' }
    return [ordered]@{
        versionCode = $code
        versionName = $name
        size = $size
        sha256 = (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
    }
}

# Older clients ignore "current" and must always find the original bridge at
# android-v1.0.52. Never overwrite that release with a rebuilt file.
if ($BridgeApk) {
    $manifest = Read-TableBookArtifact $BridgeApk $true
    if ($PublishedBridgeSha256 -notmatch '^[a-f0-9]{64}$' -or
        $manifest.sha256 -ne $PublishedBridgeSha256) {
        throw 'Bridge digest missing or different from the published original'
    }
    $candidate = Read-TableBookArtifact $Apk $false
    $manifest['current'] = $candidate
} else {
    $candidate = Read-TableBookArtifact $Apk $true
    $manifest = [ordered]@{}
    foreach ($field in $candidate.Keys) { $manifest[$field] = $candidate[$field] }
    $manifest['current'] = $null
}
$version = $candidate.versionName
if ($version -ne (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version) {
    throw 'package.json and APK versions differ'
}
$destination = Join-Path $Output $version
if (Test-Path -LiteralPath $destination) { throw 'Refusing to overwrite an existing staged release' }
New-Item -Path $destination -ItemType Directory | Out-Null
$target = Join-Path $destination "Table-book-$version.apk"
Copy-Item -LiteralPath $Apk -Destination $target
if ((Get-FileHash -LiteralPath $target).Hash -ne $candidate.sha256) { throw 'APK changed during packaging' }
$manifest | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8NoBOM (Join-Path $destination 'update.json')
Write-Output "Verified for local review in $destination. Nothing published."
