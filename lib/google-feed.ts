import { feedRows } from "@/lib/chatgpt-feed";
import { PRODUCTS } from "@/lib/products";
import { absUrl } from "@/lib/site";

// What Google Merchant Center needs on top of the shared feed rows (2027-01-01; Raheel: "update the product
// list on google"). Kept apart from lib/chatgpt-feed.ts on purpose: OpenAI support (case open since December)
// asked us to leave the ChatGPT feed as it is while they look at its domain check.
//
// (2027-01-01 evening: the hub accepted the feed again, 13 products.)
//
// Titles: what a buyer types comes first (size, type, use), because Google shows about the first 70 characters.
// Highlights: only facts from the product's own page. 9 coils = SJW9 50–100 kVA only.

type Extra = { title: string; mpn: string; type: string; highlights: string[]; more?: string[] };

const SINGLE = "Voltage Stabilizers > Servo Motor Stabilizers > Single Phase";
const THREE = "Voltage Stabilizers > Servo Motor Stabilizers > 3 Phase Industrial";
const SVC = [
  "Double coil (buck and boost): raises low voltage and brings high voltage down",
  "Works from 140V to 300V; a 100V to 300V version is available",
  "Steady 220V output, ±3%",
  "High voltage, low voltage, overload and short-circuit cut-off",
  "1-year warranty, delivered anywhere in Pakistan",
];
const SJW9 = (load: string) => [
  "9 coils inside: 3 on every phase (2 compensator and 1 regulator)",
  "Takes 220V to 490V in and holds 380V to 400V out, ±3%",
  `Runs about ${load} of machines: CNC, laser, printing press, factory motors`,
  "Each phase corrected on its own, with phase-failure cut-off",
  "1-year warranty and solid local support from Voltec's own team",
];
const A100 = (from: string) => [
  "For one 1 to 1.5 ton AC, 10,000W",
  `Works from ${from} and holds 220V`,
  "High-quality copper coil",
  "1-year warranty, delivered anywhere in Pakistan",
];
const COILS = ["/assets/industrial/sjw9-9-coils.webp"];

