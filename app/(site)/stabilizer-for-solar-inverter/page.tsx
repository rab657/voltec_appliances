import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import StabilizerFinder from "@/components/StabilizerFinder";
import WhatsAppButton from "@/components/WhatsAppButton";
import { absUrl, SITE } from "@/lib/site";
import { getT } from "@/lib/i18n-server";

// "Stabilizer for solar inverter" (hybrid AND on-grid): the OVERVIEW page for the search.
//
// WHY (2026-12-02): Google's AI answer for "stabilizer for hybrid inverters" quoted
// stabilizer.pk, YouTube, a shop listing and a brands roundup; Voltec was absent.
// Raheel: "not hybrid → solar inverters. hybrid and ongrid both."
//
// 2026-12-03 rethink (Raheel): this page is the overview of the servo options for solar
// inverters; each model has its own product page (/products/vt-svc-10k-inv, -15k-inv), and
// the brochure lives on the product page, not here. Lead with the problems: why a stabilizer
// is needed in Pakistan right now (low voltage, high voltage from daytime solar export, surges
// after load-shedding, bypass, swings both ways). Goal: rank #1, and be the page AI answers cite.
//
// Owner facts (Raheel, 2026-12-02/03), do not change without him:
// - 10 kVA prices are PUBLIC: Rs 90,000 with input from 140V, Rs 95,000 from 100V. 15 kVA on WhatsApp.
// - Sizing = the WhatsApp assistant's rule: up to 6 kW → 10 kVA, over 6 up to 10 kW → 15 kVA, over 10 kW → Raheel.
// - Works with hybrid and on-grid inverters, and with net metering (export): yes.
// - Servo output is 220V ±3% (not ±1%). Input 140–300V or 100–300V.
// - No "pure copper" / "100% copper" claim.
// - "Many stabilizers stop at 250–270V" = competitors' listed input ranges, Nov 2026 (no names here).

const PATH = "/stabilizer-for-solar-inverter";
const PRICES_CHECKED = "December 2026";
const UPDATED = "3 December 2026";
const UPDATED_ISO = "2026-12-03";
const PRICE_140 = 90000;
const PRICE_100 = 95000;
// SVC-15KVA (INV), public since 2026-12-04 (Raheel: "all prices can go public").
const PRICE15_140 = 95000;
const PRICE15_100 = 120000;
const HERO_IMG = "/assets/solar/svc10-solar-inverter.jpg";
const INV10 = "/products/vt-svc-10k-inv";
const INV15 = "/products/vt-svc-15k-inv";
const rs = (n: number) => `Rs ${n.toLocaleString("en-PK")}`;

// Why a stabilizer, in Pakistan, now. Plain words; each one a real cause of trips or damage.
const PROBLEMS: { k: string; t: string; d: string }[] = [
  {
    k: "Evening",
    t: "Low voltage",
    d: "In the evening, every home runs its ACs and the solar is off. In many areas the voltage drops to 180V or 160V, and to 100–140V at the end of long lines. A hybrid inverter shows \"AC input out of range\" and runs down the battery, or trips.",
  },
  {
    k: "Daytime",
    t: "High voltage from solar",
    d: "On sunny afternoons, many homes on the same line send solar power back to the grid at once, with little load to use it. The voltage climbs past 250V. An on-grid inverter switches off with \"grid over-voltage\" and stops making power, so you lose the units your system should produce.",
  },
  {
    k: "After load-shedding",
    t: "Surges when power returns",
    d: "When the power comes back, the voltage can jump for a moment before it settles. That spike is when inverters trip and electronics get damaged.",
  },
  {
    k: "In bypass",
    t: "High voltage reaches your appliances",
    d: "When a hybrid inverter switches to the grid (bypass), many pass the grid voltage straight to your sockets. A high-voltage spike then reaches your TV, fridge and ACs.",
  },
  {
    k: "Both ways",
    t: "Low at night, high at noon",
    d: "The same line can swing from low to high in one day. A stabilizer for solar has to raise and lower the voltage. A servo buck-boost stabilizer does both.",
  },
  {
    k: "Settings",
    t: "Inverter settings are not enough",
    d: "A wider input range in the inverter's settings stops some trips, but the bad voltage still comes in. A stabilizer fixes the voltage before it reaches the inverter.",
  },
];

