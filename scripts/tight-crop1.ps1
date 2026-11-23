Add-Type -AssemblyName System.Drawing

$srcPath = "dist/media/products/hero-poster-user.jpg"
$bmp = New-Object System.Drawing.Bitmap ($srcPath)

# Candidate 1: In probe-1-center (X=500, Y=180, Size=100)
# Bean is on the right of probe-1, centered around X=578, Y=232
$cropX = 544
$cropY = 198
$cropW = 70
$cropH = 70

$target = New-Object System.Drawing.Bitmap ($cropW, $cropH)
$g = [System.Drawing.Graphics]::FromImage($target)
$g.DrawImage($bmp, 
    (New-Object System.Drawing.Rectangle(0, 0, $cropW, $cropH)),
    (New-Object System.Drawing.Rectangle($cropX, $cropY, $cropW, $cropH)),
    [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()
$target.Save("dist/media/products/probe-candidate1-close.png", [System.Drawing.Imaging.ImageFormat]::Png)
$target.Dispose()
$bmp.Dispose()
Write-Host "Saved tight crop of Candidate 1"
