import "server-only";
import { PRODUCTS } from "./products";
import type { CatalogItem, MediaItem } from "./whatsapp-assistant-core";

// Stabilizers on sale now, from the website catalogue, with a photo WhatsApp can
// send. Used by the reply assistant and by the inbox's photo picker.

const SITE_URL = "https://voltecappliances.com";

// ── Catalogue: stabilizers on sale now, with a WhatsApp-sendable photo ──────
// WhatsApp sends only JPEG/PNG images, so public/assets/wa/ holds JPEG copies
// of the product photos (white background, ≤1200px). Add a file there when a
// product gets a new photo.
const WA_PHOTOS = new Set([
  "svc-stabilizer", "svc10-hero", "svc60-hero", "avr-a25", "avr-a50",
  "r2_voltec", "r3_voltec", "r4_voltec", "sjw50k-1", "sjw60k-1", "industrial-sjw", "svc15-solar",
  "svc15-inv-studio", "tnd30-studio", "svc30-studio", "sjw50-studio", "sjw60-studio", "sjw30-studio", "sjw100-studio", "svc20-front",
]);

// The WhatsApp photo for a product when it differs from the website image.
// SVC-15KVA: the studio shot of the real cabinet (creatives/assets/solar/svc15-inv-studio.webp),
// not the older label mockup, nor the generic small-unit photo the plain 15 kVA page uses.
// "" = send no photo: better none than the wrong unit. The 3 and 5 kVA have no photo of their own and used to
// fall back to the 1 kVA box (which also prints "99% COPPER"); Raheel 2026-12-10: "wrong image bro".
// 30 kVA, TND-30 and SJW 50/60: the studio shots the website uses (from the real cabinets).
const WA_IMAGE: Record<string, string> = {
  "vt-svc-15k-inv": "svc15-inv-studio",
  "vt-svc-15k": "svc15-inv-studio",
  "vt-svc-3k": "",
  "vt-svc-5k": "",
  // SVC-20KVA: the photo on its product page (admin upload; Raheel 2026-12-10: "why not take it from here").
  "vt-svc-20k": "svc20-front",
  "vt-svc-30k": "svc30-studio",
  "vt-svc-30k-60v": "tnd30-studio",
  "vt-ind-50k": "sjw50-studio",
  "vt-ind-60k": "sjw60-studio",
  "vt-ind-75k": "sjw75-studio",
  // 200–500 kVA are made to the load; the only photo was a cabinet labelled SJW-20KVA.
  "vt-ind-30k": "sjw30-studio",
  "vt-ind-100k": "sjw100-studio",
  "vt-ind-200k": "",
  "vt-ind-500k": "",
};

// Products whose photo is followed by a video of the unit working (MP4, H.264 +
// AAC, ≤16 MB, served from public/). SJW 60KVA: running a customer's laser-machine line.
// SVC-10KVA: the walk-around inside the cabinet (Raheel, 2026-12-03), after the brochure.
const WA_VIDEO: Record<string, string> = {
  "vt-ind-60k": "assets/industrial/sjw60k-laser.mp4",
  "vt-svc-10k": "assets/svc/svc10-walkaround.mp4",
  "vt-svc-10k-inv": "assets/svc/svc10-walkaround.mp4",
};

// Products that send their brochure instead of the website photo, page 1 first.
// SVC-10KVA and SVC-10KVA (INV): the 2-page solar brochure (creatives/brochures/solar-10kva/out, Raheel 2026-12-03).
const WA_BROCHURE: Record<string, string[]> = {
  "vt-svc-10k-inv": ["svc10-brochure-1", "svc10-brochure-2"],
  "vt-svc-10k": ["svc10-brochure-1", "svc10-brochure-2"],
};

function waPhoto(image: string | undefined): string | null {
  const base = (image || "").split("/").pop()?.replace(/\.\w+$/, "") ?? "";
  return WA_PHOTOS.has(base) ? `${SITE_URL}/assets/wa/${base}.jpg` : null;
}

