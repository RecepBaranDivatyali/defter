# Defter Release Build Scripti (Google Play, Huawei AppGallery ve Genel Mudurluk)
param(
    [switch]$SkipWebBuild,
    [switch]$Bump,
    [string]$VersionName,
    [switch]$NotifyHQ
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptDir

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$gradlePath = Join-Path $scriptDir "android\app\build.gradle"
$packageJsonPath = Join-Path $scriptDir "package.json"
$pbxprojPath = Join-Path $scriptDir "ios\App\App.xcodeproj\project.pbxproj"

$gradleContent = [System.IO.File]::ReadAllText($gradlePath)
$codeMatch = [regex]::Match($gradleContent, 'versionCode\s+(\d+)')
$nameMatch = [regex]::Match($gradleContent, 'versionName\s+"([^"]+)"')
if (-not $codeMatch.Success -or -not $nameMatch.Success) {
    throw "android/app/build.gradle icinde versionCode veya versionName bulunamadi."
}

[int]$currentVersionCode = $codeMatch.Groups[1].Value
[string]$currentVersionName = $nameMatch.Groups[1].Value

if ($Bump -or -not [string]::IsNullOrWhiteSpace($VersionName)) {
    $currentVersionCode += 1

    if (-not [string]::IsNullOrWhiteSpace($VersionName)) {
        $currentVersionName = $VersionName.Trim()
    } elseif ($currentVersionName -match '^(\d+\.\d+\.)(\d+)$') {
        $patch = [int]$Matches[2] + 1
        $currentVersionName = "$($Matches[1])$patch"
    } elseif ($currentVersionName -match '^(\d+\.\d+)$') {
        $currentVersionName = "$currentVersionName.1"
    } else {
        throw "Otomatik artirim icin versionName formati desteklenmiyor ('$currentVersionName'). -VersionName ile acikca belirtin."
    }

    Write-Host "==> Surum guncelleniyor: v$currentVersionName (versionCode: $currentVersionCode)" -ForegroundColor Magenta

    $updatedGradle = [regex]::Replace($gradleContent, '(versionCode\s+)\d+', "`${1}$currentVersionCode", 1)
    $updatedGradle = [regex]::Replace($updatedGradle, '(versionName\s+)"[^"]+"', "`${1}`"$currentVersionName`"", 1)
    [System.IO.File]::WriteAllText($gradlePath, $updatedGradle, $utf8NoBom)

    if (Test-Path $packageJsonPath) {
        $pkgContent = [System.IO.File]::ReadAllText($packageJsonPath)
        $updatedPkg = [regex]::Replace($pkgContent, '("version"\s*:\s*)"[^"]+"', "`${1}`"$currentVersionName`"", 1)
        [System.IO.File]::WriteAllText($packageJsonPath, $updatedPkg, $utf8NoBom)
    }

    if (Test-Path $pbxprojPath) {
        $pbxContent = [System.IO.File]::ReadAllText($pbxprojPath)
        $updatedPbx = [regex]::Replace($pbxContent, '(CURRENT_PROJECT_VERSION\s*=\s*)\d+;', "`${1}$currentVersionCode;")
        $updatedPbx = [regex]::Replace($updatedPbx, '(MARKETING_VERSION\s*=\s*)[^;]+;', "`${1}$currentVersionName;")
        [System.IO.File]::WriteAllText($pbxprojPath, $updatedPbx, $utf8NoBom)
    }
} else {
    Write-Host "==> Mevcut surum kullaniliyor: v$currentVersionName (versionCode: $currentVersionCode)" -ForegroundColor DarkCyan
}

Write-Host "==> 1. Web paketi derleniyor..." -ForegroundColor Cyan
if (-not $SkipWebBuild) {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "npm run build basarisiz oldu (kod: $LASTEXITCODE)." }
}

Write-Host "==> 2. Capacitor senkronizasyonu..." -ForegroundColor Cyan
npx cap sync
if ($LASTEXITCODE -ne 0) { throw "npx cap sync basarisiz oldu (kod: $LASTEXITCODE)." }

Write-Host "==> 3. Android derlemesi baslatiliyor..." -ForegroundColor Cyan
$bundledJbr = Join-Path $env:USERPROFILE ".jdks\jbr-21.0.11"
if (Test-Path $bundledJbr) {
    $env:JAVA_HOME = $bundledJbr
}

