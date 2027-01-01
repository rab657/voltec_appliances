import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import WhatsAppButton from "@/components/WhatsAppButton";
import ShowroomMap from "@/components/ShowroomMap";
import InquireLink from "@/components/InquireLink";
import { absUrl, SITE } from "@/lib/site";
import { getT } from "@/lib/i18n-server";

// "Voltage stabilizer price in Pakistan" — the page that answers the search.
//
// WHY (2026-11-11 audit): "voltage stabilizer pakistan" is the biggest Google Ads
// keyword (AED 431, 410 clicks) and matches "voltage stabilizer price in pakistan"
// searches, but it landed on /industrial, scored Quality Score 4 with a
// below-average landing page, and ranked ~50 organically. Price is 70% of every
// WhatsApp question, and the pages answer engines quote are the ones with a dated
// price table. Raheel: "super optimize for this keyword" — focus cities Lahore,
// Islamabad, Rawalpindi and KPK.
//
// PRICES: inquiry-only (Raheel, 2026-11-11), EXCEPT the servo 10 kVA, which he made
// public on 2026-12-02: Rs 90,000 with input from 140V, Rs 95,000 from 100V. Every
// other row ends in an Inquire link that opens WhatsApp with the model named. Ads
// still never print a price. No IGBT/SCR rows — not in stock yet.

// Prices public since 2026-12-04 (Raheel: "all prices can go public… whatever is available").
// Same figures as lib/products.ts, lib/ac-products.ts and the WhatsApp assistant's price list.
type Row = { use: string; model: string; handles: string; href: string; price?: string; note?: string };

const ROWS: Row[] = [
  { use: "One AC (1 or 1.5 ton), voltage drops to 150V", model: "Voltec A-100 R2", handles: "10,000 W, inverter AC", href: "/products/vt-avr-a100-r2", price: "Rs 24,000" },
  { use: "One AC, voltage drops to 120V", model: "Voltec A-100 R3", handles: "10,000 W, inverter and normal AC", href: "/products/vt-avr-a100-r3", price: "Rs 29,000" },
  { use: "One AC, voltage drops to 100V", model: "Voltec A-100 R4", handles: "10,000 W, severe low-voltage areas", href: "/products/vt-avr-a100-r4", price: "Rs 32,000" },
  { use: "TV, computer, router or one fridge", model: "Servo (SVC) 1 kVA", handles: "220V ±3%, single-phase", href: "/products/vt-svc-1k", price: "Rs 14,000" },
  { use: "Loads up to 6 kW: a solar inverter up to 6 kW, CNC or laser machine", model: "Servo (SVC) 10 kVA", handles: "220V ±3%, input from 140V (Rs 90,000) or from 100V (Rs 95,000)", href: "/products/vt-svc-10k", price: "Rs 90,000", note: "from 140V" },
  { use: "Loads of 6–10 kW: a 6–10 kW solar inverter, CNC or laser machine", model: "Servo (SVC) 15 kVA", handles: "220V ±3%, input from 140V (Rs 95,000) or from 100V (Rs 120,000)", href: "/products/vt-svc-15k", price: "Rs 95,000", note: "from 140V" },
  { use: "Very weak line: works from 60V", model: "Servo (SVC) 30 kVA ultra low voltage", handles: "60–250V in, 220V ±3% out, single-phase", href: "/products/vt-svc-30k-60v", price: "Rs 250,000" },
  { use: "A workshop or machine shop of 12–18 kW on three-phase", model: "SJW 3-phase 30 kVA", handles: "6 coils, each phase corrected, set to your line", href: "/products/vt-ind-30k", price: "Rs 280,000" },
  { use: "Factory or any three-phase load", model: "SJW9 Series 3-phase 50 kVA", handles: "220–490V 3-phase in, 380–400V ±3% out", href: "/products/vt-ind-50k", price: "Rs 340,000" },
  { use: "Laser or CNC machines, a factory line on three-phase", model: "SJW 3-phase 60 kVA", handles: "220–490V in, 380V ±3% out, buck & boost, double transformer", href: "/products/vt-ind-60k", price: "Rs 450,000" },
  { use: "Printing press, moulding machines, a factory line of 38–45 kW", model: "SJW 3-phase 75 kVA", handles: "220–490V in, 380–400V ±3% out, each phase corrected, phase-failure cut-off", href: "/products/vt-ind-75k", price: "Rs 515,000" },
  { use: "A factory or mill of 50–60 kW", model: "SJW9 Series 3-phase 100 kVA", handles: "220–490V in, 380–400V ±3% out, 9 coils, phase-failure cut-off", href: "/products/vt-ind-100k", price: "Rs 850,000" },
];

