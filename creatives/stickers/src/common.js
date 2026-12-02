// Shared data + drawing helpers for the Voltec sticker set.
// Every page reads ?line=servo|solar&model=10&mode=print|preview from its URL.

const Q = new URLSearchParams(location.search);
const LINE = Q.get("line") || "servo";
const MODEL = Q.get("model") || "10";
const MODE = Q.get("mode") || "preview"; // print = 3 mm bleed, square page · preview = cut shape only
const BLEED = 3; // mm

// Specs come from lib/products.ts (website source of truth, Dec 2026).
const MODELS = {
  "1":  { kva: "1",  code: "SVC-1KVA",  phase: "single", size: "compact" },
  "3":  { kva: "3",  code: "SVC-3KVA",  phase: "single", size: "compact" },
  "5":  { kva: "5",  code: "SVC-5KVA",  phase: "single", size: "floor" },
  "7":  { kva: "7",  code: "SVC-7KVA",  phase: "single", size: "floor" },
  "10": { kva: "10", code: "SVC-10KVA", phase: "single", size: "floor", inverter: "6–8" },
  "15": { kva: "15", code: "SVC-15KVA", phase: "single", size: "floor", inverter: "10" },
  "20": { kva: "20", code: "SVC-20KVA", phase: "either", size: "floor", inverter: "15" },
  "30": { kva: "30", code: "SVC-30KVA", phase: "either", size: "floor" },
  "40": { kva: "40", code: "SVC-40KVA", phase: "either", size: "floor" },
  "50": { kva: "50", code: "SVC-50KVA", phase: "either", size: "floor" },
  "60": { kva: "60", code: "SVC-60KVA", phase: "either", size: "floor" },
  "100": { kva: "100", code: "SVC-100KVA", phase: "three", size: "floor" },
};
const M = MODELS[MODEL] || MODELS["10"];

const CONTACT = {
  web: "voltecappliances.com",
  wa: "0321 1644447",          // 11 digits — count them before any print run
  waIntl: "+92 321 1644447",
  address: "Abid Market, 8/26 Temple Rd, Lahore",
};

// The Voltec globe badge, redrawn as vector from logo-original.png.
// Inline (not <img>) so the arc text uses the page's embedded font.
function badge(size) {
  const id = "b" + Math.random().toString(36).slice(2, 7);
  return `<svg class="badge" viewBox="0 0 730 730" style="width:${size};height:${size}" aria-label="Voltec">
  <defs>
    <clipPath id="${id}c"><circle cx="365" cy="365" r="365"/></clipPath>
    <clipPath id="${id}g"><circle cx="365" cy="322" r="168"/></clipPath>
    <path id="${id}a" d="M 148,330 A 200 200 0 0 1 548,330"/>
  </defs>
  <circle cx="365" cy="365" r="365" fill="#A82C28"/>
  <g clip-path="url(#${id}c)" fill="#FFFFFF">
    <rect x="0" y="470" width="730" height="115"/>
    <polygon points="115,470 615,470 365,844"/>
  </g>
  <polygon points="262,470 468,470 365,625" fill="#A82C28"/>
  <circle cx="365" cy="322" r="172" fill="#FFFFFF"/>
  <circle cx="365" cy="322" r="166" fill="#D3E8F2"/>
  <g clip-path="url(#${id}g)" fill="none" stroke="#FFFFFF" stroke-width="7">
    <line x1="365" y1="140" x2="365" y2="505"/>
    <ellipse cx="365" cy="322" rx="46" ry="172"/>
    <ellipse cx="365" cy="322" rx="96" ry="172"/>
    <ellipse cx="365" cy="322" rx="140" ry="172"/>
    <line x1="180" y1="322" x2="550" y2="322"/>
    <path d="M 190,270 Q 365,246 540,270"/>
    <path d="M 215,212 Q 365,186 515,212"/>
    <path d="M 190,374 Q 365,398 540,374"/>
    <path d="M 215,432 Q 365,458 515,432"/>
  </g>
  <text font-family="'Libre Caslon Text',serif" font-weight="700" font-size="110" fill="#FFFFFF" letter-spacing="2"><textPath href="#${id}a" startOffset="50%" text-anchor="middle">VOLTEC.</textPath></text>
</svg>`;
}

