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
}): string {
  const lines = o.items.map((i) => `• ${i.qty} × ${i.model}${i.version ? ` (${i.version})` : ""} — ${fmtRs(i.price * i.qty)}`);
  const where = o.method === "pickup" ? "Showroom pickup, Lahore" : `Delivery to ${o.city}`;
  return [
    `Hi Voltec! I placed order ${o.ref} on your website.`,
    "",
    ...lines,
    `Total: ${fmtRs(o.total)}`,
    where,
    "",
    "Please confirm and I'll send the bank transfer receipt here.",
    `(Ref: web-order ${o.ref})`,
  ].join("\n");
}

/**
 * The product shown when the cart is empty (checkout, /cart, drawer). Display only: the order
 * API prices from lib/shop-catalog.ts. Keep in step with vt-svc-10k-inv in lib/products.ts.
 */
export const FEATURED = {
  id: "vt-svc-10k-inv",
  name: "SVC-10KVA (INV) — Servo Stabilizer for Solar Inverter",
  model: "SVC-10KVA (INV)",
  line: "Servo motor stabilizer for solar inverters up to 6 kW",
  image: "/assets/solar/svc10-solar-studio.jpg",
  href: "/products/vt-svc-10k-inv",
  versions: [
    { label: "Above 140V", note: "140–300V version", price: 90000 },
    { label: "Drops to 100V", note: "100–300V version", price: 95000 },
  ],
} as const;
