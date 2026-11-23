Add-Type -AssemblyName System.Drawing

$srcPath = "dist/media/products/hero-poster-user.jpg"
$bmp = New-Object System.Drawing.Bitmap ($srcPath)

$cropX = 544
$cropY = 198
$cropW = 70
$cropH = 70

$pts = @(
    [System.Drawing.PointF]::new(34.0, 12.0),
    [System.Drawing.PointF]::new(43.0, 14.0),
    [System.Drawing.PointF]::new(52.0, 22.0),
    [System.Drawing.PointF]::new(56.5, 32.0),
    [System.Drawing.PointF]::new(57.0, 42.0),
    [System.Drawing.PointF]::new(54.0, 50.0),
    [System.Drawing.PointF]::new(46.0, 56.0),
    [System.Drawing.PointF]::new(37.0, 57.0),
    [System.Drawing.PointF]::new(26.0, 52.0),
    [System.Drawing.PointF]::new(17.0, 42.0),
    [System.Drawing.PointF]::new(15.0, 33.0),
    [System.Drawing.PointF]::new(18.0, 22.0),
    [System.Drawing.PointF]::new(25.0, 15.0)
)

$target = New-Object System.Drawing.Bitmap ($cropW, $cropH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($target)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)

$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.AddClosedCurve($pts, 0.5)

$g.SetClip($path)

$srcRect = New-Object System.Drawing.Rectangle ($cropX, $cropY, $cropW, $cropH)
$destRect = New-Object System.Drawing.Rectangle (0, 0, $cropW, $cropH)
$g.DrawImage($bmp, $destRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()

$finalBmp = New-Object System.Drawing.Bitmap ($cropW, $cropH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
for ($y = 0; $y -lt $cropH; $y++) {
    for ($x = 0; $x -lt $cropH; $x++) {
        $pt = [System.Drawing.PointF]::new($x, $y)
        if ($path.IsVisible($pt)) {
            $col = $target.GetPixel($x, $y)
            $finalBmp.SetPixel($x, $y, $col)
        }
    }
}

$outPath = "dist/media/products/real-coffee-bean-focal.png"
$finalBmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)

$hdSize = 140
$hdBmp = New-Object System.Drawing.Bitmap ($hdSize, $hdSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$hdG = [System.Drawing.Graphics]::FromImage($hdBmp)
$hdG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$hdG.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$hdG.DrawImage($finalBmp, 0, 0, $hdSize, $hdSize)
$hdG.Dispose()
$hdBmp.Save("dist/media/products/real-coffee-bean-focal@2x.png", [System.Drawing.Imaging.ImageFormat]::Png)

$target.Dispose()
$finalBmp.Dispose()
$hdBmp.Dispose()
$bmp.Dispose()

Write-Host "Successfully generated real-coffee-bean-focal.png"
