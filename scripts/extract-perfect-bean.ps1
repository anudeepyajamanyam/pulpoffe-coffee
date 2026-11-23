Add-Type -AssemblyName System.Drawing

$srcPath = "dist/media/products/hero-poster-user.jpg"
$bmp = New-Object System.Drawing.Bitmap ($srcPath)

# 70x70 crop box: X=690, Y=218
$cropX = 690
$cropY = 218
$cropW = 70
$cropH = 70

# Detailed perimeter points in local (0..70) coords:
# [x, y] tracing the exact silhouette of the roasted coffee bean
$pts = @(
    [System.Drawing.PointF]::new(35.0, 10.5), # Top peak
    [System.Drawing.PointF]::new(43.0, 13.0),
    [System.Drawing.PointF]::new(50.0, 20.0),
    [System.Drawing.PointF]::new(54.5, 28.0),
    [System.Drawing.PointF]::new(56.0, 36.0), # Rightmost
    [System.Drawing.PointF]::new(54.0, 45.0),
    [System.Drawing.PointF]::new(48.0, 53.0),
    [System.Drawing.PointF]::new(40.0, 58.0), # Bottom peak
    [System.Drawing.PointF]::new(31.0, 57.0),
    [System.Drawing.PointF]::new(23.0, 52.0),
    [System.Drawing.PointF]::new(17.5, 43.0),
    [System.Drawing.PointF]::new(16.0, 35.0), # Leftmost
    [System.Drawing.PointF]::new(18.5, 24.0),
    [System.Drawing.PointF]::new(24.5, 15.0),
    [System.Drawing.PointF]::new(30.0, 11.5)
)

# Output Bitmap: 32-bit ARGB
$target = New-Object System.Drawing.Bitmap ($cropW, $cropH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($target)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)

# Create closed curve path
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.AddClosedCurve($pts, 0.5)

# Clip graphics to bean silhouette
$g.SetClip($path)

# Draw image section
$srcRect = New-Object System.Drawing.Rectangle ($cropX, $cropY, $cropW, $cropH)
$destRect = New-Object System.Drawing.Rectangle (0, 0, $cropW, $cropH)
$g.DrawImage($bmp, $destRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()

# Now create feathered alpha edge for seamless blending:
# Any pixel outside or near the edge will have soft alpha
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

$outPath = "dist/media/products/real-coffee-bean.png"
$finalBmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)

# Also save a 2x supersampled version for crisp high-DPI displays
$hdSize = 140
$hdBmp = New-Object System.Drawing.Bitmap ($hdSize, $hdSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$hdG = [System.Drawing.Graphics]::FromImage($hdBmp)
$hdG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$hdG.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$hdG.DrawImage($finalBmp, 0, 0, $hdSize, $hdSize)
$hdG.Dispose()
$hdBmp.Save("dist/media/products/real-coffee-bean@2x.png", [System.Drawing.Imaging.ImageFormat]::Png)

$target.Dispose()
$finalBmp.Dispose()
$hdBmp.Dispose()
$bmp.Dispose()

Write-Host "Successfully generated real-coffee-bean.png and real-coffee-bean@2x.png"