cmd /c "subst P: /D >nul 2>&1"
subst P: "$scriptDir"
if ($LASTEXITCODE -ne 0) { throw "P: surucusu eslenemedi (kod: $LASTEXITCODE)." }

$outputDir = Join-Path $scriptDir "release_outputs"
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

try {
    Set-Location P:\android

    Write-Host "==> Google Play icin AAB (Android App Bundle) derleniyor..." -ForegroundColor Yellow
    .\gradlew.bat bundleRelease
    if ($LASTEXITCODE -ne 0) { throw "gradlew bundleRelease basarisiz oldu (kod: $LASTEXITCODE)." }

    Write-Host "==> Huawei / Dogrudan kurulum icin APK derleniyor..." -ForegroundColor Yellow
    .\gradlew.bat assembleRelease
    if ($LASTEXITCODE -ne 0) { throw "gradlew assembleRelease basarisiz oldu (kod: $LASTEXITCODE)." }

    $aabPath = "P:\android\app\build\outputs\bundle\release\app-release.aab"
    $unsignedAabPath = "P:\android\app\build\outputs\bundle\release\app-release-unsigned.aab"
    if (Test-Path $aabPath) {
        Copy-Item $aabPath (Join-Path $outputDir "Defter_GooglePlay.aab") -Force
        Write-Host "OK Google Play Paketi Hazir: $outputDir\Defter_GooglePlay.aab" -ForegroundColor Green
    } elseif (Test-Path $unsignedAabPath) {
        Copy-Item $unsignedAabPath (Join-Path $outputDir "Defter_GooglePlay_unsigned.aab") -Force
        Write-Host "OK Google Play Paketi Hazir (Imzasiz): $outputDir\Defter_GooglePlay_unsigned.aab" -ForegroundColor Yellow
    }

    $apkPath = "P:\android\app\build\outputs\apk\release\app-release.apk"
    $unsignedApkPath = "P:\android\app\build\outputs\apk\release\app-release-unsigned.apk"
    if (Test-Path $apkPath) {
        Copy-Item $apkPath (Join-Path $outputDir "Defter_Huawei.apk") -Force
        Write-Host "OK Huawei / Genel APK Hazir: $outputDir\Defter_Huawei.apk" -ForegroundColor Green
    } elseif (Test-Path $unsignedApkPath) {
        Copy-Item $unsignedApkPath (Join-Path $outputDir "Defter_Huawei_unsigned.apk") -Force
        Write-Host "OK Huawei / Genel APK Hazir (Imzasiz): $outputDir\Defter_Huawei_unsigned.apk" -ForegroundColor Yellow
    }
}
finally {
    Set-Location $scriptDir
    cmd /c "subst P: /D >nul 2>&1"
}

Write-Host "==> Tum ciktilar '$outputDir' dizininde toplandi." -ForegroundColor Green

if ($NotifyHQ) {
    $hqScript = "C:\Users\90536\Desktop\Projeler\Projeler Sitesi\genel-mudurluk\hq.mjs"
    if (-not (Test-Path $hqScript)) {
        throw "Genel Mudurluk araci bulunamadi: $hqScript"
    }

    $apkTarget = Join-Path $outputDir "Defter_Huawei.apk"
    if (-not (Test-Path $apkTarget)) {
        throw "Imzali APK bulunamadigi icin Genel Mudurluge gonderilemedi: $apkTarget"
    }

    Write-Host "==> 4. Genel Mudurluge bildirim gonderiliyor (v$currentVersionName / kod $currentVersionCode)..." -ForegroundColor Cyan
    node $hqScript gonder --slug defter --surum-ad $currentVersionName --surum-kod $currentVersionCode --apk $apkTarget
    if ($LASTEXITCODE -ne 0) { throw "hq.mjs gonder basarisiz oldu (kod: $LASTEXITCODE)." }

    Write-Host "Magazaya yuklemeye hazir oldugunda yayin talebi ac:" -ForegroundColor Yellow
    Write-Host "  node `"$hqScript`" yayin-talep --slug defter --magaza google --kanal alpha --notlar `"v$currentVersionName guncellemesi`"" -ForegroundColor Gray
}
