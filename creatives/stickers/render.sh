#!/bin/bash
# Renders the Voltec sticker system.
#   print/<group>/*.pdf   single stickers, exact size + 3 mm bleed, vector, fonts embedded
#   kits/<unit>/*.pdf     one folder per unit: front sheet (A clear / B white) + white sheet (door badges + inside), with cut lines
#   preview/<group>/*.png transparent 3x previews (≈ 290 dpi)
# Usage: ./render.sh [filter]   e.g. ./render.sh front-A   ./render.sh kits   ./render.sh servo-10kva
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SRC="file://$PWD/src"
ONLY="$1"
px() { echo "$1" | awk '{printf "%d", ($1*96/25.4)+0.999}'; }
skip() { [[ -n "$ONLY" && "$1" != *"$ONLY"* ]]; }
# every Chrome call gets a 60 s timeout — a frozen render must never stall the run
TO() { perl -e 'alarm shift @ARGV; exec @ARGV' 60 "$@"; }
pdf() { TO "$CHROME" --headless --disable-gpu --no-pdf-header-footer --allow-file-access-from-files \
          --virtual-time-budget=${3:-3000} --print-to-pdf="$1" "$2" >/dev/null 2>&1 </dev/null; }
png() { TO "$CHROME" --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files \
          --default-background-color=00000000 --force-device-scale-factor=3 --window-size="$(px "$3"),$(px "$4")" \
          --virtual-time-budget=3000 --screenshot="$1" "$2" >/dev/null 2>&1 </dev/null; }

# job <group/name> <page.html> <query> <w-mm> <h-mm> [white]
job() {
  local name="$1" page="$2" q="$3" w="$4" h="$5"
  skip "$name" && return
  mkdir -p "print/$(dirname "$name")" "preview/$(dirname "$name")"
  pdf "print/$name.pdf" "$SRC/$page?$q&mode=print"
  [[ "$6" == white ]] && pdf "print/${name}_WHITE.pdf" "$SRC/$page?$q&mode=print&layer=white"
  png "preview/$name.png" "$SRC/$page?$q&mode=preview" "$w" "$h"
  echo "  $name"
}

# unit variants: <name> <line> <model> <extra query> <scale>
# Range (Raheel, Dec 2026): SVC-10, 15, 20, 30, 40, 50, 60, 100 kVA. 20–60 single or 3-phase; 100 is 3-phase.
# (1–7 kVA: add back with e.g. "servo-5kva servo 5 '' 1" — 1/3 kVA use scale .6)
UNITS=(
  "servo-10kva servo 10 '' 1"           "servo-15kva servo 15 '' 1"
  "servo-20kva servo 20 '' 1.2"         "servo-20kva-3phase servo 20 '&phase=3' 1.2"
  "servo-30kva servo 30 '' 1.2"         "servo-30kva-3phase servo 30 '&phase=3' 1.2"
  "servo-40kva servo 40 '' 1.2"         "servo-40kva-3phase servo 40 '&phase=3' 1.2"
  "servo-50kva servo 50 '' 1.2"         "servo-50kva-3phase servo 50 '&phase=3' 1.2"
  "servo-60kva servo 60 '' 1.2"         "servo-60kva-3phase servo 60 '&phase=3' 1.2"
  "servo-100kva-3phase servo 100 '&phase=3' 1.2"
  "solar-10kva solar 10 '' 1"           "solar-15kva solar 15 '' 1"           "solar-20kva solar 20 '' 1.2"
)

echo "Front labels — A (clear vinyl + white layer) and B (navy plate)"
for u in "${UNITS[@]}"; do
  eval "set -- $u"; n=$1 l=$2 m=$3 x=$4 s=$5
  job "front-A/$n" label.html "line=$l&model=$m$x&style=A" "$(echo "230*$s" | bc)" "$(echo "106*$s" | bc)" white
  job "front-B/$n" label.html "line=$l&model=$m$x&style=B" "$(echo "220*$s" | bc)" "$(echo "104*$s" | bc)"
