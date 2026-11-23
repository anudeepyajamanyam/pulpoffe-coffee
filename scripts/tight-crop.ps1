Add-Type -AssemblyName System.Drawing

$srcPath = "dist/media/products/hero-poster-user.jpg"
$bmp = New-Object System.Drawing.Bitmap ($srcPath)

# The bean in probe-3-right is centered around (726, 252)
# In probe-3 coords (0..100):
# Top of bean is around y = 28 (Y in full image = 228)
# Bottom of bean is around y = 78 (Y in full image = 278)
# Left of bean is around x = 22 (X in full image = 702)
# Right of bean is around x = 68 (X in full image = 748)
# Width is ~46px, Height is ~50px

# Let's crop a tight 70x70 bounding box around (725, 253)
$cropX = 690
$cropY = 218
$cropW = 70
$cropH = 70

$target = New-Object System.Drawing.Bitmap ($cropW, $cropH)
$g = [System.Drawing.Graphics]::FromImage($target)
$g.DrawImage($bmp, 
    (New-Object System.Drawing.Rectangle(0, 0, $cropW, $cropH)),
    (New-Object System.Drawing.Rectangle($cropX, $cropY, $cropW, $cropH)),
    [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()
$target.Save("dist/media/products/probe-bean-close.png", [System.Drawing.Imaging.ImageFormat]::Png)
$target.Dispose()
$bmp.Dispose()
Write-Host "Saved tight crop of the perfect bean"