const QUOTED = "5, 7 and 20 kVA servo, three-phase 200 and 500 kVA, and the A-25 and A-50 for a fridge or small AC";

const FAQS: { q: string; a: string }[] = [
  {
    q: "What is the price of a voltage stabilizer in Pakistan?",
    a: "Voltec prices (December 2026, 1-year warranty on all): Servo (SVC) 1 kVA Rs 14,000. AC stabilizers A-100 R2 Rs 24,000, R3 Rs 29,000, R4 Rs 32,000. Servo (SVC) 10 kVA Rs 90,000 (input from 140V) or Rs 95,000 (from 100V). Servo 15 kVA Rs 95,000 (from 140V) or Rs 120,000 (from 100V). Servo 30 kVA for very low voltage (works from 60V) Rs 250,000. Three-phase SJW 50 kVA Rs 340,000 and 60 kVA Rs 450,000. Other sizes: send the size and your city on WhatsApp and we reply the same day.",
  },
  {
    q: "Why is a Voltec stabilizer worth its price?",
    a: "It protects equipment worth many times its price. Every Voltec servo stabilizer has a high-quality copper coil and holds 220V ±3%. The 10 and 15 kVA have a double coil (buck and boost) and keep correcting up to 300V, where many units cut off at 250–270V. You see it tested live before you pay, and it carries a 1-year warranty serviced by our own team. Voltec has been in the stabilizer business since 1995.",
  },
  {
    q: "What is the price of a 10 kVA servo stabilizer?",
    a: "Rs 90,000 with input from 140V, or Rs 95,000 with input from 100V (December 2026). The Voltec servo (SVC) 10 kVA is single-phase, holds 220V ±3%, has copper windings, and runs two inverter ACs plus the rest of a home, or a solar inverter up to 6 kW. 1-year warranty.",
  },
  {
    q: "What is the price of a stabilizer for a 1.5 ton AC?",
    a: "The Voltec A-100 is built for one 1 or 1.5 ton AC, and all three versions are 10,000 W. Choose by how low your voltage falls: R2 works from 150V (Rs 24,000), R3 from 120V (Rs 29,000) and R4 from 100V (Rs 32,000). 1-year warranty. Order on WhatsApp for delivery anywhere in Pakistan, or online with bank transfer in Lahore.",
  },
  {
    q: "Why do stabilizer prices differ so much between shops?",
    a: "Four things decide the price: how much copper is inside (some units use aluminium), the true kVA it can carry, how wide the input voltage range is, and who repairs it afterwards. Before you compare prices, compare the weight, the winding material, the input range on the nameplate and the warranty.",
  },
  {
    q: "Do you deliver to Islamabad, Rawalpindi and Peshawar?",
    a: "Yes. We deliver anywhere in Pakistan, including Islamabad, Rawalpindi, Peshawar and all of Khyber Pakhtunkhwa, by cargo. Freight is extra and is written on your quote. Send your city and the model on WhatsApp and we reply with the total.",
  },
  {
    q: "How do I pay, and is there a warranty?",
    a: "You pay by bank transfer, or at the showroom if you collect. We do not offer cash on delivery. Every Voltec stabilizer carries a 1-year warranty and is serviced by our own team.",
  },
  {
    q: "Which size stabilizer do I need?",
    a: "Size a servo stabilizer by your load in kW: 10 kVA for loads up to 6 kW, 15 kVA for 6–10 kW. The same rule works for a solar inverter, hybrid or on-grid: 10 kVA for an inverter up to 6 kW, 15 kVA for 6–10 kW (see voltecappliances.com/stabilizer-for-solar-inverter), and for CNC and laser machines. For one AC, use the A-100. For your exact load, use the free size calculator at voltecappliances.com/stabilizer-size-calculator, or send your appliance list on WhatsApp and we will size it.",
  },
  {
    q: "What is a servo stabilizer, and is it better than a relay stabilizer?",
    a: "A servo (SVC) stabilizer uses a small motor to move a carbon brush over a copper winding, so it corrects voltage smoothly and holds 220V within about ±3%. A relay stabilizer corrects in steps. For a solar inverter, CNC or laser machines, clinic equipment or any bigger load, choose servo; for one AC, the A-100 relay stabilizer is enough.",
  },
  {
    q: "What is the servo motor stabilizer price in Pakistan?",
    a: "Voltec servo motor stabilizers (December 2026): 1 kVA Rs 14,000; 10 kVA Rs 90,000 with input from 140V or Rs 95,000 from 100V; 15 kVA Rs 95,000 from 140V or Rs 120,000 from 100V; 30 kVA for very low voltage (from 60V) Rs 250,000; three-phase SJW 50 kVA Rs 340,000 and 60 kVA Rs 450,000. Every Voltec servo stabilizer has a 1-year warranty. For other sizes, WhatsApp +92 321 1644447 with your load and lowest voltage.",
  },
  {
    q: "Does a servo stabilizer protect from high voltage too?",
    a: "Yes. A Voltec servo stabilizer brings high voltage back down to 220V as well as boosting low voltage, and cuts off above its limit to protect your machines.",
  },
];

