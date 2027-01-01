import { getMediaMap, resolveProducts } from "@/lib/product-media";
import { isProductInHiddenFamily } from "@/lib/showcase-data";
import { absUrl } from "@/lib/site";
import type { Product } from "@/lib/types";

// Product feed for ChatGPT (Business Hub → Products), in OpenAI's file-upload format:
// https://developers.openai.com/commerce/specs/file-upload/products — one JSON object per
// line. Built from the live catalogue so prices never drift from the product pages.
// Only visible products that have a public price (Raheel, 2026-12-04: "all prices can go
// public"). No checkout: buyers order on WhatsApp, so is_eligible_checkout is false.
// OpenAI asks for JPEG or PNG; most site photos are WebP, so the feed has its own JPEGs
// (public/assets/feed/<id>.jpg, 1200 px). Add a file here when a new product gets a price.
const FEED_IMAGES = new Set([
  "vt-svc-1k",
  "vt-svc-10k",
  "vt-svc-10k-inv",
  "vt-svc-15k",
  "vt-svc-15k-inv",
  "vt-svc-30k-60v",
  "vt-avr-a100-r2",
  "vt-avr-a100-r3",
  "vt-avr-a100-r4",
  "vt-ind-30k",
  "vt-ind-50k",
  "vt-ind-60k",
  "vt-ind-75k",
  "vt-ind-100k",
  "vt-eve-lf100",
]);

// Descriptions in Raheel's order (2026-12-04): quality and high-quality parts → protections
// (high/low cut-off, surge, bypass) → coil → excellent customer service. Only features the
// model's own specs list: a dedicated surge protector or bypass switch is NOT claimed unless
// the spec says so (bypass: SJW 50 kVA only). Prices are appended from the catalogue.
// Trust (Raheel 2026-12-04): government and defence work, then local industry, now all of Pakistan.
const TRUST =
  "Trusted by government and defence institutions and Pakistani industry since 1995, and now supplying customers across Pakistan.";
const SERVICE =
  "Excellent customer service: tested live in front of you before you pay, 1-year warranty, repairs by our own service team, and WhatsApp support 24/7 from anywhere in Pakistan.";
const SURGE = "surge protection from the high-voltage cut-off and a start-up delay that holds back the jump when power returns";
const SVC_MAIN = (what: string) =>
  `${what} is built a level above ordinary stabilizers, with high-quality parts: a high-quality copper coil, excellent raw materials and a real servo motor that corrects smoothly, not in jumps. It keeps correcting up to 300V, where many stabilizers cut off at 250–270V, and holds 220V ±3%. Protection: high and low voltage cut-off, overload, short circuit, over-heat, and ${SURGE}. Double coil (buck & boost): two transformers raise low voltage and bring high voltage down. ${TRUST} ${SERVICE}`;
const AC = (what: string, from: string) =>
  `${what} is built with high-quality parts: a high-quality copper coil and excellent raw materials. It holds a steady 220V from ${from} with relay correction and compressor protection, for one 1 to 1.5 ton AC (10,000 W). ${TRUST} ${SERVICE}`;