const EXTRA: Record<string, Extra> = {
  "vt-svc-1k": { title: "Voltec 1 kVA Servo Voltage Stabilizer for TV, Computer and Fridge, 150–270V", mpn: "SVC-1000VA", type: SINGLE, highlights: ["For one TV, computer, router or fridge", "Works from 150V to 270V and holds 220V, ±3%", "1-year warranty, delivered anywhere in Pakistan"] },
  "vt-svc-10k": { title: "Voltec 10 kVA Servo Voltage Stabilizer, Double Coil, 140–300V, up to 6 kW", mpn: "SVC-10KVA", type: SINGLE, highlights: ["For loads up to 6 kW: CNC, laser, shop or office", ...SVC] },
  "vt-svc-10k-inv": { title: "Voltec 10 kVA Stabilizer for Solar Inverter up to 6 kW, Servo, 140–300V", mpn: "SVC-10KVA (INV)", type: SINGLE, highlights: ["For hybrid and on-grid solar inverters up to 6 kW", "Goes on the grid side, so the inverter stops tripping on high or low voltage", "Works with net metering", ...SVC] },
  "vt-svc-15k": { title: "Voltec 15 kVA Servo Voltage Stabilizer, Double Coil, 140–300V, 6–10 kW", mpn: "SVC-15KVA", type: SINGLE, highlights: ["For loads of 6 to 10 kW: CNC, laser, shop or office", ...SVC] },
  "vt-svc-15k-inv": { title: "Voltec 15 kVA Stabilizer for Solar Inverter 6–10 kW, Servo, 140–300V", mpn: "SVC-15KVA (INV)", type: SINGLE, highlights: ["For hybrid and on-grid solar inverters of 6 to 10 kW", "Goes on the grid side, so the inverter stops tripping on high or low voltage", "Works with net metering", ...SVC] },
  "vt-svc-30k-60v": { title: "Voltec 30 kVA Ultra Low Voltage Stabilizer, Works from 60V, Single Phase", mpn: "TND-30KVA", type: SINGLE, highlights: ["Starts working at 60V, for the weakest lines", "60V to 250V in, steady 220V out, ±3%", "Single phase, for workshops at the end of a weak line", "1-year warranty, delivered anywhere in Pakistan"] },
  "vt-avr-a100-r2": { title: "Voltec A-100 R2 Stabilizer for 1.5 Ton AC, 10,000W, Works from 150V", mpn: "A-100 R2", type: "Voltage Stabilizers > AC Stabilizers", highlights: A100("150V") },
  "vt-avr-a100-r3": { title: "Voltec A-100 R3 Stabilizer for 1.5 Ton AC, 10,000W, Works from 120V", mpn: "A-100 R3", type: "Voltage Stabilizers > AC Stabilizers", highlights: A100("120V") },
  "vt-avr-a100-r4": { title: "Voltec A-100 R4 Low Voltage Stabilizer for 1.5 Ton AC, Works from 100V", mpn: "A-100 R4", type: "Voltage Stabilizers > AC Stabilizers", highlights: A100("100V") },
  "vt-ind-30k": { title: "Voltec 30 kVA 3 Phase Servo Voltage Stabilizer, 6 Coils, for Workshops", mpn: "SJW-30KVA", type: THREE, highlights: ["6 coils inside: 2 on every phase", "Runs about 12 to 18 kW of machines: workshops, CNC routers, lathes", "Each phase corrected on its own, raises low voltage and cuts high voltage", "Slimmer cabinet on wheels", "1-year warranty and solid local support from Voltec's own team"] },
  "vt-ind-50k": { title: "Voltec 50 kVA 3 Phase Servo Voltage Stabilizer, SJW9, 9 Coils, 220–490V", mpn: "SJW-50KVA", type: THREE, highlights: SJW9("24 to 30 kW") , more: COILS },
  "vt-ind-60k": { title: "Voltec 60 kVA 3 Phase Servo Voltage Stabilizer, SJW9, 9 Coils, CNC & Laser", mpn: "SJW-60KVA", type: THREE, highlights: SJW9("30 to 36 kW"), more: COILS },
  "vt-ind-75k": { title: "Voltec 75 kVA 3 Phase Servo Voltage Stabilizer, SJW9, 9 Coils, Factory", mpn: "SJW-75KVA", type: THREE, highlights: SJW9("38 to 45 kW"), more: COILS },
  "vt-ind-100k": { title: "Voltec 100 kVA 3 Phase Servo Voltage Stabilizer, SJW9, 9 Coils, Factory", mpn: "SJW-100KVA", type: THREE, highlights: SJW9("50 to 60 kW"), more: COILS },
  "vt-eve-lf100": { title: "EVE LF100LA 3.2V 100Ah LiFePO4 Lithium Cell, Grade A, Original", mpn: "LF100LA", type: "Lithium Cells > LiFePO4", highlights: ["Original EVE LF100LA, 3.2V 100Ah, Grade A", "QR code on every cell, checked on EVE's own site", "Price is for one cell"] },
};

// Google's own taxonomy (taxonomy-with-ids.en-US.txt): voltage transformers & regulators / batteries.
const CATEGORY = { stabilizer: "505318", cell: "276" };
/** Our wording rule since 2027-01-01: "solid local support", never "repairs". */
const reword = (s: string) => s.replace("repairs by our own service team", "solid local support from our own service team");

export async function googleRows() {
  return (await feedRows()).map((r) => {
    const x = EXTRA[r.item_id];
    const specs = (PRODUCTS.find((p) => p.id === r.item_id)?.specs ?? []).filter(([k, v]) => k && v).slice(0, 20);
    return {
      ...r,
      title: x?.title ?? r.title,
      description: reword(`${x?.more === COILS && !r.description.includes("9 coils") ? "9 coils inside, 3 on every phase, so it can lift a very low line. " : ""}${r.description}`),
      link: absUrl(`/products/${r.item_id}`),
      mpn: x?.mpn,
      product_type: x?.type,
      category: r.brand === "EVE" ? CATEGORY.cell : CATEGORY.stabilizer,
      highlights: (x?.highlights ?? []).map((h) => h.slice(0, 150)).slice(0, 10),
      more_images: (x?.more ?? []).map(absUrl),
      specs,
    };
  });
}