const TITLE = "Voltage Stabilizer Price in Pakistan (2026) — AC, Servo & 3-Phase";
const DESCRIPTION =
  "Voltage stabilizer prices in Pakistan (December 2026): AC stabilizer from Rs 24,000, 10 kVA servo Rs 90,000, 15 kVA Rs 95,000, 3-phase 50 kVA Rs 340,000. 1-year warranty, order on WhatsApp, delivered anywhere in Pakistan.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/voltage-stabilizer-price-in-pakistan" },
  openGraph: { type: "website", title: TITLE, description: DESCRIPTION, url: absUrl("/voltage-stabilizer-price-in-pakistan") },
};

const cell: React.CSSProperties = { padding: "14px 8px", borderBottom: "1px solid var(--rule)", verticalAlign: "top", textAlign: "left" };
const head: React.CSSProperties = { ...cell, fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ink-3)", borderBottom: "1px solid var(--rule-strong)" };

export default async function StabilizerPricePage() {
  const t = await getT();
  const telStore = `tel:${SITE.phoneStore.replace(/[^+\d]/g, "")}`;

  return (
    <main>
      <JsonLd
        id="ld-price-faq"
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />

      {/* ===== Hero ===== */}
      <section className="page-head">
        <div className="container">
          <div className="crumbs">
            <Link href="/">{t("nav.home")}</Link> <span>/</span> <span>Stabilizer prices</span>
          </div>
          <div className="med-eyebrow">Prices checked December 2026 · 1-year warranty</div>
          <h1>Voltage stabilizer price in Pakistan</h1>
          <p className="page-lede" style={{ maxWidth: "62ch" }}>
            Voltec stabilizers are built a level above ordinary ones: high-quality copper coil, double
            coil and correction up to 300V, tested live in front of you before you pay. Trusted by
            government and defence institutions and Pakistani industry since 1995, and now supplying
            customers across Pakistan.
          </p>
          <div className="med-cta">
            <WhatsAppButton
              lead
              from="price-page"
              productName="stabilizer price"
              message="Hi Voltec! Stabilizer price chahiye. Model ya load: ___ Quantity: ___ City: ___"
            >
              Ask on WhatsApp
            </WhatsAppButton>
            <a href={telStore} className="btn btn-ghost">
              Call the showroom {SITE.phoneStoreDisplay}
            </a>
          </div>
        </div>
      </section>

      {/* ===== Price table ===== */}
      <section className="section hairline-top">
        <div className="container">
          <h2 className="med-h2">What every Voltec price buys</h2>
          <ul className="med-body" style={{ margin: "8px 0 22px", paddingLeft: 20, lineHeight: 1.7 }}>
            <li><strong>High-quality copper coil</strong> and excellent raw materials. Copper runs cooler and lasts.</li>
            <li><strong>Double coil, buck &amp; boost</strong> in the 10 and 15 kVA servo: it raises low voltage and brings high voltage down.</li>
            <li><strong>Keeps correcting up to 300V</strong> (10 and 15 kVA), where many stabilizers cut off at 250–270V and leave you on the bad grid.</li>
            <li><strong>Tested live before you buy:</strong> see it hold 220V on a live WhatsApp video, or at our showroom.</li>
            <li><strong>Trusted since 1995</strong> by government and defence institutions and Pakistani industry; now across Pakistan.</li>
            <li><strong>Excellent customer service:</strong> 1-year warranty, repairs by our own team, WhatsApp support 24/7.</li>
          </ul>
          <h2 className="med-h2">Stabilizer prices</h2>
          {/* Three columns, no minimum width: on a phone the price must be on screen
              without scrolling sideways, so the spec sits under the model name. */}
          <div style={{ marginTop: 18 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 15 }}>
              <thead>
                <tr>
                  <th style={head}>What you want to protect</th>
                  <th style={head}>Model</th>
                  <th style={{ ...head, textAlign: "right", whiteSpace: "nowrap" }}>Price</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.href}>
                    <td style={cell}>{r.use}</td>
                    <td style={cell}>
                      <Link href={r.href}>{r.model}</Link>
                      <span style={{ display: "block", marginTop: 4, fontSize: 13, color: "var(--ink-3)" }}>{r.handles}</span>
                    </td>
                    <td style={{ ...cell, textAlign: "right", whiteSpace: "nowrap" }}>
                      {r.price ? (
                        <>
                          <strong>{r.price}</strong>
                          {r.note && (
                            <span style={{ display: "block", marginTop: 4, fontSize: 12, color: "var(--ink-3)" }}>{r.note}</span>
                          )}
                          <span style={{ display: "block", marginTop: 6 }}>
                            <InquireLink model={r.model} from="price-page" label="Order" />
                          </span>
                        </>
                      ) : (
                        <InquireLink model={r.model} from="price-page" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="med-body" style={{ marginTop: 18 }}>
            We also supply {QUOTED}. Send the size, single or three phase, and your city, and we
            reply with the price the same day.
          </p>
        </div>
      </section>

      {/* ===== What decides the price ===== */}
      <section className="section" style={{ background: "var(--paper-2)" }}>
        <div className="container med-narrow">
          <h2 className="med-h2">What decides the price</h2>
          <p className="med-body">
            <strong>Copper.</strong> A stabilizer is mostly a transformer. More copper costs more and
            runs cooler; some cheap units use aluminium.
          </p>
          <p className="med-body">
            <strong>True capacity.</strong> A 10 kVA unit must carry 10 kVA at low voltage, when the
            current is highest. Compare the weight, not only the label.
          </p>
          <p className="med-body">
            <strong>Input range.</strong> A unit that works from 100V costs more than one that cuts
            off at 150V. Buy for the lowest voltage your area actually gets.
          </p>
          <p className="med-body">
            <strong>Warranty and repair.</strong> Every Voltec stabilizer has a 1-year warranty and is
            serviced by Voltec&apos;s own team.
          </p>
          <p className="med-body">
            More detail: <Link href="/blog/compare-stabilizer-brands-pakistan">how to compare stabilizer brands</Link>{" "}
            and <Link href="/blog/what-size-stabilizer-pakistan-home">what size your home needs</Link>. Not sure of
            your size? Use the <Link href="/stabilizer-size-calculator">stabilizer size calculator</Link>. For a solar
            inverter, hybrid or on-grid, see <Link href="/stabilizer-for-solar-inverter">stabilizer for solar inverter</Link>.
          </p>
        </div>
      </section>

      {/* ===== Buying ===== */}
      <section className="section hairline-top">
        <div className="container med-narrow">
          <h2 className="med-h2">Buying from anywhere in Pakistan</h2>
          <p className="med-body">
            <strong>Order on the website:</strong> tap Order next to the model above, or open its
            product page, and send it on WhatsApp with your city. We reply the same day with the
            price and freight in writing.
          </p>
          <p className="med-body">
            <strong>Delivery:</strong> anywhere in Pakistan. Lahore with our own team; Islamabad,
            Rawalpindi, Peshawar, Karachi and every other city by cargo. Freight is extra and is
            written on your quote.
          </p>
          <p className="med-body">
            <strong>See it working first (optional):</strong> ask for a live test video on WhatsApp,
            or visit the showroom at {SITE.addressDisplay}, Mon–Sat, 10:30am–8:30pm.
          </p>
          <p className="med-body">
            <strong>Payment:</strong> bank transfer, or pay at the showroom when you collect. No cash
            on delivery.
          </p>
          <p className="med-body">
            <strong>Dealers:</strong> dealer terms start at 10 pieces.{" "}
            <Link href="/#dealers">See the dealer offer</Link>.
          </p>
        </div>
      </section>

      <ShowroomMap from="price-page" />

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
                Price <em>questions</em>.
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
    </main>
  );
}