export const CATALOG: CatalogItem[] = PRODUCTS.filter(
  (p) => !p.hidden && (p.tech === "SVC" || p.tech === "AVR") && (p.categoryId === "stabilizers" || p.categoryId === "industrial"),
).map((p) => {
  const spec = (label: string) => p.specs.find(([k]) => k === label)?.[1];
  const kva = Number(p.name.match(/(\d+(?:\.\d+)?)\s*kVA/i)?.[1] ?? NaN);
  return {
    key: p.id,
    name: p.name,
    kva: Number.isFinite(kva) ? kva : null,
    kind: p.categoryId === "industrial" ? "industrial" : p.tech === "AVR" ? "avr" : "servo",
    phase: p.categoryId === "industrial" ? "three" : "single",
    facts: [p.tagline, spec("Capacity"), spec("Input range") && `Input: ${spec("Input range")}`].filter(Boolean).join(" · "),
    image: WA_BROCHURE[p.id] ? `${SITE_URL}/assets/wa/${WA_BROCHURE[p.id][0]}.jpg` : waPhoto(WA_IMAGE[p.id] ?? p.image),
    moreImages: WA_BROCHURE[p.id]?.slice(1).map((b) => `${SITE_URL}/assets/wa/${b}.jpg`),
    video: WA_VIDEO[p.id] ? `${SITE_URL}/${WA_VIDEO[p.id]}` : undefined,
    lowVoltage: /60v/i.test(p.id),
  };
});

