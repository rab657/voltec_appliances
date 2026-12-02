# Voltec stabilizer stickers

These stickers replace the screen print on the metal cabinet. The front label comes in two styles. Both carry the same content: Voltec logo, model (SVC-10KVA), "Servo Motor Stabilizer", output and phase, and the website. The bottom band is red with **www.voltecappliances.com** on servo units, and amber with **Specially Designed for Solar Inverters** on solar units (the website sits just above it).

Two door badges go on every unit as separate stickers: the **1-year warranty seal** and the **"Works on high voltage · Protects from surges"** badge. Both carry www.voltecappliances.com.

| Style | Look | Material |
|---|---|---|
| **A · Printed** | Navy ink straight on the cabinet, like factory print | **Clear** vinyl + **white ink under the logo and the band** |
| **B · Navy plate** | White type on a navy plate, red band (amber for solar) | White vinyl |

## Samples first

Send the printer **`printer-samples.zip`**. It holds a one-page brief (`00_READ-ME_printer-brief.pdf`) and a small numbered set: the 10 kVA servo kit in both styles, the solar front labels, and the CNC and medical badges. Approve the samples before ordering the full run.

## Range

SVC-10, 15, 20, 30, 40, 50, 60 and 100 kVA. The 20–60 kVA models each have a single-phase kit and a 3-phase kit; 100 kVA is 3-phase only. Solar edition: 10, 15 and 20 kVA.

## What to send the printer (full run)

One folder per unit in `kits/`. Each holds full A4-landscape gang sheets; a sheet becomes A3 if the pieces don't fit.

| File | Material | Contents |
|---|---|---|
| `front-A.pdf` | clear vinyl | Front label A + control tags (ink only) |
| `front-A_WHITE.pdf` | — | **White-ink layer** for front-A: black = print white here (logo, band) |
| `front-B.pdf` | white vinyl | Front label B + control tags (navy) |
| `white-sheet.pdf` | white vinyl | Door badges (warranty seal, high-voltage badge) + rating plate, terminal strip(s), earth, QC seal, safety label |
| `*_CUT.pdf` | — | Kiss-cut lines (0.2 mm magenta). Same positions as the artwork |

Each unit needs **one front sheet (A or B) and one white sheet**.

Two optional door badges are **not** in the unit kits: **CNC machines** and **Sensitive medical equipment**. Apply them only to units sold to those customers. They print six to an A4 sheet in `kits/_extras/`.

Single stickers are in `print/`, at exact size with 3 mm bleed, for printers who don't gang. Previews are in `preview/`.

**Finish:** matte laminate on everything except the clear front-A sheet (gloss or matte clear laminate, as the printer advises). Use permanent acrylic adhesive. The files are RGB, so ask for a printed proof and check the navy **#16265F**, red **#A82C28** and amber **#F2B713**.

## Sizes

| Piece | Size (mm) |
|---|---|
| Front A (cut size, 5 mm clear edge) | 230 × 106 (10–15 kVA) · 276 × 127 (20–100 kVA) |
| Front B | 220 × 104 (10–15 kVA) · 264 × 125 (20–100 kVA) |
| Control tags | 9 mm tall (input 56, output 60, breaker 52, bypass 33, AVR 22, regulator 41) · AVR/BYPASS mode 66 × 10 |
| Rating plate | 100 × 70 |
| Terminal strip | 97.2 × 25 (24 mm per screw) · earth 25.2 × 15.8 |
| Warranty seal (door) | Ø 50 |
| High-voltage badge (door) | 130 × 52 |
| CNC machines badge (door, CNC orders only) | 130 × 52 |
| Sensitive medical equipment badge (door, medical orders only) | 130 × 52 |
| QC seal (inside) | Ø 40 |
| Safety label | 70 × 42 |

## Check before the first print run

- **No input range on the front.** The rating plate has a write-in field for it, so fill it in per unit.
- **Terminal pitch:** the strips assume 24 mm between screws. Measure the real block. 1-phase order is INPUT L N | OUTPUT N L, copied from the old sheet.
- **3-phase order:** INPUT L1 L2 L3 N and OUTPUT N L1 L2 L3. An N-first input strip is in `print/inside/terminal-3phase-in-n.pdf`.
- **Colour code:** L/L1 red, L2 yellow, L3 blue, N black, earth green. This matches the red/black wires inside the cabinets.
- **WhatsApp number on the rating plate:** +92 321 1644447. Count the digits on the proof.

## Mockups and editing

- `src/mockup.html` opens in a browser. It shows A or B, with the warranty seal and high-voltage badge, on four real cabinet photos, with the old print removed and the stickers following the door's perspective and light. Drag the label to try positions. Cabinet widths are estimates.
- `tools/clean-photos.cjs` builds the clean cabinet photos in `assets/`. Run it from `web/`.
- Every sticker is an HTML page in `src/` sized in millimetres. Edit it, then run `./render.sh` (or `./render.sh front-A` for one group) to rebuild the PDFs.
