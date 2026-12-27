# Builds the signed LIDLFLIX Fire TV / Android TV APK.
# Usage: powershell -ExecutionPolicy Bypass -File scripts/build-firetv-apk.ps1
#
# Requires (or installs into .toolchain/):
#   - Node.js on PATH (or in "C:\Program Files\nodejs")
#   - JDK 21 in .toolchain\jdk
#   - Android SDK (platform 35 + build-tools 35.0.0) in .toolchain\android-sdk
#   - android\keystore.properties + release keystore for signing

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$nodeDir = 'C:\Program Files\nodejs'
if (Test-Path $nodeDir) { $env:Path = "$nodeDir;$env:Path" }

$env:VITE_API_BASE_URL = if ($env:VITE_API_BASE_URL) { $env:VITE_API_BASE_URL } else { 'https://lidlflix.onrender.com' }

Write-Host '==> Building web bundle'
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Web build failed' }

Write-Host '==> Syncing Capacitor Android project'
& .\node_modules\.bin\cap.cmd sync android
if ($LASTEXITCODE -ne 0) { throw 'Capacitor sync failed' }

$env:JAVA_HOME = Join-Path $root '.toolchain\jdk'
$env:ANDROID_HOME = Join-Path $root '.toolchain\android-sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
if (-not $env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME = Join-Path $root '.toolchain\gradle-home' }
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

Write-Host '==> Building release APK'
Push-Location (Join-Path $root 'android')
try {
    & .\gradlew.bat assembleRelease --console=plain
    if ($LASTEXITCODE -ne 0) { throw 'Gradle build failed' }
} finally {
    Pop-Location
}

$apk = Join-Path $root 'android\app\build\outputs\apk\release\app-release.apk'
$version = (Select-String -Path (Join-Path $root 'android\app\build.gradle') -Pattern 'versionName "([^"]+)"').Matches[0].Groups[1].Value
$target = Join-Path $root "LIDLFLIX-FireTV-v$version.apk"
Copy-Item $apk $target -Force
Write-Host "APK ready: $target"
