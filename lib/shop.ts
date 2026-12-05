// Website shop (Raheel, 2026-12-05: "customer lands on the 10kva SVC page → Add to Cart →
// their information → shipping → bank transfer → receipt on WhatsApp").
// Client-safe: no server imports, no lib/products. Prices here are only what the page showed;
// the order API re-derives every price from lib/shop-catalog.ts on the server.

export type CartItem = {
  /** Product id from lib/products.ts, e.g. "vt-svc-10k-inv". */
  id: string;
  /** Version label as shown on the product page, e.g. "Above 140V". "" when the product has none. */
  version: string;
  /** Short version detail, e.g. "140–300V version". */
  versionNote?: string;
  name: string;
  /** Model as printed on the cabinet, e.g. "SVC-10KVA (INV)". */
  model: string;
  price: number;
  qty: number;
  image: string;
  href: string;
};

export type DeliveryMethod = "delivery" | "pickup";

export const MAX_QTY = 20;
export const SHOP_CURRENCY = "PKR";

export const fmtRs = (n: number) => "Rs " + Math.round(n).toLocaleString("en-PK");

export const lineKey = (i: Pick<CartItem, "id" | "version">) => `${i.id}::${i.version}`;

export const cartTotal = (items: CartItem[]) => items.reduce((s, i) => s + i.price * i.qty, 0);
export const cartCount = (items: CartItem[]) => items.reduce((s, i) => s + i.qty, 0);

/** Meta Pixel `contents` for a set of lines. */
export const pixelContents = (items: CartItem[]) =>
  items.map((i) => ({ id: i.id, quantity: i.qty, item_price: i.price }));

/**
 * Order number shown to the customer and written into their WhatsApp message.
 * Made in the browser so WhatsApp can open in the same tap as "Place order" (a window opened
 * after an await is blocked as a popup). The server checks the shape and that it is new.
 */
