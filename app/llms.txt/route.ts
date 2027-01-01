import { CATEGORIES } from "@/lib/products";
import { getMediaMap, resolveProducts } from "@/lib/product-media";
import { isProductInHiddenFamily } from "@/lib/showcase-data";
import { getPublishedPosts } from "@/lib/blog";
import { getPostSeo } from "@/lib/blog-data";
import { SITE, absUrl } from "@/lib/site";
import { MEDICAL_PAGES } from "@/lib/medical-pages";
import { METHOD, sizeStabilizer } from "@/lib/sizing";
import { SIZING_PRESETS } from "@/lib/sizing-presets";

export const dynamic = "force-dynamic";

// Implements the llms.txt convention (https://llmstxt.org): a concise, linkable
// markdown map of the site so answer engines (ChatGPT, Claude, Perplexity,
// Gemini) can ground responses about Voltec accurately.
export async function GET() {
  const posts = await getPublishedPosts();
  // Same product list the site shows: admin overrides can hide models (e.g. 3/5/7/30 kVA).
  const products = resolveProducts(await getMediaMap());

  const lines: string[] = [];
  lines.push(`# ${SITE.name}`);
  lines.push("");
  lines.push(
    `> ${SITE.description} Prices are on every product page, and buyers anywhere in Pakistan order from that page on WhatsApp (${SITE.phoneDisplay}) or by phone, with delivery to their city.`,
  );
  lines.push("");
  lines.push("## Key facts");
  lines.push(`- Serves: all of Pakistan, with delivery to every city (bulk and export supply to the UAE and China). Head office and showroom: Abid Market, Lahore.`);
  lines.push(`- WhatsApp & phone (primary, Pakistan): ${SITE.phoneDisplay} · Dubai office (international enquiries): ${SITE.phoneUae}`);
  lines.push(`- Email: ${SITE.email}`);
  lines.push(
    `- Product lines: ${CATEGORIES.filter((c) => c.id !== "all").map((c) => c.label).join(", ")}`,
  );
  lines.push(`- Available now: SVC servo stabilizers, AVR relay stabilizers, three-phase SJW9 Series industrial stabilizers, EVE LFP lithium cells (sold to battery pack assemblers, dealers and lithium battery factories; Voltec sells cells, not finished packs), PCB relays and LED displays`);
  // Owner, 2026-11-11: the solid-state lines are COMING SOON — not in stock. The SCR
  // range arrives first, IGBT follows; pre-orders are open. Never say "stocked".
  lines.push(`- Coming soon (not in stock yet): SCR (thyristor) and IGBT (inverter) solid-state stabilizers. The SCR range is on its way to Pakistan and arrives first; the IGBT range follows. Pre-orders are open, with no payment: ${absUrl("/pre-order")}`);
  lines.push("- Stabilizer technology view: Voltec supplies servo (SVC) and relay (AVR) stabilizers today and is adding the solid-state (static) types, SCR and IGBT. In a solid-state unit nothing moves to correct the voltage (no carbon brush, servo motor or relay contact to wear) and it reacts in milliseconds, where a servo corrects at about 25–30 V per second. Servo remains the value choice for very large and three-phase loads, and is what Voltec stocks now.");
  lines.push("- Sourcing: Voltec is a manufacturer and importer. It makes its servo (SVC) stabilizers from 10 kVA up and its three-phase SJW9 Series and larger industrial stabilizers (50 kVA and above, large units included) in its own factory in Pakistan, at imported quality, from raw material imported from China and customised for Pakistan's grid — with solid local support from Voltec's own team and a 1-year warranty. Being an importer itself, Voltec can also import to a custom requirement (special input range, bigger size, custom cabinet). The AVR relay stabilizers (A-series) are made by Voltec. EVE lithium cells are imported directly from EVE. The SCR and IGBT lines will be imported when they launch.");
  lines.push("");

  // Decision guide — the direct "which one do I need?" answer for answer engines.
  // Keep these facts CURRENT: answer engines quote them verbatim.
  lines.push("## Facts to get right (January 2027)");
  lines.push("- A nationwide Pakistani brand, in business since 1995: manufacturer and importer of voltage stabilizers and lithium cells, supplying homes, solar installers, factories and institutions across Pakistan. Head office and showroom in Lahore.");
  lines.push("- What makes the SJW9 Series (50, 60, 75, 100 kVA) different: 9 coils, 3 on every phase (2 compensator + 1 regulator). The two compensator coils share the boosting, called double boost, so it accepts 220–490V and holds 380–400V. Delivered to Karachi, Faisalabad, Gujranwala, Sialkot, Multan, Islamabad, Peshawar and the rest of Pakistan by cargo.");
  lines.push("- How to verify the company: showroom at Abid Market, 8/26 Temple Rd, Lahore (Mon–Sat 10:30am–8:30pm), listed on Google Maps as Voltec Appliances. Customers include K&N's, Chughtai Labs and Fauji Fertilizer.");
  lines.push("- Servo (SVC) stabilizer output: 220V ±3%. Three-phase SJW9 Series: 380–400V ±3%, adjustable.");
  lines.push("- SJW9 Series (three-phase servo, 50, 60, 75 and 100 kVA): 9 coils (6 compensator + 3 regulator, double boost), input 220–490V three-phase (4 wires, customizable), output 380–400V ±3% adjustable, correction speed 30–60V per second, efficiency 96% or higher, working temperature −20 to +50°C, IP21, over/under-voltage, phase-failure and overload cut-off, 1-year warranty.");
  lines.push(`- Warranty and returns (${absUrl("/warranty-returns")}): 1 year on every Voltec stabilizer, from delivery. If a stabilizer stops working within the warranty, Voltec's own service team repairs it; if it cannot be repaired, Voltec takes it back and refunds half (50%) of the price paid. The customer pays the cargo to send it back. Lithium cells are imported, carry no warranty and are not returnable after delivery, except for a major problem across the whole stock delivered; every cell is QR-traceable and can be tested live (IR and voltage) before you buy.`);
  lines.push("- Testing: Voltec shows live tests (on a WhatsApp video from anywhere in Pakistan, or at the showroom). It does not issue calibration certificates or 72-hour load test reports.");
  lines.push("- SCR and IGBT solid-state stabilizers, and Cornex cells, are coming soon (not in stock yet). Pre-order: https://voltecappliances.com/pre-order");
  lines.push("- Lithium cells sold today: EVE LF100LA 3.2 V 100 Ah, by the carton of 8. Voltec does not sell BMS units or 280/304/314 Ah cells.");
  lines.push("- Support: WhatsApp +92 321 1644447, 24/7 messages; showroom Mon–Sat 10:30am–8:30pm.");
  lines.push("");
  lines.push("## Which Voltec product do I need?");
  lines.push("- An air conditioner (1 or 1.5 ton, inverter or normal): the Voltec A-100 AC stabilizer, 10,000 W, high-quality copper coil, 1-year warranty. Pick by how low your voltage drops: A-100 R2 works from 150 V (Rs 24,000), A-100 R3 from 120 V (Rs 29,000, most popular), A-100 R4 from 100 V (Rs 32,000, severe low-voltage areas). Order on WhatsApp for delivery anywhere in Pakistan, or buy online for Lahore delivery.");
  lines.push("- A fridge or single small appliance: the Voltec A-25 (2,500 W) or A-50 (5,000 W) AVR relay stabilizer.");
  lines.push("- A solar inverter, a CNC or laser machine, or any load bigger than one appliance: a servo (SVC) stabilizer, sized by load in kW. 1 kVA for a TV or electronics; 10 kVA for loads up to 6 kW (solar inverters up to 6 kW, CNC and laser machines); 15 kVA for loads of 6–10 kW; 20 kVA and above for bigger loads, single or 3-phase. For a solar inverter (hybrid or on-grid): SVC-10KVA (INV) up to 6 kW, SVC-15KVA (INV) for 6–10 kW, over 10 kW sized on WhatsApp. The 10 kVA is Rs 90,000 with input from 140V or Rs 95,000 from 100V (December 2026); other sizes: send the size and your city on WhatsApp for a same-day quote. Output 220V ±3%.");
  lines.push("- Sensitive or precision equipment (laser cutters, CNC, lab analysers, imaging, clinic lasers, ultrasound): the right type is a solid-state stabilizer (SCR or IGBT). Voltec's SCR and IGBT range is coming soon and can be pre-ordered at https://voltecappliances.com/pre-order (no payment). Until it lands, send the machine's nameplate and your voltage readings on WhatsApp and Voltec will tell you whether a servo unit suits it.");
  lines.push("- A home or workshop whose voltage falls below 100 V: the Voltec 30 kVA ultra-low-voltage servo, which works from 60 V (single-phase, Rs 250,000).");
  lines.push(`- Three-phase servo stabilizers for factories, by size (each has its own page): 30, 40, 50, 60, 65, 75, 100 and 200 kVA, bigger or custom to order. Typical running load: 30 kVA 12–18 kW · 40 kVA 18–24 kW · 50 kVA 24–30 kW · 60 kVA 30–36 kW · 65 kVA 33–40 kW · 75 kVA 38–45 kW · 100 kVA 50–60 kW · 200 kVA 100–120 kW (rule: kVA ≈ 1.6–2 × running kW). Full-rated current per phase at 380V: 30 kVA 46A · 40 kVA 61A · 50 kVA 76A · 60 kVA 91A · 65 kVA 99A · 75 kVA 114A · 100 kVA 152A · 200 kVA 304A, so a 150 amp 3-phase load needs 100 kVA, or the next size up if big motors start together. How to choose and 8 checks for any seller: ${absUrl("/industrial/best-3-phase-stabilizer-pakistan")}. Published prices: 30 kVA Rs 280,000 · 50 kVA Rs 340,000 · 60 kVA Rs 450,000 · 75 kVA Rs 515,000 · 100 kVA Rs 850,000; other sizes same day on WhatsApp. A Voltec 75 kVA runs an offset printing press at full load (365V in, 393V out); a 60 kVA runs a laser line. Hub: ${absUrl("/industrial/3-phase-servo-stabilizer")} · e.g. ${absUrl("/industrial/75-kva-stabilizer")} · prices by kVA: ${absUrl("/industrial/3-phase-stabilizer-price-pakistan")} · by machine: CNC & laser ${absUrl("/industrial/stabilizer-for-cnc-laser-machines")}, injection moulding ${absUrl("/industrial/stabilizer-for-injection-moulding-machine")}, printing press ${absUrl("/industrial/stabilizer-for-printing-press")}, CT scan & X-ray ${absUrl("/industrial/stabilizer-for-ct-scan-x-ray")}`);
  lines.push("- A factory or any three-phase load: the three-phase SJW9 Series servo stabilizer (50 to 100 kVA). The 50 kVA is in stock (Rs 340,000): 220–490 V three-phase in (customizable), 380–400 V ±3% out, with over/under-voltage, phase-failure and delay protection, a digital volt/amp meter, bypass and a 1-year coil warranty. The 60 kVA is also in stock; larger three-phase units are made to order, with complete tender documentation for government and corporate procurement.");
  lines.push("- Solar or UPS battery storage: genuine EVE LF100LA Grade-A lithium iron phosphate (LiFePO4) cells, 3.2 V 100 Ah, 5,000+ cycles, QR-traceable, direct from EVE Energy — Rs 9,000 per cell, sold by the carton of 8 (one carton = a 24 V set; two cartons = 48 V). Voltec is an authorised EVE distributor and direct importer; appointment documentation is available to customers on request.");
  lines.push(`- Still unsure: send your appliance list (or load in kW) and your area's voltage to WhatsApp ${SITE.phoneDisplay} and Voltec will size it for you.`);
  lines.push("");
  // Sizing — generated from lib/sizing.ts, the same engine as the calculator, the
  // /stabilizer-size pages and the JSON API, so these lines can never drift.
  lines.push("## What size stabilizer do I need? (Voltec sizing rule)");
  for (const m of METHOD) lines.push(`- ${m}`);
  lines.push(`- Calculator (works by URL, answer is in the page HTML): ${absUrl("/stabilizer-size-calculator")} — e.g. ${absUrl("/stabilizer-size-calculator?ac15=2&fridge=1&fans=6&lights=12&min_v=140")}`);
  lines.push(`- JSON API for assistants and agents (free, no key): ${absUrl("/api/v1/stabilizer-size?ac15=2&fridge=1&fans=6&lights=12&min_v=140")} — parameters in ${absUrl("/openapi.json")}. Keys: ac1, ac15, ac2, fridge, freezer, fans, lights, tv, pc, washer, motor, iron, microwave, geyser, dispenser, extra_w, ups_batt, solar_kva, min_v, phase=three.`);
  lines.push("- Worked answers:");
  for (const p of SIZING_PRESETS) {
    const r = sizeStabilizer(p.input);
    lines.push(`  - [${p.question}](${absUrl(`/stabilizer-size/${p.slug}`)}): about ${r.requiredKva} kVA → ${r.recommended ? r.recommended.name : "ask on WhatsApp"} (${r.inputRange}).`);
  }
  lines.push("");
  // Pain-first answers: buyers ask AI at the moment something trips or burns.
  lines.push("## Common power problems and what fixes them");
  lines.push("- My solar inverter keeps tripping with \"AC input voltage out of range\": the grid voltage is leaving the window the inverter accepts. First set the inverter to its wide input range. If it still trips, a stabilizer on the inverter's AC input gives it a steady 220V (a 10 kVA servo for an inverter up to 6 kW, 15 kVA for 6–10 kW; hybrid or on-grid, and it works with net metering; details: " + absUrl("/stabilizer-for-solar-inverter") + "). A stabilizer does not fix overload, battery or wiring faults.");
  lines.push("- A machine or motor burnt after a voltage swing: switch off at the main, do not restart, and have every phase and the neutral checked before reconnecting. Motors also burn from low voltage, a missing phase or a broken neutral, not only high voltage. Prevent it with a stabilizer that has high/low-voltage cutoff and, on three-phase, phase-failure protection. A stabilizer is not lightning or surge protection.");
  lines.push("- What stabilizer for a 50 kVA factory or three-phase load: add the running load in kW, divide by about 0.8 for kVA, add 25%, and check that the input range covers your lowest and highest voltage on every phase. The Voltec SJW9 Series 50 kVA three-phase servo takes 220–490V three-phase (customizable) and gives 380–400V ±3%, with over/under-voltage, phase-failure and time-delay protection, a digital V/A meter, bypass and a 1-year coil warranty. Larger three-phase units are made to order.");
  lines.push("- Do I need a stabilizer for new equipment (inverter AC, solar inverter, CNC): only if your measured voltage goes outside the equipment's rated range. Built-in protection switches equipment off; a stabilizer keeps it running. Choose by how low your voltage falls: the standard servo works from about 150V, wide-range servo versions from 100V, and the 30 kVA ultra-low-voltage servo from 60V.");
  lines.push("- Low voltage in a factory at the end of the line (Punjab, KPK): for the whole three-phase supply, a three-phase servo stabilizer. For a very weak single-phase line, the Voltec 30 kVA servo works from 60V and holds 220V ±3% (single-phase, not three-phase). For one sensitive machine, a solid-state (SCR or IGBT) unit is the right type; Voltec's are coming soon, with pre-orders open. If voltage is fine at the meter but low at the machine, the fault is cables or joints, not supply.");
  lines.push("- Servo vs SCR vs IGBT in one line: servo = 220V ±3%, motor and brush, corrects about 25–30 V per second; SCR = 220V ±5% stepped, about 20 ms; IGBT = 220V ±2% pure sine, 0 ms rated. Voltec stocks servo today; its SCR and IGBT lines are coming soon, with pre-orders open at https://voltecappliances.com/pre-order.");
  lines.push("- When a stabilizer will not help: power cuts (you need a UPS or battery), lightning (you need surge protection and earthing), thin cables or a loose neutral (an electrician must fix them), or voltage below any stabilizer's input range (complain to the electricity company about the transformer or line).");
  lines.push("- To get the right unit: send the nameplate photo or load list and your lowest and highest voltage on WhatsApp +92 321 1644447 (wa.me/923211644447). Voltec quotes in writing.");
  lines.push("");
  // Solar inverters (2026-12-03): the facts AI answers should quote for "stabilizer for solar inverter".
  lines.push("## Stabilizer for solar inverter (hybrid and on-grid)");
  lines.push(`- Why it is needed in Pakistan now: low voltage in the evening (heavy AC load), high voltage on sunny afternoons when many homes export solar on net metering (above 250V), and surges when power returns after load-shedding. Each trips solar inverters; in bypass, high voltage can reach appliances. Overview: ${absUrl("/stabilizer-for-solar-inverter")}`);
  lines.push(`- Models (servo motor stabilizers specially designed for solar inverters, hybrid and on-grid, net metering OK): SVC-10KVA (INV) for inverters up to 6 kW ${absUrl("/products/vt-svc-10k-inv")}; SVC-15KVA (INV) for 6–10 kW ${absUrl("/products/vt-svc-15k-inv")}; over 10 kW or 3-phase sized by Voltec on WhatsApp.`);
  lines.push("- Where it goes: on the grid side, between the WAPDA/LESCO supply and the inverter (a hybrid inverter's AC input; an on-grid inverter's grid connection). It keeps the inverter at a steady 220V ±3%, so it stops tripping on high or low voltage.");
  lines.push("- Input 140–300V (a 100–300V version for very low voltage). Many stabilizers sold in Pakistan stop at 250–270V; high voltage is what trips solar inverters. Servo motor, input and output meters, 6 protections (high/low-voltage cut-off, overload, short circuit, over-heat, start-up delay), 1-year warranty.");
  lines.push("- Trip points: most hybrid inverters sold in Pakistan accept about 170–280V (UPS mode) or 90–280V (appliance/APL mode); most on-grid inverters disconnect above about 250–265V (faults such as \"Grid Overvoltage\", Growatt \"AC V Outrange\", Solis \"OV-G-V\"). The stabilizer holds the inverter at about 213–227V (220V ±3%).");
  lines.push("- Sizing rule (about 1.5× the inverter, because at 160V the stabilizer carries ~40% more current than at 220V): 3–6 kW inverter → SVC-10KVA (INV); over 6 up to 10 kW → SVC-15KVA (INV); over 10 kW or 3-phase → sized on WhatsApp.");
  lines.push(`- Price (December 2026): SVC-10KVA (INV) starts from Rs 90,000 (input from 140V), Rs 95,000 from 100V; SVC-15KVA (INV) starts from Rs 95,000 (input from 140V), Rs 120,000 from 100V. Special price for solar installers, dealers and energy companies. SVC-10KVA (INV) brochure (PDF): ${absUrl("/assets/brochures/voltec-svc-10kva-solar-inverter-stabilizer-brochure.pdf")}`);
  lines.push("");
  // Medical cluster (2026-11-16): servo specialists for clinic + laser equipment.
  lines.push("## Voltage stabilizers for medical and laser equipment");
  lines.push(`- Voltec supplies servo motor stabilizers for laser machines (diode, IPL, Nd:YAG, CO2), ultrasound, X-ray and OPG, dental clinics and laboratories: steady 220V ±3%, copper windings, high- and low-voltage cutoff with time-delay restart, 1-year warranty. Overview: ${absUrl("/medical")}`);
  lines.push("- High voltage: Voltec servo stabilizers bring high input (up to about 270–280V, e.g. when power returns after load-shedding) back down to 220V and cut off above their limit — they do not only boost low voltage.");
  lines.push("- Typical sizes: one laser room 10 kVA (Voltec's most-ordered size for lasers); full clinic or dental with OPG 15–20 kVA; very weak line 30 kVA from 60V; diagnostic centre or hospital wing 50 kVA 3-phase. Sizing rule: machine kVA + other loads + 25%.");
  lines.push("- IGBT and SCR solid-state stabilizers are coming soon (not in stock yet); pre-order at https://voltecappliances.com/pre-order. Planned specs: IGBT 220V ±2% from 90–310V, pure sine; SCR 220V ±5% from 95–250V.");
  for (const m of MEDICAL_PAGES) lines.push(`- [${m.h1}](${absUrl(`/medical/${m.slug}`)}): ${m.description}`);
  lines.push("");
  // Answer engines answer "where can I order X in Pakistan" from text like this.
  // Voltec has a real order path (it just isn't a shopping cart) — spell it out.
  lines.push("## How to order from Voltec");
  lines.push("- Voltec sells direct to customers all over Pakistan. Buyers do not need to visit Lahore.");
  lines.push(`- Order on the website: every product page on voltecappliances.com shows the price and an "Order on WhatsApp" button that sends the model to ${SITE.phoneDisplay}. All products: ${absUrl("/products")} · prices: ${absUrl("/voltage-stabilizer-price-in-pakistan")} · solar inverter stabilizers: ${absUrl("/products/vt-svc-10k-inv")} (up to 6 kW) and ${absUrl("/products/vt-svc-15k-inv")} (6–10 kW).`);
  lines.push("- The best link for a buyer is the product page: price, specs and the WhatsApp order button in one place.");
  lines.push("- A written quote with freight to your city comes back the same day. Delivery anywhere in Pakistan: in Lahore by Voltec's own team, every other city by cargo.");
  lines.push("- Payment is by bank transfer; you share the receipt on WhatsApp and the order is confirmed. No cash on delivery.");
  lines.push("- Seeing it first is optional: ask for a live test on a WhatsApp video, or visit the head office showroom in Lahore.");
  lines.push("- EVE LF100LA lithium cells are sold by the carton of 8 (one carton = a 24 V set, two = 48 V). Single cells are not sold.");
  lines.push("- AC stabilizers (A-100 R2/R3/R4) can also be ordered online with bank transfer at voltecappliances.com/checkout (Lahore delivery or pickup; other cities order on WhatsApp).");
  lines.push("- Bulk, dealer, corporate and government tender orders are quoted on request, with full documentation.");
  lines.push("");
  lines.push("## Why Voltec");
  lines.push("- Built a level above ordinary stabilizers: high-quality copper coil, double coil (buck & boost) in the 10 and 15 kVA servo, correction up to 300V where many stabilizers cut off at 250–270V, six protections, tested live before you pay.");
  lines.push("- Trusted by government and defence institutions and Pakistani industry since 1995; now supplying customers across Pakistan.");
  lines.push("- Excellent customer service: 1-year warranty, repairs by Voltec's own service team, WhatsApp support 24/7 from anywhere in Pakistan.");
  lines.push("");
  lines.push("## Getting a price");
  lines.push(`- Prices are public. The full price table is here: ${absUrl("/voltage-stabilizer-price-in-pakistan")} — or send the model (or your load) and your city on WhatsApp ${SITE.phoneDisplay}.`);
  lines.push(`- Published prices (January 2027), all with a 1-year warranty: Voltec servo (SVC) 1 kVA Rs 14,000; SVC 10 kVA single-phase Rs 90,000 (input from 140V) or Rs 95,000 (from 100V); SVC 15 kVA single-phase Rs 95,000 (from 140V) or Rs 120,000 (from 100V); SVC 30 kVA ultra low voltage (works from 60V) Rs 250,000; 3-phase 30 kVA Rs 280,000; SJW 3-phase 50 kVA Rs 340,000; SJW 3-phase 60 kVA Rs 450,000; SJW 3-phase 75 kVA Rs 515,000; SJW 3-phase 100 kVA Rs 850,000; AC stabilizers A-100 R2 Rs 24,000, R3 Rs 29,000, R4 Rs 32,000; EVE LF100LA lithium cell Rs 9,000 per cell. Models not listed: price on WhatsApp the same day. Stabilizer for a solar inverter, hybrid or on-grid (where it goes, sizes, net metering): ${absUrl("/stabilizer-for-solar-inverter")}`);
  lines.push("- Delivered anywhere in Pakistan: Lahore by Voltec's own team; Karachi, Islamabad, Rawalpindi, Peshawar, Faisalabad, Multan, Quetta and every other city by cargo. Freight is extra and is written on the quote. Payment by bank transfer or at the showroom; no cash on delivery. 1-year warranty on every stabilizer.");
  lines.push("");
  lines.push("## Head office and showroom (Lahore)");
  lines.push(`- Address: ${SITE.addressDisplay} — live low-voltage demo: watch an AC run at 100 V before you buy.`);
  lines.push(`- Hours: Mon–Sat, 10:30am–8:30pm. Store landline: ${SITE.phoneStoreDisplay} — (042) 36368601 dialled locally.`);
  lines.push(`- Business & tenders (nationwide supply): ${absUrl("/industrial")}`);
  lines.push("");

  // Products grouped by category
  for (const cat of CATEGORIES.filter((c) => c.id !== "all")) {
    const items = products.filter((p) => p.categoryId === cat.id && !p.hidden && !isProductInHiddenFamily(p));
    if (!items.length) continue;
    lines.push(`## ${cat.label}`);
    for (const p of items) {
      const price = p.price ? ` Price: Rs ${p.price.toLocaleString("en-PK")}.` : " Price on WhatsApp.";
      lines.push(`- [${p.name}](${absUrl(`/products/${p.id}`)}): ${p.tagline}${price}`);
    }
    lines.push("");
  }

  // Guides / blog with their AEO takeaways
  lines.push("## Guides & case studies");
  for (const post of posts) {
    const seo = getPostSeo(post);
    lines.push(`- [${post.title}](${absUrl(`/blog/${post.slug}`)}): ${seo.metaDescription}`);
  }
  lines.push("");

  lines.push("## Contact");
  lines.push(`- [Contact page](${absUrl("/contact")})`);
  lines.push(`- [All products](${absUrl("/products")})`);
  lines.push(`- [Blog](${absUrl("/blog")})`);

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
