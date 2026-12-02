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
  "r2_voltec", "r3_voltec", "r4_voltec", "sjw50k-1", "industrial-sjw",
]);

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
    image: waPhoto(p.image),
    lowVoltage: /60v/i.test(p.id),
  };
});

/** Products that have a sendable photo, for the inbox picker. */
export function productPhotos(): Array<{ key: string; name: string; url: string }> {
  return CATALOG.filter((c) => c.image).map((c) => ({ key: c.key, name: c.name, url: c.image as string }));
}