// The options. Each has its own product page (the brochure lives there).
const OPTIONS: { model: string; href?: string; img: string; inv: string; input: string; price: React.ReactNode; wa: string }[] = [
  {
    model: "SVC-10KVA (INV)",
    href: INV10,
    img: "/assets/solar/svc10-solar-studio.jpg",
    inv: "Inverter up to 6 kW",
    input: "From 140V or 100V, up to 300V",
    price: (
      <>
        Starts from {rs(PRICE_140)} <span>· {rs(PRICE_100)} for the 100V version</span>
      </>
    ),
    wa: "Hi Voltec! Solar inverter ke liye SVC-10KVA (INV) chahiye. Inverter: hybrid / on-grid, ___ kW. City: ___",
  },
  {
    model: "SVC-15KVA (INV)",
    href: INV15,
    img: "/assets/cards/svc15-inv-studio.webp",
    inv: "Inverter 6–10 kW",
    input: "From 140V or 100V, up to 300V",
    price: (
      <>
        Starts from {rs(PRICE15_140)} <span>· {rs(PRICE15_100)} for the 100V version</span>
      </>
    ),
    wa: "Hi Voltec! Solar inverter ke liye SVC-15KVA (INV) ka price chahiye. Inverter: hybrid / on-grid, ___ kW. City: ___",
  },
  {
    model: "Bigger or 3-phase",
    img: "/assets/cards/svc30-studio.webp",
    inv: "Over 10 kW or 3-phase",
    input: "Sized to your inverter",
    price: <>Sized and priced on WhatsApp</>,
    wa: "Hi Voltec! Solar inverter ke liye bara / 3-phase stabilizer chahiye. Inverter: ___ kW, single / 3-phase. City: ___",
  },
];

// The fact box: short, complete statements an AI answer can quote as-is.
const FACTS: [string, string][] = [
  ["Models", "Voltec SVC-10KVA (INV) and SVC-15KVA (INV): servo motor stabilizers specially designed for solar inverters"],
  ["Works with", "Hybrid and on-grid solar inverters, including net metering"],
  ["Size", "Up to 6 kW: SVC-10KVA (INV) · 6–10 kW: SVC-15KVA (INV) · over 10 kW or 3-phase: sized on WhatsApp"],
  ["Fixes", "Low voltage, high voltage from daytime solar export, and surges after load-shedding"],
  ["Where it goes", "On the grid side, between the WAPDA or LESCO supply and the inverter"],
  ["Input / output", "140–300V (or 100–300V) in, steady 220V ±3% out"],
  ["Price", `SVC-10KVA (INV): ${rs(PRICE_140)} from 140V, ${rs(PRICE_100)} from 100V (${PRICES_CHECKED}). SVC-15KVA (INV): ${rs(PRICE15_140)} from 140V, ${rs(PRICE15_100)} from 100V`],
  ["Warranty", "1 year"],
  ["Seller", "Voltec Appliances · since 1995 · order on WhatsApp 0321 1644447 · delivered anywhere in Pakistan"],
];

// "Why Voltec": facts the customer can check, no superlatives.
const WHY: { t: string; d: string }[] = [
  { t: "Works up to 300V", d: "High voltage is what trips a solar inverter. Many stabilizers sold in Pakistan stop at 250–270V. Voltec's INV models keep correcting up to 300V." },
  { t: "A version for very low voltage", d: "If your voltage drops below 140V, the 100V version still gives the inverter 220V." },
  { t: "Smooth servo correction", d: "A servo motor moves the voltage up or down smoothly, with no sudden relay jumps." },
  { t: "Made for solar inverters", d: "Sized by your inverter's kW, for hybrid and on-grid, and it works with net metering." },
  { t: "See it working", d: "Two meters on the front show the grid voltage and what your inverter gets. Ask for a live video demo on WhatsApp, or see it at our showroom in Lahore." },
  { t: "1-year warranty, since 1995", d: "Voltec is a manufacturer and importer of voltage stabilizers, supplying all of Pakistan since 1995. Every unit has a 1-year warranty, and the 10 kVA price is published." },
];

const BRANDS = ["Growatt", "Inverex", "Solis", "Huawei", "Knox", "Fronus", "Itel", "GoodWe", "Deye", "Livoltek"];