const FEED_COPY: Record<string, string> = {
  "vt-svc-1k": `The Voltec 1 kVA servo stabilizer is built with high-quality parts: a copper-wound autotransformer, excellent raw materials and a real servo motor that corrects smoothly. Protection: high and low voltage cut-off, overload, and ${SURGE}. It holds 220V ±3% from a 150–270V input, for a TV, computer, router or one fridge. ${TRUST} ${SERVICE}`,
  "vt-svc-10k": `${SVC_MAIN("The Voltec SVC-10KVA servo motor stabilizer")} For loads up to 6 kW: solar inverters up to 6 kW, CNC and laser machines. Meters on the front show input and output voltage.`,
  "vt-svc-10k-inv": `${SVC_MAIN("The Voltec SVC-10KVA (INV) servo motor stabilizer for solar inverters")} For hybrid and on-grid solar inverters up to 6 kW: it goes on the grid side so the inverter stops tripping on high or low voltage. Works with net metering. Special price for solar installers and dealers.`,
  "vt-svc-15k": `${SVC_MAIN("The Voltec SVC-15KVA servo motor stabilizer")} For loads of 6–10 kW: bigger solar inverters, CNC and laser machines. Meters on the front show input and output voltage.`,
  "vt-svc-15k-inv": `${SVC_MAIN("The Voltec SVC-15KVA (INV) servo motor stabilizer for solar inverters")} For hybrid and on-grid solar inverters from 6 to 10 kW, on the grid side. Works with net metering. Special price for solar installers and dealers.`,
  "vt-svc-30k-60v": `The Voltec 30 kVA ultra-low-voltage servo stabilizer is built with high-quality parts: a high-quality copper coil and autotransformer from excellent raw materials. Protection: high and low voltage cut-off, overload, over-temperature, and ${SURGE}. It starts working at 60V (60–250V input) and holds 220V ±3%, single-phase, for workshops and sites at the end of a weak line. ${TRUST} ${SERVICE}`,
  "vt-avr-a100-r2": AC("The Voltec A-100 R2 AC stabilizer", "150V"),
  "vt-avr-a100-r3": AC("The Voltec A-100 R3 AC stabilizer", "120V"),
  "vt-avr-a100-r4": AC("The Voltec A-100 R4 AC stabilizer", "100V, for severe low-voltage areas"),
  "vt-ind-30k": `The Voltec SJW-30KVA 3-phase servo stabilizer runs about 12–18 kW of machines: workshops, machine shops, small cold rooms and 3-phase solar inverters of 12–18 kW. 6 coils inside, 2 on every phase; each phase is corrected on its own (buck & boost). Slimmer cabinet than the SJW9 models. Made in Voltec's own factory at imported quality, with solid local support. This is the 3-phase 30 kVA, not the single-phase TND-30 KVA that works from 60V. ${TRUST} ${SERVICE}`,
  "vt-ind-50k": `The Voltec SJW9 Series 50 kVA (SJW-50KVA) 3-phase servo stabilizer is built with high-quality parts: a high-quality copper coil and excellent raw materials. Protection: over- and under-voltage cut-off, phase-failure cut-off, and a delay before the load reconnects. A bypass switch for service, and digital volt and amp meters. Buck & boost: it raises low voltage and brings high voltage down, 220–490V 3-phase in, 380–400V ±3% out. For factories and any 3-phase load. ${TRUST} ${SERVICE}`,
  "vt-ind-60k": `The Voltec SJW9 Series 60 kVA (SJW-60KVA) 3-phase servo stabilizer is built with high-quality parts: a high-quality copper coil and excellent raw materials. Protection: over- and under-voltage cut-off, phase-failure cut-off, and a delay before the load reconnects. Buck & boost with a double transformer: it boosts low voltage and cuts high voltage, 220–490V in, 380–400V ±3% out. For laser and CNC machines and factory lines. ${TRUST} ${SERVICE}`,
  "vt-ind-75k": `The Voltec SJW9 Series 75 kVA (SJW-75KVA) 3-phase servo stabilizer runs about 38–45 kW of machines: printing presses, injection moulding and factory lines with large motors. Each phase is corrected on its own (buck & boost), 220–490V 3-phase in. Protection: over- and under-voltage cut-off, phase-failure cut-off, and a delay before the load reconnects. One runs an offset printing press at full load: 365V in, 393V out. Made in Voltec's own factory from raw material customised for Pakistan's grid, with solid local support. ${TRUST} ${SERVICE}`,
  "vt-ind-100k": `The Voltec SJW9 Series 100 kVA (SJW-100KVA) 3-phase servo stabilizer runs about 50–60 kW of machines: factories, mills, cold storage and commercial buildings. 9 coils inside, 3 on every phase, each phase corrected on its own (buck & boost): 220–490V 3-phase in, 380–400V ±3% out. Protection: over- and under-voltage cut-off, phase-failure cut-off, and a delay before the load reconnects. Made in Voltec's own factory at imported quality, with solid local support. ${TRUST} ${SERVICE}`,
  "vt-eve-lf100": "Genuine EVE LF100LA Grade-A lithium iron phosphate (LiFePO4) prismatic cell, 3.2V 100Ah, 5,000+ cycles, QR-traceable, direct from EVE Energy, with the batch test report. For battery pack assemblers, dealers and factories building lithium batteries. Excellent customer service: tested in front of you before you pay, and WhatsApp support 24/7. Voltec: trusted by government and defence institutions and Pakistani industry since 1995.",
};

