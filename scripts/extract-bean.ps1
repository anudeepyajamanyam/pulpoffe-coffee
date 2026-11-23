Add-Type -AssemblyName System.Drawing

$srcPath = "dist/media/products/hero-poster-user.jpg"
$bmp = New-Object System.Drawing.Bitmap ($srcPath)

function Extract-Bean {
    param (
        [string]$OutputName,
        [int]$CenterX,
        [int]$CenterY,
        [int]$RadiusX,
        [int]$RadiusY,
        [float]$AngleDeg,
        [int]$Pad = 12
    )

    $cropW = ($RadiusX * 2) + ($Pad * 2)
    $cropH = ($RadiusY * 2) + ($Pad * 2)

    # 32-bit ARGB bitmap with alpha transparency
    $target = New-Object System.Drawing.Bitmap ($cropW, $cropH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($target)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    # Create elliptical / bean path centered in the new bitmap
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $destCx = $cropW / 2
    $destCy = $cropH / 2

    # Draw bean shape (ellipse rotated)
    # We create a transformation matrix
    $matrix = New-Object System.Drawing.Drawing2D.Matrix
    $matrix.Translate($destCx, $destCy)
    $matrix.Rotate($AngleDeg)

    # Add ellipse in local coords
    $ellipseRect = New-Object System.Drawing.RectangleF (-$RadiusX, -$RadiusY, ($RadiusX * 2), ($RadiusY * 2))
    $path.AddEllipse($ellipseRect)
    $path.Transform($matrix)

    # Clip to bean shape
    $g.SetClip($path)

    # Calculate source rect in hero-poster-user.jpg
    $srcX = $CenterX - ($cropW / 2)
    $srcY = $CenterY - ($cropH / 2)

    $srcRect = New-Object System.Drawing.Rectangle ($srcX, $srcY, $cropW, $cropH)
    $destRect = New-Object System.Drawing.Rectangle (0, 0, $cropW, $cropH)

    $g.DrawImage($bmp, $destRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)

    $g.Dispose()

    $outPath = "dist/media/products/$OutputName"
    $target.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $target.Dispose()

    Write-Host "Extracted $OutputName ($cropW x $cropH) centered at ($CenterX, $CenterY)"
}

# Candidate 1: Center-Right focal bean (prominent golden horizontal crease)
Extract-Bean -OutputName "real-bean-1.png" -CenterX 538 -CenterY 208 -RadiusX 28 -RadiusY 20 -AngleDeg 5

# Candidate 2: Upper Mid-Right bean (x=536, y=156)
Extract-Bean -OutputName "real-bean-2.png" -CenterX 536 -CenterY 156 -RadiusX 26 -RadiusY 22 -AngleDeg -15

# Candidate 3: Bright right bean (x=724, y=234)
Extract-Bean -OutputName "real-bean-3.png" -CenterX 724 -CenterY 234 -RadiusX 28 -RadiusY 20 -AngleDeg -10

# Candidate 4: Vertical bean (x=638, y=164)
Extract-Bean -OutputName "real-bean-4.png" -CenterX 638 -CenterY 164 -RadiusX 20 -RadiusY 28 -AngleDeg 2

$bmp.Dispose()
Write-Host "All candidates extracted successfully!"