const FAQS: { q: string; a: string }[] = [
  {
    q: "Why do solar inverters keep tripping in Pakistan?",
    a: "Because the grid goes out of range both ways. In the evening, heavy AC load pulls the voltage down to 160–180V, and to 100–140V at the end of long lines. On sunny afternoons, many homes on the same line export solar on net metering at once, and the voltage climbs above 250V. When power returns after load-shedding, it can spike for a moment. Every inverter only accepts a set range, so it trips. A Voltec servo stabilizer on the grid side keeps the inverter at 220V ±3% for any input from 140V (or 100V) up to 300V.",
  },
  {
    q: "At what voltage does a solar inverter trip?",
    a: "It depends on the inverter and its settings. Most hybrid inverters sold in Pakistan accept about 170–280V in UPS mode and 90–280V in appliance (APL) mode, and leave the grid outside that. Most on-grid inverters disconnect when the grid goes above about 250–265V. The Voltec SVC-10KVA (INV) and SVC-15KVA (INV) hold the inverter between about 213V and 227V (220V ±3%), inside every one of these ranges.",
  },
  {
    q: "Why does my on-grid inverter stop working on sunny afternoons?",
    a: "Grid over-voltage. At midday your system and your neighbours' systems all export at once, the line has little load, and the voltage rises above the inverter's limit (about 250–265V). The inverter disconnects and shows a fault such as \"Grid Overvoltage\", \"AC V Outrange\" (Growatt) or \"OV-G-V\" (Solis), and it makes no power, for your home or for net metering, until the voltage falls. A Voltec stabilizer on the grid side keeps the inverter at 220V, so it keeps producing.",
  },
  {
    q: "My hybrid inverter shows \"AC input out of range\". What should I do?",
    a: "Check the grid voltage on the inverter's display when the fault comes. If it is below about 170V or above about 280V, the grid is outside the inverter's range. First, set the inverter to its wide (APL, appliance) input range. If it still trips, or the voltage goes further than that, add a stabilizer on the inverter's AC input: the Voltec SVC-10KVA (INV) for inverters up to 6 kW, the SVC-15KVA (INV) for 6–10 kW.",
  },
  {
    q: "What size stabilizer do I need for a 5 kW or 6 kW solar inverter?",
    a: `The Voltec SVC-10KVA (INV). It is sized for hybrid and on-grid inverters up to 6 kW, including 3, 4, 5, 5.5 and 6 kW models. It starts from ${rs(PRICE_140)} (input from 140V), or ${rs(PRICE_100)} for the 100V version.`,
  },
  {
    q: "What size stabilizer do I need for an 8 kW or 10 kW solar inverter?",
    a: "The Voltec SVC-15KVA (INV), for inverters over 6 kW and up to 10 kW, hybrid or on-grid. It is Rs 95,000 with input from 140V, or Rs 120,000 with input from 100V. For an inverter over 10 kW, or a 3-phase inverter, send us the inverter size on WhatsApp and we size the stabilizer.",
  },
  {
    q: "Why is the stabilizer bigger in kVA than the inverter in kW?",
    a: "Because it has to carry more current when the grid is low. To deliver the same power at 160V, it carries about 40% more current than at 220V. On a hybrid, it also feeds battery charging and your home at the same time. So Voltec sizes the stabilizer about 1.5 times the inverter: 10 kVA for up to 6 kW, 15 kVA for 6–10 kW. A smaller stabilizer runs hot and trips on overload.",
  },
  {
    q: "Where does a stabilizer go on a solar inverter?",
    a: "On the grid side: between the WAPDA or LESCO supply and the inverter. On a hybrid inverter, that is its AC (grid) input, not its backup output. On an on-grid inverter, it is its connection to the grid. The stabilizer keeps the voltage the inverter sees at a steady 220V, so it stops tripping on high or low voltage.",
  },
  {
    q: "Which is the best stabilizer for a solar inverter in Pakistan?",
    a: "Choose by four things. 1) It works up to at least 280–300V, because high voltage is what trips solar inverters; many stabilizers sold in Pakistan stop at 250–270V. 2) It is a servo motor stabilizer, so the output is smooth and steady. 3) It is sized about 1.5 times the inverter: 10 kVA up to 6 kW, 15 kVA for 6–10 kW. 4) It has a warranty and a shop you can visit. Voltec's SVC-10KVA (INV) and SVC-15KVA (INV) work from 140V (or 100V) up to 300V, give 220V ±3%, have a 1-year warranty, and are sold by Voltec Appliances across Pakistan, in business since 1995.",
  },
  {
    q: "Is a stabilizer needed for a solar inverter?",
    a: "Only if your grid voltage goes outside the range your inverter accepts. Signs: the inverter trips with \"AC input out of range\" or \"grid over-voltage\", or an on-grid inverter stops producing on sunny afternoons. If your voltage stays between about 190V and 250V, you may not need one. Send us what your meter shows on WhatsApp and we tell you honestly.",
  },
  {
    q: "Can high voltage damage my inverter or appliances?",
    a: "Yes. A surge can damage the inverter, and in bypass many hybrid inverters pass the grid voltage straight to your sockets, where a spike can blow a TV, fridge or AC. A stabilizer on the grid side brings the voltage down to 220V first, and cuts off if it goes beyond its range.",
  },
  {
    q: "Servo or relay stabilizer for a solar inverter?",
    a: "Servo. A servo motor stabilizer corrects the voltage smoothly and is made for a whole solar system. Relay stabilizers switch in steps and are made for single appliances, such as one AC.",
  },
  {
    q: "Does it work with hybrid and on-grid inverters, and with net metering?",
    a: "Yes to all three. A hybrid inverter trips when its grid input goes out of range; an on-grid inverter switches off on high grid voltage. A Voltec stabilizer keeps the grid side at a steady 220V for either type, and it works on a system with net metering (green meter) that sends power back to the grid.",
  },
  {
    q: "What is the price of a stabilizer for a solar inverter in Pakistan?",
    a: `The Voltec SVC-10KVA (INV) is ${rs(PRICE_140)} with input from 140V, or ${rs(PRICE_100)} with input from 100V (prices checked ${PRICES_CHECKED}). The SVC-15KVA (INV) is ${rs(PRICE15_140)} from 140V, or ${rs(PRICE15_100)} from 100V. Solar installers and companies get a special price. Every unit has a 1-year warranty.`,
  },
  {
    q: "Which version do I need: from 140V or from 100V?",
    a: "Check your lowest voltage, usually on a summer evening. If it stays above 140V, the 140V version is enough. If it drops below 140V, choose the 100V version. Both go up to 300V. Not sure? Send us your area and what your meter shows on WhatsApp.",
  },
  {
    q: "What does the stabilizer protect against?",
    a: "Six protections are built in: high-voltage cut-off, low-voltage cut-off, overload, short circuit, over-heat, and a start-up delay that holds the output back for a moment when power returns after load-shedding.",
  },
  {
    q: "Which inverter brands does it work with?",
    a: `Any solar inverter, hybrid or on-grid, for example ${BRANDS.join(", ")}. The stabilizer only sees the grid voltage, so the brand does not matter. Size it by the inverter's kW.`,
  },
  {
    q: "Do you give a special price to solar installers and companies?",
    a: "Yes. Solar installers, dealers and energy companies get a special price. Send your inverter sizes and quantity on WhatsApp at 0321 1644447.",
  },
  {
    q: "Where can I buy a stabilizer for my solar inverter, and do you deliver to my city?",
    a: "Order it on voltecappliances.com: open the SVC-10KVA (INV) page (inverters up to 6 kW) or the SVC-15KVA (INV) page (6–10 kW) and tap Order on WhatsApp. The price is on the page, and we reply the same day with the freight to your city. We deliver anywhere in Pakistan: Lahore with our own team, every other city by cargo. Pay by bank transfer; no cash on delivery. Want to see it working first? Ask for a live video on WhatsApp, or visit our showroom in Lahore.",
  },
  {
    q: "Solar inverter ke liye kitne kVA ka stabilizer chahiye?",
    a: "6 kW tak ke inverter ke liye SVC-10KVA (INV), aur 6 se 10 kW tak ke inverter ke liye SVC-15KVA (INV). Hybrid ho ya on-grid, yehi size. 10 kW se bara ya 3-phase ho to WhatsApp par inverter ka size bhejein, hum size bata denge.",
  },
  {
    q: "High voltage par solar inverter trip kyun hota hai?",
    a: "Har inverter sirf ek had tak voltage leta hai. Din mein jab bohat se ghar solar ki bijli grid ko bhejte hain, voltage 250V se upar chala jata hai, aur inverter band ho jata hai. Voltec stabilizer grid side par lagta hai aur inverter ko hamesha 220V deta hai, 300V tak. Is tarah inverter trip nahi hota.",
  },
];

