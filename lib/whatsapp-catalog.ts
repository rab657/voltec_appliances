import "server-only";
import { PRODUCTS } from "./products";
import type { CatalogItem } from "./whatsapp-assistant-core";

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
]);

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
    image: WA_BROCHURE[p.id] ? `${SITE_URL}/assets/wa/${WA_BROCHURE[p.id][0]}.jpg` : waPhoto(p.image),
    moreImages: WA_BROCHURE[p.id]?.slice(1).map((b) => `${SITE_URL}/assets/wa/${b}.jpg`),
    video: WA_VIDEO[p.id] ? `${SITE_URL}/${WA_VIDEO[p.id]}` : undefined,
    lowVoltage: /60v/i.test(p.id),
  };
});

/** Products that have a sendable photo, for the inbox picker. */
export function productPhotos(): Array<{ key: string; name: string; url: string }> {
  return CATALOG.filter((c) => c.image).map((c) => ({ key: c.key, name: c.name, url: c.image as string }));
}