// Pictures the AI may send besides product photos (Raheel 2026-12-03: "our WhatsApp AI
// agent is ready with all the material like brochures, images"). From the approved
// solar-installer set (creatives/out/solar/render4-size, render5-real), the SVC-10KVA
// inside card (creatives/out/social/svc10-system-inside) + top view, and the installer
// Reel (creatives/video/installer-reel, re-encoded to 720p so it fits WhatsApp's 16 MB).
// The explainer illustrations (render1–3) stay ad-only.
const wa = (f: string) => `${SITE_URL}/assets/wa/${f}`;
export const MEDIA: MediaItem[] = [
  {
    key: "solar-size-card",
    when: "card: inverter up to 6 kW → SVC-10KVA, 6–10 kW → SVC-15KVA, bigger → WhatsApp. Send when a solar installer or customer asks which size fits which inverter, or asks for sizes for their customers.",
    image: wa("solar-size-card.jpg"),
  },
  {
    key: "solar-install-proof",
    when: "real photos of a Lahore install: grid 267V in, stabilizer gave 224V, the hybrid inverter got 223V. Send when they ask for proof, a real installation or whether it really works with an inverter.",
    image: wa("solar-install-proof.jpg"),
  },
  {
    key: "svc10-inside",
    when: "the inside of the SVC-10KVA: our own control kit (\"Ye hamara system hai andar\") and a top view. Send when they ask what is inside, about build quality, or to see it from inside.",
    image: wa("svc10-system-inside.jpg"),
    moreImages: [wa("svc10-top-view.jpg")],
  },
  {
    key: "installer-video",
    when: "38-second video for solar installers: inverter tripping without a stabilizer, where it goes, inside, input 109–282V → steady output, a real install, sizes. Send when a solar installer asks for a video and the SVC-10KVA video has already been sent.",
    video: wa("voltec-installer-reel.mp4"),
  },
  // EVE cells. Raheel, 2026-12-14: "Include all these movies in the WhatsApp message we send":
  // the first cells answer goes out with three of his own videos, all together first, then the
  // reply as its own message ("we send all videos collectively… with a fixed message"): a cell's QR code checked on EVE's site (EVE Power, LiFePO4, 100Ah), a carton
  // opened, and two cells with the copper busbars and nut bolts that come with them.
  // Re-encoded 720p H.264 from ~/Downloads/Testing Docs (video_1, video_2, IMG_9159).
  {
    key: "eve-cells",
    when: "the cells set: 3 photos (studio, real cells with QR codes, a carton of 8) and 3 videos (QR code checked on EVE's site, a carton opened, two cells with busbars and nut bolts). Send with the FIRST cells answer, once per chat.",
    image: wa("eve-cell-2.jpg"),
    moreImages: [wa("eve-cell-3.jpg"), wa("eve-cell-4.jpg")],
    video: `${SITE_URL}/assets/cells/eve-qr-check.mp4`,
    moreVideos: [`${SITE_URL}/assets/cells/eve-cells-unboxing.mp4`, `${SITE_URL}/assets/cells/eve-cells-busbar.mp4`],
    videosFirst: true,
  },
  {
    key: "eve-cells-photos",
    when: "EVE LF100LA cell photos: a studio photo, real cells with their QR codes, and a carton of 8. Send when they ask for pictures of the cells after the videos.",
    image: wa("eve-cell-2.jpg"),
    moreImages: [wa("eve-cell-3.jpg"), wa("eve-cell-4.jpg")],
  },
  {
    key: "eve-cells-test-video",
    when: "video: our EVE cells tested one by one on an internal-resistance / voltage meter. Send when they ask for a test video or more proof, after the eve-cells videos.",
    video: `${SITE_URL}/assets/cells/cell-video-2.mp4`,
  },
  // The installer pack (Raheel, 2026-12-09: "for installers → send them the product catalogue and prices pdf.
  // that's the easiest way to build rapport"). Both PDFs live in private storage, bucket whatsapp-media.
  {
    key: "installer-pack",
    when: "two PDFs: our product catalogue and the installer / dealer price list. ONLY for someone who has said they are a solar installer, a dealer, a reseller or a solar company. Send it once, early: with your first proper answer after they say so, or when they ask for a catalogue, brochure, rate list or price list. Never to an end user (an end user who asks for a catalogue gets the product photo or brochure instead).",
    documents: [
      { file: "docs/voltec-catalogue.pdf", filename: "Voltec Servo Stabilizers - Catalogue.pdf" },
      { file: "docs/voltec-installer-price-list.pdf", filename: "Voltec Installer Price List.pdf" },
    ],
    label: "Price list sent",
  },
  // For partners who already have the price list (it went out with the partner_price_list template,
  // or earlier in the chat) and now ask for the catalogue: the catalogue alone, not the price list again.
  {
    key: "catalogue-pdf",
    when: "one PDF: our product catalogue. For an installer, dealer or solar company who already got the price list (a line above says the price list was sent) and asks for the catalogue, e.g. taps \"Catalogue bhej dein\". If they have neither yet, use installer-pack instead.",
    documents: [{ file: "docs/voltec-catalogue.pdf", filename: "Voltec Servo Stabilizers - Catalogue.pdf" }],
  },
  // SJW9 Series brochure (Raheel, 2027-01-01: "Include SJW9 series on whatsapp → do send the brochure to the customer
  // as well = super important. message (short) + brochure"). Private storage, bucket whatsapp-media.
  {
    key: "sjw9-brochure",
    when: "one PDF: the SJW9 Series brochure (3-phase servo stabilizers 50–100 kVA: specs, coils, protections, photos). Send with your FIRST reply to anyone asking about SJW9, a 3-phase / three phase stabilizer, 50–100 kVA, a factory, CNC, laser or printing-press machine, or who came from an SJW9 / factory ad. SJW9 is for factory owners and machine users, NOT for installers or dealers (never part of installer-pack). Send it once per chat.",
    documents: [{ file: "docs/voltec-sjw9-brochure.pdf", filename: "Voltec SJW9 Series - 3 Phase Servo Stabilizer.pdf" }],
  },
  // NEXcell ready lithium batteries, distributed by Voltec (Raheel, 2027-01-02: "do you have the pictures +
  // brochures to share with them?"). Real 48V photos (April 2026) + the brochures; the 12V brochure is the
  // 3-year-warranty version (Raheel: "12V = 3 years warranty"). PDFs in private storage, bucket whatsapp-media.
  {
    key: "nexcell-48v",
    when: "NEXcell 48V 5 kWh READY lithium battery: 3 real photos (front with LCD, ports and terminals, face) + the 48V brochure PDF. Send with your FIRST answer about the 48V / 5 kWh battery (incl. the 48V battery ad), once per chat. Never for cells buyers.",
    image: wa("nexcell-48v-1.jpg"),
    moreImages: [wa("nexcell-48v-2.jpg"), wa("nexcell-48v-3.jpg")],
    documents: [{ file: "docs/nexcell-48v-brochure.pdf", filename: "NEXcell 48V 5kWh Lithium Battery - Voltec.pdf" }],
  },
  {
    key: "nexcell-12v",
    when: "NEXcell 12V 100Ah READY lithium battery: the brochure page + the 12V brochure PDF. Send with your FIRST answer about the 12V battery, once per chat. Never for cells buyers.",
    image: wa("nexcell-12v-brochure.jpg"),
    documents: [{ file: "docs/nexcell-12v-brochure.pdf", filename: "NEXcell 12V 100Ah Lithium Battery - Voltec.pdf" }],
  },
  // Raheel's business card (2026-12-14: "this is my business card in case anyone asks").
  {
    key: "business-card",
    when: "Raheel's business card: Voltec Appliances, his name, WhatsApp, showroom landline, website, Lahore address. Send ONLY when they ask for a visiting card, business card, contact card or company details.",
    image: wa("raheel-business-card.jpg"),
  },
  {
    key: "eve-cells-stock-video",
    when: "video: cartons of EVE cells in stock in the warehouse. Send when they ask about stock or quantity for a big order, after the test video.",
    video: `${SITE_URL}/assets/cells/cell-video-1.mp4`,
  },
];

/** Products that have a sendable photo, for the inbox picker. */
export function productPhotos(): Array<{ key: string; name: string; url: string }> {
  return CATALOG.filter((c) => c.image).map((c) => ({ key: c.key, name: c.name, url: c.image as string }));
}