export function newOrderRef(): string {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I: read out over the phone
  let s = "";
  const bytes = new Uint8Array(6);
  try {
    crypto.getRandomValues(bytes);
  } catch {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  for (const b of bytes) s += a[b % a.length];
  return `VLT-${s}`;
}
export const ORDER_REF_RE = /^VLT-[A-HJ-NP-Z2-9]{6}$/;

/** Pakistani mobile → 923xxxxxxxxx; anything else with 10–15 digits is kept as digits. */
export function normalisePhone(raw: string): string | null {
  let d = (raw || "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("00")) d = d.slice(2);
  if (/^03\d{9}$/.test(d)) return "92" + d.slice(1);
  if (/^3\d{9}$/.test(d)) return "92" + d;
  if (/^923\d{9}$/.test(d)) return d;
  if (/^\d{10,15}$/.test(d) && !d.startsWith("0")) return d;
  return null;
}

export const isLahore = (city: string) => /^\s*lahore\b/i.test(city || "");

/** Cities offered in the city box (free text is fine too). */
export const PK_CITIES = [
  "Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Gujranwala", "Sialkot",
  "Peshawar", "Quetta", "Hyderabad", "Bahawalpur", "Sargodha", "Sahiwal", "Sheikhupura", "Gujrat",
  "Rahim Yar Khan", "Jhelum", "Okara", "Kasur", "Muridke", "Abbottabad", "Mardan", "Dera Ghazi Khan",
  "Sukkur", "Larkana", "Mirpur (AJK)", "Muzaffarabad", "Gilgit", "Skardu",
];

/** How delivery works, in one line, for the city they typed. */
export function deliveryLine(method: DeliveryMethod, city: string): string {
  if (method === "pickup") return "Free — collect from our showroom at Abid Market, Lahore";
  if (!city.trim()) return "Lahore: our own team · other cities: cargo";
  if (isLahore(city)) return "Our own team delivers in Lahore — charge confirmed on WhatsApp";
  return `Cargo to ${city.trim()} — you pay the cargo company when it arrives`;
}

/** The WhatsApp message the customer sends right after placing the order. */
export function orderWhatsAppText(o: {
  ref: string;
  items: Pick<CartItem, "model" | "version" | "qty" | "price">[];
  total: number;
  name: string;
  city: string;
  method: DeliveryMethod;
  qualify?: Qualify | null;
}): string {
  const lines = o.items.map((i) => `• ${i.qty} × ${i.model}${i.version ? ` (${i.version})` : ""} — ${fmtRs(i.price * i.qty)}`);
  const where = o.method === "pickup" ? "Showroom pickup, Lahore" : `Delivery to ${o.city}`;
  return [
    `Hi Voltec! I placed order ${o.ref} on your website.`,
    "",
    ...lines,
    `Total: ${fmtRs(o.total)}`,
    where,
    ...(o.qualify ? [`For: ${USE_LABEL[o.qualify.use]} · ${SIZE_LABEL[o.qualify.size]} · lowest voltage ${LOW_LABEL[o.qualify.low]}`] : []),
    "",
    "Please confirm and I'll send the bank transfer receipt here.",
    `(Ref: web-order ${o.ref})`,
  ].join("\n");
}

// ---------- Fit questionnaire (Raheel, 2026-12-05: "qualifying form… kis liay lagana hai? input
// voltage? city — so we get qualified leads only"). Display data only: the order API prices
// every line from lib/shop-catalog.ts. Keep in step with lib/products.ts.

export type FitModel = {
  id: string;
  name: string;
  model: string;
  line: string;
  image: string;
  href: string;
  versions: readonly { label: string; note: string; price: number }[];
};
const V = (a: number, b: number) =>
  [
    { label: "Above 140V", note: "140–300V version", price: a },
    { label: "Drops to 100V", note: "100–300V version", price: b },
  ] as const;
export const FIT_MODELS: Record<string, FitModel> = {
  "vt-svc-10k-inv": { id: "vt-svc-10k-inv", name: "SVC-10KVA (INV) — Servo Stabilizer for Solar Inverter", model: "SVC-10KVA (INV)", line: "Servo motor stabilizer for solar inverters up to 6 kW", image: "/assets/solar/svc10-solar-studio.jpg", href: "/products/vt-svc-10k-inv", versions: V(90000, 95000) },
  "vt-svc-15k-inv": { id: "vt-svc-15k-inv", name: "SVC-15KVA (INV) — Servo Stabilizer for Solar Inverter", model: "SVC-15KVA (INV)", line: "Servo motor stabilizer for solar inverters from 6 to 10 kW", image: "/assets/cards/svc15-inv-studio.webp", href: "/products/vt-svc-15k-inv", versions: V(95000, 120000) },
  "vt-svc-10k": { id: "vt-svc-10k", name: "SVC-10KVA — Servo Motor Stabilizer", model: "SVC-10KVA", line: "Servo motor stabilizer for loads up to 6 kW", image: "/assets/svc/svc10-front.webp", href: "/products/vt-svc-10k", versions: V(90000, 95000) },
  "vt-svc-15k": { id: "vt-svc-15k", name: "SVC-15KVA — Servo Motor Stabilizer", model: "SVC-15KVA", line: "Servo motor stabilizer for loads from 6 to 10 kW", image: "/assets/cards/svc15-studio.webp", href: "/products/vt-svc-15k", versions: V(95000, 120000) },
};

export type FitUse = "solar" | "home" | "shop" | "factory";
export type FitSize = "s" | "m" | "l" | "unsure"; // ≤6 kW · 6–10 kW · >10 kW
export type FitLow = "above140" | "below140" | "unsure";
export type Qualify = { use: FitUse; size: FitSize; low: FitLow; city: string; at?: number };

export const USE_LABEL: Record<FitUse, string> = { solar: "Solar inverter", home: "Ghar", shop: "Dukaan / office", factory: "Factory / machine" };
export const SIZE_LABEL: Record<FitSize, string> = { s: "6 kW tak", m: "6–10 kW", l: "10 kW se zyada", unsure: "Pata nahi" };
export const LOW_LABEL: Record<FitLow, string> = { above140: "140V se upar rehta hai", below140: "140V se neeche (100V tak) jata hai", unsure: "Pata nahi" };

export type Fit =
  | { kind: "model"; model: FitModel; version: FitModel["versions"][number]; why: string }
  | { kind: "whatsapp"; why: string };

/** Same sizing as the WhatsApp AI: by kW; servo by size; under 140V → the 100V version. */
export function recommend(q: Qualify): Fit {
  if (q.use === "factory") return { kind: "whatsapp", why: "Factory aur machines ke liye load aur phase dekh kar sahi model batate hain (3-phase bhi available)." };
  if (q.size === "l") return { kind: "whatsapp", why: "10 kW se bare load ke liye hum aap ka load dekh kar model aur price batate hain." };
  if (q.size === "unsure") return { kind: "whatsapp", why: q.use === "solar" ? "Inverter ka kW batayein (inverter par likha hota hai) — hum foran sahi model bata dein gay." : "Apna load batayein — hum foran sahi size bata dein gay." };
  const id = q.use === "solar" ? (q.size === "s" ? "vt-svc-10k-inv" : "vt-svc-15k-inv") : q.size === "s" ? "vt-svc-10k" : "vt-svc-15k";
  const model = FIT_MODELS[id];
  const version = q.low === "below140" ? model.versions[1] : model.versions[0];
  const what = q.use === "solar" ? `${SIZE_LABEL[q.size]} ke solar inverter` : `${SIZE_LABEL[q.size]} load`;
  const volt = q.low === "below140" ? "voltage 140V se neeche jata hai, is liye 100–300V version" : q.low === "unsure" ? "140–300V version (aksar gharon ke liye kaafi; voltage 140V se neeche jaye to 100V version lein)" : "140–300V version";
  return { kind: "model", model, version, why: `${what} ke liye ${model.model}; ${volt}.` };
}

export function qualifyLine(q: Qualify): string {
  return `${USE_LABEL[q.use]} · ${SIZE_LABEL[q.size]} · lowest voltage: ${LOW_LABEL[q.low]} · ${q.city}`;
}

/** The product shown when the cart is empty (checkout, /cart, drawer). */
export const FEATURED = FIT_MODELS["vt-svc-10k-inv"];

/** Keep only valid questionnaire answers (server side: never trust the browser's shape). */
export function cleanQualify(x: unknown): Qualify | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const use = ["solar", "home", "shop", "factory"].includes(String(o.use)) ? (o.use as FitUse) : null;
  const size = ["s", "m", "l", "unsure"].includes(String(o.size)) ? (o.size as FitSize) : null;
  const low = ["above140", "below140", "unsure"].includes(String(o.low)) ? (o.low as FitLow) : null;
  const city = String(o.city ?? "").trim().slice(0, 60);
  return use && size && low && city ? { use, size, low, city, at: Number(o.at) || undefined } : null;
}
