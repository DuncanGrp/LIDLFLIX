# Regenerates the LIDLFLIX Android launcher icons, Fire TV banner and splash screens
# from the existing web brand assets.
# Usage: powershell -ExecutionPolicy Bypass -File scripts/generate-android-assets.ps1

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$res = Join-Path $root 'android\app\src\main\res'
$favicon = Join-Path $root 'public\favicon.jpg'
$screenshot = Join-Path $root 'public\assets\aistudio\LIDLFLIX__Entertainment_for_Everyone_a8e1c530.png'
$brandBg = [System.Drawing.ColorTranslator]::FromHtml('#090B10')
$brandGold = [System.Drawing.ColorTranslator]::FromHtml('#FFD100')

function New-Graphics([System.Drawing.Bitmap]$bmp) {
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    return $g
}

function Save-SquareIcon([string]$source, [int]$size, [string]$dest, [bool]$round) {
    $src = [System.Drawing.Image]::FromFile($source)
    try {
        $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $g = New-Graphics $bmp
        $g.Clear([System.Drawing.Color]::Transparent)
        if ($round) {
            $path = New-Object System.Drawing.Drawing2D.GraphicsPath
            $path.AddEllipse(0, 0, $size, $size)
            $g.SetClip($path)
        }
        $g.DrawImage($src, 0, 0, $size, $size)
        $g.Dispose()
        $bmp.Save($dest, [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Dispose()
    } finally {
        $src.Dispose()
    }
}

# 1. Launcher icons (legacy mipmaps, adaptive XML removed so PNGs are used on every API level)
$densitySizes = @{ 'mdpi' = 48; 'hdpi' = 72; 'xhdpi' = 96; 'xxhdpi' = 144; 'xxxhdpi' = 192 }
foreach ($density in $densitySizes.Keys) {
    $dir = Join-Path $res "mipmap-$density"
    $size = $densitySizes[$density]
    Save-SquareIcon $favicon $size (Join-Path $dir 'ic_launcher.png') $false
    Save-SquareIcon $favicon $size (Join-Path $dir 'ic_launcher_round.png') $true
}
$anyDpi = Join-Path $res 'mipmap-anydpi-v26'
if (Test-Path $anyDpi) { Remove-Item $anyDpi -Recurse -Force }

# 2. Fire TV banner (320 x 180 in drawable-xhdpi) - brand wordmark cropped from the hero artwork
$bannerDir = Join-Path $res 'drawable-xhdpi'
if (-not (Test-Path $bannerDir)) { New-Item -ItemType Directory -Path $bannerDir | Out-Null }
$shot = [System.Drawing.Image]::FromFile($screenshot)
try {
    $bmp = New-Object System.Drawing.Bitmap 320, 180
    $g = New-Graphics $bmp
    $g.Clear($brandBg)

    # Crop the top-left navbar wordmark (x 30..430, y 0..130 of the 1672x941 screenshot)
    $srcRect = New-Object System.Drawing.RectangleF 30, 0, 400, 130
    $destHeight = 96
    $destWidth = [single]($destHeight * ($srcRect.Width / $srcRect.Height))
    $destX = [single]((320 - $destWidth) / 2)
    $destY = [single]((180 - $destHeight) / 2 - 4)
    $destRect = New-Object System.Drawing.RectangleF $destX, $destY, $destWidth, $destHeight
    $g.DrawImage($shot, $destRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)

    $goldBrush = New-Object System.Drawing.SolidBrush $brandGold
    $g.FillRectangle($goldBrush, 0, 174, 320, 6)
    $g.FillRectangle($goldBrush, 0, 0, 320, 2)
    $goldBrush.Dispose()
    $g.Dispose()
    $bmp.Save((Join-Path $bannerDir 'tv_banner.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
} finally {
    $shot.Dispose()
}

# 3. Splash screens (all densities/orientations): dark backdrop with the LF brand mark centred
$splashFiles = Get-ChildItem -Path $res -Recurse -Filter 'splash.png'
foreach ($file in $splashFiles) {
    $old = [System.Drawing.Image]::FromFile($file.FullName)
    $w = $old.Width
    $h = $old.Height
    $old.Dispose()

    $icon = [System.Drawing.Image]::FromFile($favicon)
    try {
        $bmp = New-Object System.Drawing.Bitmap $w, $h
        $g = New-Graphics $bmp
        $g.Clear($brandBg)
        $iconSize = [int]([Math]::Min($w, $h) * 0.26)
        $ix = [int](($w - $iconSize) / 2)
        $iy = [int](($h - $iconSize) / 2)
        # Clip to a rounded square so the favicon's pale border disappears into the dark backdrop
        $radius = [single]($iconSize * 0.2)
        $clip = New-Object System.Drawing.Drawing2D.GraphicsPath
        $clip.AddArc($ix, $iy, $radius * 2, $radius * 2, 180, 90)
        $clip.AddArc($ix + $iconSize - $radius * 2, $iy, $radius * 2, $radius * 2, 270, 90)
        $clip.AddArc($ix + $iconSize - $radius * 2, $iy + $iconSize - $radius * 2, $radius * 2, $radius * 2, 0, 90)
        $clip.AddArc($ix, $iy + $iconSize - $radius * 2, $radius * 2, $radius * 2, 90, 90)
        $clip.CloseFigure()
        $g.SetClip($clip)
        $g.DrawImage($icon, $ix, $iy, $iconSize, $iconSize)
        $clip.Dispose()
        $g.Dispose()
        $bmp.Save($file.FullName, [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Dispose()
    } finally {
        $icon.Dispose()
    }
}

Write-Host "Generated launcher icons, Fire TV banner and $($splashFiles.Count) splash screens."
