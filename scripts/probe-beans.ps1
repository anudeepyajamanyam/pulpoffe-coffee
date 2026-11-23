Add-Type -AssemblyName System.Drawing

$srcPath = "dist/media/products/hero-poster-user.jpg"
$bmp = New-Object System.Drawing.Bitmap ($srcPath)

function Crop-Square {
    param ([string]$Name, [int]$X, [int]$Y, [int]$Size = 100)
    $target = New-Object System.Drawing.Bitmap ($Size, $Size)
    $g = [System.Drawing.Graphics]::FromImage($target)
    $g.DrawImage($bmp, 
        (New-Object System.Drawing.Rectangle(0, 0, $Size, $Size)),
        (New-Object System.Drawing.Rectangle($X, $Y, $Size, $Size)),
        [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    $target.Save("dist/media/products/$Name", [System.Drawing.Imaging.ImageFormat]::Png)
    $target.Dispose()
    Write-Host "Saved $Name at ($X, $Y)"
}

# Crop several regions
Crop-Square -Name "probe-1-center.png" -X 500 -Y 180 -Size 100
Crop-Square -Name "probe-2-topright.png" -X 630 -Y 40 -Size 100
Crop-Square -Name "probe-3-right.png" -X 680 -Y 200 -Size 100
Crop-Square -Name "probe-4-lowerright.png" -X 680 -Y 320 -Size 100
Crop-Square -Name "probe-5-midtop.png" -X 500 -Y 100 -Size 100
Crop-Square -Name "probe-6-centermid.png" -X 550 -Y 160 -Size 100

$bmp.Dispose()