// The ChatGPT Business Hub profile's website is https://www.voltecappliances.com, and the hub
// rejects rows whose url is on another host ("The domain in url was not verified for this
// profile"), so product links use www. It 308-redirects to the bare domain, which serves the
// page. Images stay on the bare domain (a direct 200, as OpenAI asks).
const PROFILE_SITE = "https://www.voltecappliances.com";

const money = (n: number) => `${n.toFixed(2)} PKR`;
const rs = (n: number) => `Rs ${n.toLocaleString("en-PK")}`;
const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

function row(p: Product, site: string = PROFILE_SITE) {
  const page = p.page;
  const title = page?.h1 && page?.subtitle ? `${page.h1} — ${page.subtitle}` : p.name;
  const versions = (page?.versions ?? []).filter((v) => typeof v.price === "number");
  const versionLine = versions.length
    ? ` Prices: ${versions.map((v) => `${v.label} ${rs(v.price as number)} (${v.note ?? ""})`.replace(" ()", "")).join("; ")}.`
    : "";
  const isCell = p.categoryId === "cells";
  const sale = typeof p.compareAt === "number" && p.compareAt > (p.price as number);
  return {
    item_id: p.id,
    title: title.slice(0, 150),
    description: plain(`${FEED_COPY[p.id] ?? p.description ?? p.tagline ?? ""}${versionLine}${isCell ? " Sold by the carton of 8 cells." : ""} Order from the product page on voltecappliances.com via WhatsApp +92 321 1644447; delivered anywhere in Pakistan.`).slice(0, 5000),
    url: `${site}/products/${p.id}`,
    brand: isCell ? "EVE" : "Voltec",
    seller_name: "Voltec Appliances",
    seller_url: `${site}/`,
    image_url: absUrl(`/assets/feed/${p.id}.jpg`),
    availability: "in_stock",
    // A real price cut shows as sale_price under the former price (OpenAI: sale_price < price).
    price: money(sale ? (p.compareAt as number) : (p.price as number)),
    ...(sale ? { sale_price: money(p.price as number) } : {}),
    condition: "new",
    product_category: isCell
      ? "Electrical > Batteries > Lithium iron phosphate cells"
      : p.categoryId === "industrial"
        ? "Electrical > Power conditioning > Three-phase voltage stabilizers"
        : "Electrical > Power conditioning > Voltage stabilizers",
    accepts_returns: false,
    target_countries: ["PK"],
    store_country: "PK",
    is_eligible_search: true,
    is_eligible_checkout: false,
  };
}

/** The feed rows: visible products with a public price and a feed JPEG. Shared with the
 *  Google Merchant Center feed (app/google-merchant.xml), so both carry the same copy and prices. */
export async function feedRows(site: string = PROFILE_SITE): Promise<ReturnType<typeof row>[]> {
  const products = resolveProducts(await getMediaMap()).filter(
    (p) => !p.hidden && !isProductInHiddenFamily(p) && typeof p.price === "number" && p.price > 0 && FEED_IMAGES.has(p.id),
  );
  return products.map((p) => row(p, site));
}

/** The feed as JSONL text: one product per line (OpenAI file-upload format).
 *  `apex` = product links on the bare domain instead of www (feed URL `?host=apex`): on
 *  2026-12-15 the hub rejected the www links it had accepted on 2026-12-04, so the host
 *  can be switched from the feed URL without a deploy. */
export async function buildChatgptFeed(apex = false): Promise<string> {
  return (await feedRows(apex ? "https://voltecappliances.com" : PROFILE_SITE)).map((r) => JSON.stringify(r)).join("\n") + "\n";
}
