// Removes the old screen-print from the cabinet photos so stickers can be mocked up on a clean door.
// Each rect is rebuilt from its four borders (Coons patch) and the photo's own grain is added back.
// Run from web/:  node creatives/stickers/tools/clean-photos.cjs
const sharp = require("sharp");
const path = require("path");
const OUT = path.join(__dirname, "..", "assets");
const SRC = path.join(__dirname, "..", "..", "..", "public", "assets", "svc");

// [x0, y0, x1, y1] — processed in order, later rects may use earlier cleaned pixels as border
// grain source: a clean, print-free patch of each door [x, y, w, h], tiled
const GRAIN = { svc10: [560, 300, 240, 340], svc15: [400, 570, 230, 260], svc20: [330, 540, 280, 220], svc30: [300, 520, 300, 300] };
const JOBS = {
  svc10: [[290, 1295, 932, 1346], [290, 1192, 748, 1282], [290, 893, 594, 1168], [313, 509, 494, 537], [306, 720, 500, 753]],
  svc15: [[186, 872, 630, 1130], [186, 350, 354, 385], [180, 514, 364, 549]],
  svc20: [[240, 778, 640, 1004], [208, 325, 285, 353], [210, 498, 289, 525]],
  svc30: [[228, 900, 402, 1047], [228, 1051, 472, 1087], [228, 1091, 668, 1120], [200, 330, 357, 367], [542, 330, 701, 367]],
};

(async () => {
  require("fs").mkdirSync(OUT, { recursive: true });
  for (const [cab, rects] of Object.entries(JOBS)) {
    const img = sharp(path.join(SRC, cab + "-front.webp")).removeAlpha();
    const { data, info } = await img.clone().raw().toBuffer({ resolveWithObject: true });
    const low = await img.clone().blur(3).raw().toBuffer();
    const W = info.width, C = 3;
    const px = (x, y, c) => data[(y * W + x) * C + c];
    const orig = Buffer.from(data);
    const [gx, gy0, gw, gh] = GRAIN[cab];
    const grain = (x, y, c) => { const X = gx + (x % gw), Y = gy0 + (y % gh); return orig[(Y * W + X) * C + c] - low[(Y * W + X) * C + c]; };
    for (const [x0, y0, x1, y1] of rects) {
      const w = x1 - x0, h = y1 - y0, B = 4; // average a 4px band just outside each border
      const band = (fx) => { const out = []; for (let c = 0; c < C; c++) { let s = 0; for (let k = 1; k <= B; k++) s += fx(k, c); out.push(s / B); } return out; };
      const T = [], Bo = [], L = [], R = [];
      for (let x = x0; x < x1; x++) { T.push(band((k, c) => px(x, y0 - k, c))); Bo.push(band((k, c) => px(x, y1 - 1 + k, c))); }
      for (let y = y0; y < y1; y++) { L.push(band((k, c) => px(x0 - k, y, c))); R.push(band((k, c) => px(x1 - 1 + k, y, c))); }
      const TL = T[0], TR = T[w - 1], BL = Bo[0], BR = Bo[w - 1];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const u = (x - x0) / (w - 1), v = (y - y0) / (h - 1);
        for (let c = 0; c < C; c++) {
          const val = (1 - v) * T[x - x0][c] + v * Bo[x - x0][c] + (1 - u) * L[y - y0][c] + u * R[y - y0][c]
            - ((1 - u) * (1 - v) * TL[c] + u * (1 - v) * TR[c] + (1 - u) * v * BL[c] + u * v * BR[c]);
          const g = grain(x, y, c) * 0.9;
          data[(y * W + x) * C + c] = Math.max(0, Math.min(255, Math.round(val + g)));
        }
      }
    }
    await sharp(data, { raw: { width: W, height: info.height, channels: C } }).jpeg({ quality: 92 }).toFile(path.join(OUT, cab + "-clean.jpg"));
    console.log("cleaned", cab);
  }
})();
