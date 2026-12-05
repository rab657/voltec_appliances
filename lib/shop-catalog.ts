import "server-only";
import { PRODUCTS } from "./products";
import type { CartItem } from "./shop";

// Which products can be bought on the website, and at what price. The ONLY source of price
// for an order: the order API looks every line up here and ignores what the browser sent.
// Start of the experiment (Raheel, 2026-12-05): the SVC-10KVA (INV) only. Add a product id
// here (it must have a public price) to give its page Add to cart / Buy now.
// 2026-12-05: + the models the fit questionnaire can recommend (all four have public prices).
export const BUYABLE_IDS = ["vt-svc-10k-inv", "vt-svc-15k-inv", "vt-svc-10k", "vt-svc-15k"] as const;

export type ShopVersion = { label: string; note?: string; price: number };
export type ShopProduct = {
  id: string;
  name: string;
  model: string;
  image: string;
  href: string;
  versions: ShopVersion[]; // one entry with label "" when the product has no versions
};

const toUrl = (s: string) => (s.startsWith("/") || s.startsWith("http") ? s : `/${s}`);

export function shopProduct(id: string): ShopProduct | null {
  if (!(BUYABLE_IDS as readonly string[]).includes(id)) return null;
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p || p.status === "upcoming") return null;
  const priced = (p.page?.versions || []).filter((v): v is ShopVersion & { label: string } => typeof v.price === "number" && v.price > 0);
  const versions: ShopVersion[] = priced.length
    ? priced.map((v) => ({ label: v.label, note: v.note, price: v.price }))
    : p.price
      ? [{ label: "", price: p.price }]
      : [];
  if (!versions.length) return null;
  return {
    id: p.id,
    name: p.name,
    model: p.page?.h1 || p.name.split(" — ")[0],
    image: toUrl(p.image),
    href: `/products/${p.id}`,
    versions,
  };
}

/** Re-price one line from the catalogue. null = not buyable / unknown version. */
export function priceLine(id: string, version: string, qty: number): CartItem | null {
  const p = shopProduct(id);
  if (!p) return null;
  const v = p.versions.find((x) => x.label === version) ?? (p.versions.length === 1 && !version ? p.versions[0] : undefined);
  if (!v) return null;
  const q = Math.max(1, Math.min(20, Math.floor(qty) || 1));
  return { id: p.id, version: v.label, versionNote: v.note, name: p.name, model: p.model, price: v.price, qty: q, image: p.image, href: p.href };
}