// Badge + wordmark. tone: "light" (white type, for navy) | "dark" (navy type, for white)
function lockup(h, tone = "light") {
  return `<div class="lockup ${tone}" style="--h:${h}mm">${badge(h + "mm")}
    <div class="wm"><b>VOLTEC</b><span>APPLIANCES</span></div></div>`;
}

// 24px line icons, stroke = currentColor
const ICON = {
  steady: '<path d="M2.5 12c1.6-5.5 3.6-5.5 5.2 0s3.6 5.5 5.2 0"/><path d="M12.9 12h8.6"/>',
  copper: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v4.9M12 15.6v4.9M3.5 12h4.9M15.6 12h4.9M6 6l3.4 3.4M14.6 14.6 18 18M18 6l-3.4 3.4M9.4 14.6 6 18"/>',
  shield: '<path d="M12 2.8 19.5 6v5.4c0 4.6-3.1 8.3-7.5 9.8-4.4-1.5-7.5-5.2-7.5-9.8V6z"/><path d="m8.6 12 2.4 2.4 4.6-4.8"/>',
  warranty: '<circle cx="12" cy="9.2" r="6.2"/><path d="m8.4 14.3-1.6 7 5.2-2.6 5.2 2.6-1.6-7"/><path d="m9.6 9.3 1.7 1.7 3.2-3.3"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>',
  inverter: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M7.5 9.2c1-2.6 2.1-2.6 3.1 0s2.1 2.6 3.1 0"/><path d="M7.5 15.2h9"/><circle cx="16.4" cy="9" r=".6" fill="currentColor"/>',
  pylon: '<path d="M8 21.5 12 2.5l4 19"/><path d="M5.5 7.5h13M6.8 12.5h10.4M9.2 7.5l5.4 5M14.8 7.5l-5.4 5M8.6 17l6.8-4.5M15.4 17l-6.8-4.5"/>',
  home: '<path d="M3.5 11 12 3.8l8.5 7.2"/><path d="M5.8 9.4v11h12.4v-11"/><path d="M10 20.4v-5.6h4v5.6"/>',
  bolt: '<path d="M13.2 2.5 4.8 13.6h6.4l-1 7.9 8.4-11.1h-6.4z"/>',
  wa: '<path d="M3.6 20.4 5 15.6A8.4 8.4 0 1 1 8.4 19z"/><path d="M9 8.3c.3-.6.6-.6.9-.6h.5c.2 0 .4 0 .6.4l.8 1.9c.1.2.1.4 0 .6l-.6.8c-.1.2-.2.3 0 .6.5.9 1.4 1.8 2.4 2.3.3.1.4.1.6-.1l.8-.9c.2-.2.4-.2.6-.1l1.8.9c.2.1.4.2.4.4 0 .5-.2 1.3-.8 1.7-.6.5-1.6.6-2.6.2-1.5-.5-3.4-1.9-4.5-3.6-.9-1.3-1.2-2.5-.6-3.6z" fill="currentColor" stroke="none"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
  arrow: '<path d="M3 12h17M14 6l6 6-6 6"/>',
  earth: '<path d="M12 3v8M5 11h14M7.5 15h9M10 19h4"/>',
};
function icon(name, size, sw = 1.7) {
  return `<svg class="ico" viewBox="0 0 24 24" style="width:${size};height:${size}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;
}

// Page setup: in print mode the page carries a 3 mm bleed on every side;
// in preview mode the page is exactly the cut shape (transparent outside it).
function setupPage(wmm, hmm, opts = {}) {
  const scale = opts.scale || 1;
  const W = wmm * scale, H = hmm * scale;
  const b = MODE === "print" ? BLEED : 0;
  const css = `
    @page { size: ${W + 2 * b}mm ${H + 2 * b}mm; margin: 0 }
    html, body { margin: 0; width: ${W + 2 * b}mm; height: ${H + 2 * b}mm; overflow: hidden; background: transparent }
    .page { position: relative; width: ${W + 2 * b}mm; height: ${H + 2 * b}mm; }
    .label { position: absolute; left: ${b}mm; top: ${b}mm; width: ${wmm}mm; height: ${hmm}mm;
             transform: scale(${scale}); transform-origin: 0 0; }
  `;
  const st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);
  document.documentElement.classList.add("mode-" + MODE, "line-" + LINE, "size-" + M.size);
}

function fill(sel, html) {
  document.querySelectorAll(sel).forEach((el) => (el.innerHTML = html));
}