done

echo "Control tags — A (ink, clear vinyl) and B (navy)"
for st in A B; do for l in servo solar; do
  job "tags-$st/$l-input"     control.html "line=$l&k=input&style=$st" 56 9
  job "tags-$st/$l-output"    control.html "line=$l&k=output&style=$st" 60 9
  job "tags-$st/$l-breaker"   control.html "line=$l&k=breaker&style=$st" 52 9
  job "tags-$st/$l-bypass"    control.html "line=$l&k=bypass&style=$st" 33 9
  job "tags-$st/$l-avr"       control.html "line=$l&k=avr&style=$st" 22 9
  job "tags-$st/$l-regulator" control.html "line=$l&k=regulator&style=$st" 41 9
  job "tags-$st/$l-mode"      control.html "line=$l&k=mode&style=$st" 66 10
done; done

echo "Door badges (white vinyl) — warranty seal + high-voltage/surge badge"
for l in servo solar; do
  job "badges/$l-warranty" warranty.html "line=$l" 50 50
  job "badges/$l-hv"       hv.html       "line=$l" 130 52
done

job "badges/cnc"     hv.html "kind=cnc" 130 52
job "badges/medical" hv.html "kind=med" 130 52

echo "Inside pieces (white vinyl) — same for A and B"
for m in 10 15 20 30 40 50 60 100; do job "inside/servo-plate-${m}kva" plate.html "line=servo&model=$m" 100 70; done
for m in 10 15 20;            do job "inside/solar-plate-${m}kva" plate.html "line=solar&model=$m" 100 70; done
job "inside/terminal-1phase"        terminal.html "line=servo&set=1p" 97.2 25
job "inside/terminal-1phase-solar"  terminal.html "line=solar&set=1p" 97.2 25
job "inside/terminal-3phase-in"     terminal.html "line=servo&set=3p-in" 97.2 25
job "inside/terminal-3phase-in-n"   terminal.html "line=servo&set=3p-in-n" 97.2 25
job "inside/terminal-3phase-out"    terminal.html "line=servo&set=3p-out" 97.2 25
job "inside/terminal-earth"         terminal.html "line=servo&set=earth" 25.2 15.8
job "inside/servo-qc-seal"          seal.html "line=servo" 40 40
job "inside/solar-qc-seal"          seal.html "line=solar" 40 40
job "inside/warning"                small.html "line=servo&item=warning" 70 42

echo "Extra badge sheets — 6 per A4, only for units sold to CNC / medical customers"
if ! skip "kits/_extras"; then
  mkdir -p kits/_extras
  for k in cnc med; do n=$([[ $k == med ]] && echo medical || echo cnc)
    pdf "kits/_extras/$n-badges.pdf"     "$SRC/kit.html?sheet=extra&kind=$k" 6000
    pdf "kits/_extras/$n-badges_CUT.pdf" "$SRC/kit.html?sheet=extra&kind=$k&cut=1" 6000
  done; echo "  kits/_extras"
fi

echo "Kits — one folder per unit"
for u in "${UNITS[@]}"; do
  eval "set -- $u"; n=$1 l=$2 m=$3 x=$4
  skip "kits/$n" && continue
  d="kits/$n"; mkdir -p "$d"; q="line=$l&model=$m$x"
  for st in A B; do
    pdf "$d/front-$st.pdf"       "$SRC/kit.html?sheet=front&style=$st&$q" 6000
    pdf "$d/front-${st}_CUT.pdf" "$SRC/kit.html?sheet=front&style=$st&$q&cut=1" 6000
  done
  pdf "$d/front-A_WHITE.pdf" "$SRC/kit.html?sheet=front&style=A&$q&layer=white" 6000
  pdf "$d/white-sheet.pdf"     "$SRC/kit.html?sheet=inside&$q" 6000
  pdf "$d/white-sheet_CUT.pdf" "$SRC/kit.html?sheet=inside&$q&cut=1" 6000
  echo "  $d"
done
