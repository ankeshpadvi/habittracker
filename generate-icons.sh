#!/bin/bash

# Icon Generation Script for Habit & Finance Tracker PWA
# This script generates all required icons and splash screens

echo "🎨 Generating PWA Icons and Splash Screens..."

# Check if ImageMagick is installed
if ! command -v convert &> /dev/null; then
    echo "❌ ImageMagick is required but not installed."
    echo "Please install ImageMagick:"
    echo "  Ubuntu/Debian: sudo apt-get install imagemagick"
    echo "  macOS: brew install imagemagick"
    echo "  Windows: Download from https://imagemagick.org/script/download.php"
    exit 1
fi

# Create directories
mkdir -p icons splash

# Generate app icon from a base image (you need to provide icon-base.png)
if [ ! -f "icon-base.png" ]; then
    echo "📝 Creating a simple base icon..."
    # Create a simple purple gradient icon as base
    convert -size 512x512 xc:purple \
            -font DejaVu-Sans-Bold \
            -pointsize 120 \
            -fill white \
            -gravity center \
            -annotate +0-0 "HT" \
            icon-base.png
fi

echo "📱 Generating app icons..."

# Generate all required icon sizes
ICON_SIZES=(16 32 72 96 128 144 152 192 384 512)

for size in "${ICON_SIZES[@]}"; do
    echo "  Generating ${size}x${size} icon..."
    convert icon-base.png -resize ${size}x${size} icons/icon-${size}x${size}.png
done

# Generate special icons
convert icon-base.png -resize 32x32 icons/icon-32x32.png
convert icon-base.png -resize 16x16 icons/icon-16x16.png

# Generate favicon.ico (requires multiple sizes)
echo "🔧 Generating favicon.ico..."
convert icon-base.png -resize 16x16 icons/favicon-16.png
convert icon-base.png -resize 32x32 icons/favicon-32.png
convert icons/favicon-16.png icons/favicon-32.png icons/favicon.ico

echo "📱 Generating splash screens..."

# Generate splash screens for different devices
SPLASH_SIZES=(
    "640x1136:iPhone 5/5s/SE"
    "750x1334:iPhone 6/7/8"
    "1125x2436:iPhone X/XS/11 Pro"
    "1242x2208:iPhone XR/11"
    "1536x2048:iPad Mini/Air"
    "1668x2388:iPad Pro 11"
    "2048x2732:iPad Pro 12.9"
)

for size_info in "${SPLASH_SIZES[@]}"; do
    IFS=':' read -r size device <<< "$size_info"
    echo "  Generating ${size} splash for ${device}..."
    
    # Create splash screen with app icon centered
    convert -size ${size} xc:purple \
            -font DejaVu-Sans-Bold \
            -pointsize 40 \
            -fill white \
            -gravity center \
            -annotate +0-50 "Habit & Finance Tracker" \
            icon-base.png -resize 128x128 \
            -gravity center \
            -compose over \
            -geometry +0+20 \
            splash/splash-${size}.png
done

echo "🎨 Generating shortcut icons..."

# Generate shortcut icons for app shortcuts
convert icon-base.png -resize 96x96 -background transparent \
        -font DejaVu-Sans-Bold \
        -pointsize 24 \
        -fill white \
        -gravity southeast \
        -annotate +5+5 "H" \
        icons/habit-96.png

convert icon-base.png -resize 96x96 -background transparent \
        -font DejaVu-Sans-Bold \
        -pointsize 24 \
        -fill white \
        -gravity southeast \
        -annotate +5+5 "F" \
        icons/finance-96.png

convert icon-base.png -resize 96x96 -background transparent \
        -font DejaVu-Sans-Bold \
        -pointsize 24 \
        -fill white \
        -gravity southeast \
        -annotate +5+5 "A" \
        icons/analytics-96.png

echo "✅ Icon generation complete!"

# Generate browserconfig.xml for Windows
cat > browserconfig.xml << EOF
<?xml version="1.0" encoding="utf-8"?>
<browserconfig>
    <msapplication>
        <tile>
            <square150x150logo src="/icons/icon-150x150.png"/>
            <TileColor>#9333ea</TileColor>
        </tile>
    </msapplication>
</browserconfig>
EOF

echo "📋 Generated files:"
echo "📱 Icons: $(ls icons/*.png | wc -l) files"
echo "📱 Splash screens: $(ls splash/*.png | wc -l) files"
echo "⚙️ Config files: browserconfig.xml"

# Display file sizes
echo ""
echo "📊 File sizes:"
du -h icons/* splash/* browserconfig.xml 2>/dev/null || true

echo ""
echo "🎉 All PWA assets generated successfully!"
echo ""
echo "📝 Next steps:"
echo "1. Replace icon-base.png with your custom app icon"
echo "2. Run this script again to regenerate all icons"
echo "3. Test the PWA installation on your devices"
echo ""
echo "💡 Tip: Use a high-quality square image (at least 512x512) for best results"