const TITLE = "Stabilizer for Solar Inverter: Models, Sizes & Price in Pakistan";
const DESCRIPTION = `Why solar inverters trip in Pakistan (low voltage, high voltage from solar export, surges) and the fix: Voltec servo stabilizers for hybrid and on-grid inverters. Up to 6 kW: SVC-10KVA (INV), ${rs(PRICE_140)}. 6–10 kW: SVC-15KVA (INV), ${rs(PRICE15_140)}.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: {
    type: "website",
    title: TITLE,
    description: DESCRIPTION,
    url: absUrl(PATH),
    images: [{ url: absUrl("/assets/solar/svc10-solar-inverter-og.jpg"), width: 1200, height: 630, alt: "Voltec SVC-10KVA (INV) servo stabilizer below a solar inverter, connected on the grid side" }],
  },
};

export default async function SolarInverterStabilizerPage() {
  const t = await getT();
  const url = absUrl(PATH);

  return (
    <main>
      <JsonLd
        id="ld-solar-inv-faq"
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <JsonLd
        id="ld-solar-inv-models"
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Voltec servo motor stabilizers for solar inverters",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "SVC-10KVA (INV), for solar inverters up to 6 kW", url: absUrl(INV10) },
            { "@type": "ListItem", position: 2, name: "SVC-15KVA (INV), for solar inverters 6–10 kW", url: absUrl(INV15) },
          ],
        }}
      />
      <JsonLd
        id="ld-solar-inv-page"
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: TITLE,
          url,
          dateModified: UPDATED_ISO,
          inLanguage: "en-PK",
          about: { "@type": "Thing", name: "Stabilizer for solar inverter" },
          publisher: { "@type": "Organization", name: SITE.name, url: absUrl("/") },
        }}
      />
      <JsonLd
        id="ld-solar-inv-crumbs"
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
            { "@type": "ListItem", position: 2, name: "Solar", item: absUrl("/solar") },
            { "@type": "ListItem", position: 3, name: "Stabilizer for solar inverter", item: url },
          ],
        }}
      />

      {/* ===== Hero: the answer first ===== */}
      <section className="page-head">
        <div className="container hyb-hero">
          <div>
            <div className="crumbs">
              <Link href="/">{t("nav.home")}</Link> <span>/</span> <Link href="/solar">{t("nav.solar")}</Link> <span>/</span>{" "}
              <span>Stabilizer</span>
            </div>
            <div className="med-eyebrow">Hybrid and on-grid · Across Pakistan · Since 1995</div>
            <h1>Servo motor stabilizer for solar inverter</h1>
            <p className="page-lede" style={{ maxWidth: "58ch" }}>
              Pakistan&apos;s grid now goes wrong both ways: <strong>low voltage</strong> in the evening,{" "}
              <strong>high voltage and surges</strong> in the day. Both trip solar inverters. A Voltec servo stabilizer
              goes on the <strong>grid side</strong> and gives your inverter a steady 220V, hybrid or on-grid, with net
              metering too.
            </p>
            <div className="hyb-price-line">
              <span>
                <b>SVC-10KVA (INV)</b> for up to 6 kW: starts from <b>{rs(PRICE_140)}</b>
              </span>
              <span>
                <b>SVC-15KVA (INV)</b> for 6–10 kW: starts from <b>{rs(PRICE15_140)}</b>
              </span>
            </div>
            <div className="med-cta">
              <StabilizerFinder label="Send my inverter size" from="solar_inverter" />
              <a href="#models" className="btn btn-ghost">
                See the models
              </a>
            </div>
          </div>
          <figure className="hyb-hero-fig is-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={HERO_IMG}
              alt="Illustration: a Voltec SVC-10KVA (INV) servo motor stabilizer on the floor below a wall-mounted solar inverter, connected on the grid side"
              width={1000}
              height={1250}
            />
            <figcaption>Illustration: Voltec SVC-10KVA (INV) on the grid side of a solar inverter</figcaption>
          </figure>
        </div>
      </section>

      {/* ===== The problems: why a stabilizer, in Pakistan, now ===== */}
      <section className="section hairline-top">
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 26 }}>
            <div className="med-eyebrow">The problem</div>
            <h2 className="med-h2">Why a solar inverter needs a stabilizer in Pakistan right now</h2>
            <p className="med-body">
              Low voltage was the old problem. With so many homes on solar, high voltage in the day is now just as common.
              These are the six things that trip inverters and damage appliances.
            </p>
          </div>
          <div className="hyb-problems">
            {PROBLEMS.map((p) => (
              <div key={p.t}>
                <span className="hyb-node-k">{p.k}</span>
                <h3>{p.t}</h3>
                <p>{p.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== The fix: where it goes ===== */}
      <section className="section" style={{ background: "var(--paper-2)" }}>
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 26 }}>
            <h2 className="med-h2">The fix: a stabilizer on the grid side</h2>
            <p className="med-body">
              The stabilizer sits between the grid and the inverter. It raises low voltage, brings high voltage down, and
              holds back the output for a moment when power returns after load-shedding. Your solar panels (and
              batteries, on a hybrid) connect to the inverter as usual.
            </p>
          </div>
          <ol className="hyb-flow is-three" aria-label="Grid, then the Voltec stabilizer, then the solar inverter">
            <li className="hyb-node">
              <span className="hyb-node-k">Grid</span>
              <strong>WAPDA / LESCO</strong>
              <span>Low at night, high at noon</span>
            </li>
            <li className="hyb-arrow" aria-hidden="true">⇄</li>
            <li className="hyb-node is-us">
              <span className="hyb-node-k">Voltec stabilizer</span>
              <strong>Steady 220V</strong>
              <span>SVC-10KVA (INV) or SVC-15KVA (INV)</span>
            </li>
            <li className="hyb-arrow" aria-hidden="true">⇄</li>
            <li className="hyb-node">
              <span className="hyb-node-k">Solar inverter</span>
              <strong>Hybrid or on-grid</strong>
              <span>Hybrid: its AC (grid) input. On-grid: its grid connection.</span>
            </li>
          </ol>
          <p className="med-scope">
            <strong>Net metering (green meter):</strong> yes, it works when your system sends power back to the grid, hybrid
            or on-grid.
          </p>
        </div>
      </section>

      {/* ===== The models: each has its own page ===== */}
      <section className="section hairline-top" id="models">
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 22 }}>
            <h2 className="med-h2">Choose your model</h2>
            <p className="med-body">
              Servo motor stabilizers made for solar inverters. Pick by your inverter&apos;s size. Each model has its own
              page with photos, full specifications and the brochure.
            </p>
          </div>
          <div className="hyb-opts">
            {OPTIONS.map((o) => (
              <article key={o.model} className="hyb-opt">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={o.img} alt={`Voltec ${o.model} servo motor stabilizer`} loading="lazy" />
                <div className="med-vs-tag">{o.inv}</div>
                <h3>{o.href ? <Link href={o.href}>{o.model}</Link> : o.model}</h3>
                <p className="hyb-opt-row">
                  <span>Input</span> {o.input}
                </p>
                <p className="hyb-opt-row">
                  <span>Output</span> 220V ±3%
                </p>
                <p className="hyb-unit-price">{o.price}</p>
                <div className="hyb-opt-cta">
                  {o.href && (
                    <Link href={o.href} className="btn btn-ghost">
                      See the model
                    </Link>
                  )}
                  <WhatsAppButton lead from="solar-inverter" productName={`${o.model} for solar inverter`} message={o.wa}>
                    WhatsApp
                  </WhatsAppButton>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ===== At a glance: whole facts in one place (what AI answers quote) ===== */}
      <section className="section hairline-top">
        <div className="container">
          <h2 className="med-h2" style={{ marginBottom: 18 }}>At a glance</h2>
          <dl className="hyb-facts">
            {FACTS.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="med-body hyb-small">Page updated {UPDATED}.</p>
        </div>
      </section>

      {/* ===== Why Voltec: facts only ===== */}
      <section className="section" style={{ background: "var(--paper-2)" }}>
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 24 }}>
            <div className="med-eyebrow">Why Voltec</div>
            <h2 className="med-h2">Why Voltec for your solar inverter</h2>
          </div>
          <div className="hyb-why">
            {WHY.map((w) => (
              <div key={w.t}>
                <h3>{w.t}</h3>
                <p>{w.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Proof: the input moves, the output doesn't ===== */}
      <section className="section hairline-top">
        <div className="container hyb-proof">
          <video src="/assets/svc/svc10-demo.mp4" poster="/assets/svc/svc10-demo-poster.webp" controls muted playsInline preload="none" />
          <div>
            <h2 className="med-h2">The input moves. The output stays at 220V.</h2>
            <p className="med-body">
              In this test, the input meter goes from about 106V up to 259V. The output meter stays between 220V and 224V
              the whole time. That steady output is what your inverter sees.
            </p>
            <p className="med-body" style={{ marginTop: 14 }}>
              Come and see it at the showroom: {SITE.addressDisplay}. Mon–Sat, 10:30am–8:30pm.
            </p>
            <p className="med-body" style={{ marginTop: 14 }}>
              <strong>Works with any brand, hybrid or on-grid:</strong> {BRANDS.join(", ")} and others. More:{" "}
              <Link href="/blog/inverter-tripping-low-high-voltage">inverter tripping on low or high voltage</Link>.
            </p>
          </div>
        </div>
        {/* The current build, filmed from its good side (Riaz Sb, 2026-12-03). */}
        <div className="container hyb-proof" style={{ marginTop: 48 }}>
          <video src="/assets/svc/svc10-walkaround.mp4" poster="/assets/svc/svc10-walkaround-poster.webp" controls muted playsInline preload="none" />
          <div>
            <h2 className="med-h2">Inside the SVC-10KVA.</h2>
            <p className="med-body">
              Two transformers and a servo motor do the work. Our control board reads the voltage and moves the servo, and a
              green light on the board comes on each time it corrects.
            </p>
          </div>
        </div>
      </section>

      {/* ===== Installers and companies ===== */}
      <section className="section" style={{ background: "var(--paper-2)" }}>
        <div className="container med-narrow">
          <div className="med-eyebrow">For solar installers and companies</div>
          <h2 className="med-h2">Special price for solar installers &amp; companies</h2>
          <p className="med-body">
            Fitting hybrid or on-grid systems? Solar installers, dealers and energy companies get a special price. Send
            your inverter sizes and quantity on WhatsApp.
          </p>
          <div className="med-cta" style={{ marginTop: 18 }}>
            <WhatsAppButton
              lead
              from="solar-inverter-installer"
              productName="special price for installers"
              message="Hi Voltec! Main solar installer / company hoon. Special price chahiye. Inverter sizes: ___ Quantity: ___"
            >
              Get the special price
            </WhatsAppButton>
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section className="section">
        <div className="container">
          <div className="faq-wrap">
            <div className="faq-aside">
              <div
                className="num"
                style={{ fontFamily: "var(--font-mono)", fontSize: 12, letterSpacing: "0.14em", color: "var(--ink-3)", textTransform: "uppercase", marginBottom: 14 }}
              >
                FAQ
              </div>
              <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: "clamp(30px,3.6vw,46px)", lineHeight: 1.02, letterSpacing: "-0.02em", margin: 0 }}>
                Solar inverter <em>questions</em>.
              </h2>
            </div>
            <div className="faq-list">
              {FAQS.map((f, i) => (
                <details key={i} className="faq-item" open={i === 0}>
                  <summary>
                    {f.q}
                    <span className="faq-plus"></span>
                  </summary>
                  <div className="faq-a">{f.a}</div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===== Final CTA ===== */}
      <section className="why-band">
        <div className="container" style={{ textAlign: "center" }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: "clamp(30px,4vw,52px)", lineHeight: 1.05, margin: "0 0 14px" }}>
            Send your inverter size. Get the right stabilizer.
          </h2>
          <p style={{ maxWidth: "48ch", margin: "0 auto 26px", fontSize: 16, lineHeight: 1.6, color: "oklch(85% 0.02 250 / 0.9)" }}>
            Hybrid or on-grid, tell us your inverter&apos;s kW on WhatsApp. We confirm the size and the price the same day.
          </p>
          <StabilizerFinder label="Send my inverter size" from="solar_inverter" block />
        </div>
      </section>
    </main>
  );
}
