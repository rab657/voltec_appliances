#!/bin/bash
# Renders the SVC-10KVA solar brochure: A4 PDF (2 pages) + Front.png / Back.png (2.5x, ≈ 240 dpi).
# Usage: ./render.sh
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SRC="file://$PWD/brochure.html"
TO() { perl -e 'alarm shift @ARGV; exec @ARGV' 60 "$@"; }
mkdir -p out
# 1. hero photo: real cabinet (assets/svc10-solar-A.png) composited into the verandah scene → assets/hero-composite.jpg
TO "$CHROME" --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=1 \
  --window-size=2528,1696 --virtual-time-budget=5000 --screenshot="$PWD/assets/hero-composite.png" "file://$PWD/hero.html" >/dev/null 2>&1 </dev/null
sips -s format jpeg -s formatOptions 90 assets/hero-composite.png --out assets/hero-composite.jpg >/dev/null
# 2. brochure
TO "$CHROME" --headless --disable-gpu --no-pdf-header-footer --allow-file-access-from-files --virtual-time-budget=9000 \
  --print-to-pdf="out/Voltec-SVC-10KVA-Solar-Brochure.pdf" "$SRC" >/dev/null 2>&1 </dev/null
for p in front back; do
  name="$(tr '[:lower:]' '[:upper:]' <<< "${p:0:1}")${p:1}"
  TO "$CHROME" --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=2.5 \
    --window-size=794,1123 --virtual-time-budget=9000 --screenshot="out/$name.png" "$SRC?only=$p" >/dev/null 2>&1 </dev/null
done
ls -la out
