import type { Metadata } from "next";
import Link from "next/link";
import WhatsAppButton from "@/components/WhatsAppButton";
import JsonLd from "@/components/JsonLd";
import { absUrl, SITE } from "@/lib/site";
import { getT } from "@/lib/i18n-server";

// Solutions → Business / Bulk / Tenders. The B2B landing page and Google Search
// ad destination. Covers the full at-scale offering — voltage stabilizers
// (servo / IGBT / 3-phase industrial) and imported lithium cells & energy
// storage — for industry, corporates, dealers and government tenders. Nationwide.
// Capture = WhatsApp quote (load/kVA + city + tender), fires `lead`.

const B2B_WA =
  "your business/bulk supply — please share specs, documentation and pricing. Requirement: ___ (stabilizer kVA / lithium batteries / cells / energy storage), city ___ (tender / corporate / dealer)";

const PILLARS: { id: string; title: string; body: string; points: string[] }[] = [
  {
    id: "stabilizers",
    title: "Voltage stabilizers — every technology",
    body: "Servo (SVC) for whole buildings and heavy 3-phase for plants — raw material imported and customised for Pakistan's grid, assembled in our own factory — plus our own AVR relay stabilizers for single machines. Solid-state SCR and IGBT units are coming soon — pre-orders are open.",
    points: ["Servo (SVC) — 10–500 kVA, assembled in our own factory", "SCR / IGBT solid-state — coming soon, pre-order open", "AVR relay — single appliances & machines", "High-quality copper coil, 1-year warranty"],
  },
  {
    id: "energy-storage",
    title: "Lithium batteries, cells & energy storage",
    body: "Authorised EVE distributor and direct importer of genuine Grade-A EVE LiFePO4 cells — capacity-matched and QR-traceable — for battery pack assemblers, dealers and factories building lithium batteries in Pakistan. Supplied by the carton, in volume.",
    points: ["Grade-A EVE LiFePO4 LF100LA (100Ah)", "For pack assemblers, dealers & battery factories", "Solar & UPS energy-storage banks", "Bulk / dealer pricing on request"],
  },
  {
    id: "industrial",
    title: "3-phase industrial systems",
    body: "SJW-series three-phase servo stabilizers from 30 kVA to 200 kVA, and bigger to order — assembled in our own factory, fixed locally by our own engineers, 1-year warranty. No months of waiting for an import.",
    points: ["30 · 40 · 50 · 60 · 65 · 75 · 100 · 150 · 200 kVA", "380–400 V ±3% output, each phase corrected", "Custom input range or size: we import to order", "Install, bypass & service contracts"],
  },
];

const SIZES: { kva: string; note: string; href: string }[] = [
  { kva: "50–60 kVA", note: "Workshops, CNC & laser lines, cold storage · from Rs 340,000", href: "/industrial/50-kva-stabilizer" },
  { kva: "65–75 kVA", note: "Injection moulding, printing presses, hospital imaging", href: "/industrial/75-kva-stabilizer" },
  { kva: "100–200 kVA", note: "Mid-size and large factories, textile & processing units", href: "/industrial/100-kva-stabilizer" },
];

const TENDER: { title: string; desc: string }[] = [
  { title: "Complete tender documentation", desc: "Technical specifications, datasheets and compliance papers prepared for public-sector and corporate tenders." },
  { title: "Engineer-led sizing", desc: "Send your load list, single-line diagram or BOQ — our engineers spec the exact stabilizer rating or cell/pack configuration." },
  { title: "Bulk, dealer & institutional supply", desc: "Multi-unit rollouts and volume orders — stabilizers or lithium cells — built to order with a firm delivery schedule and warranty." },
  { title: "Proven on the ground", desc: "We have solved three-phase voltage problems for plants like K&N's in Kasur — references available on request." },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: "Do you supply for government or corporate tenders?",
    a: "Yes. Voltec is a nationwide importer and manufacturer, in business since 1995, supplying industrial, corporate and institutional buyers across Pakistan. We prepare complete tender documentation — specifications, datasheets and compliance papers — and quote against your BOQ, for stabilizers and for lithium batteries, cells and energy storage. Message us your requirement and we respond with specs and pricing.",
  },
  {
    q: "What size three-phase stabilizer does my factory or project need?",
    a: "Add the running kW of your machines and multiply by about 1.6–2 for kVA (power factor plus motor start-up). Voltec SJW-series three-phase servo stabilizers come in 30 to 200 kVA, assembled in our own factory, and bigger or custom sizes are built to order. See sizes and prices at voltecappliances.com/industrial/3-phase-servo-stabilizer, or send your load list on WhatsApp and our engineers will size and quote it.",
  },
  {
    q: "Are your lithium cells genuine EVE, and can you supply in bulk?",
    a: "Yes — genuine Grade-A EVE LiFePO4 LF100LA (100Ah) cells, QR-traceable and capacity-matched, supplied by the carton to battery pack assemblers, dealers and battery factories. We handle volume and dealer orders for solar and UPS lithium batteries and energy storage. Message us your quantity and we will quote.",
  },
  {
    q: "Do you deliver, install and service across Pakistan?",
    a: "Yes. We supply, install and service industrial systems — bypass cabinets, remote monitoring and planned engineer visits — and deliver and commission across Pakistan. Built-to-order lead time depends on capacity and configuration.",
  },
];

export const metadata: Metadata = {
  title: "Voltage Stabilizers, Lithium Cells & Industrial Power — Bulk & Tenders | Voltec",
  description:
    "Importer & manufacturer since 1995 — voltage stabilizers (servo, 3-phase 50–500 kVA+), genuine EVE Grade-A LiFePO4 lithium batteries and cells for solar energy storage. Bulk, dealer, corporate & government tender supply across Pakistan. Full documentation, install & service.",
  alternates: { canonical: "/industrial" },
  openGraph: {
    type: "website",
    title: "Voltage Stabilizers, Lithium Cells & Industrial Power — Bulk & Tenders | Voltec",
    description:
      "Servo & 3-phase stabilizers plus EVE Grade-A lithium batteries, cells & energy storage. Corporate, dealer & government tender supply nationwide. Since 1995.",
    url: absUrl("/industrial"),
  },
};

export default async function IndustrialPage() {
  const t = await getT();

  return (
    <main>
      <JsonLd
        id="ld-industrial-faq"
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />

      {/* ===== Hero ===== */}
      <section className="page-head">
        <div className="container">
          <div className="crumbs">
            <Link href="/">{t("nav.home")}</Link> <span>/</span> <span>{t("nav.solutions")}</span>{" "}
            <span>/</span> <span>Business &amp; Tenders</span>
          </div>
          <div className="ac-hero">
            <div>
              <div className="med-eyebrow">For industry, corporates, dealers &amp; tenders</div>
              <h1>Stabilizers, lithium cells &amp; industrial power — at scale</h1>
              <p className="page-lede">
                A nationwide <strong>manufacturer &amp; importer since 1995</strong>. We import the raw material,
                customised for Pakistan&apos;s grid, and assemble servo and heavy 3-phase stabilizers in our
                own factory — so any issue is fixed locally — and directly import genuine <strong>Grade-A EVE lithium cells</strong> and energy-storage
                systems. We supply industry, corporates, dealers and government tenders nationwide,
                with full documentation, installation and service.
              </p>
              <div className="med-cta">
                <WhatsAppButton productName={B2B_WA} lead>
                  Request a quote <span className="arrow" style={{ marginLeft: 4 }}>→</span>
                </WhatsAppButton>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="ac-hero-img"
              src="/assets/factory-1.jpg"
              alt="Voltec industrial power equipment — 3-phase stabilizers and lithium batteries for energy storage"
            />
          </div>
        </div>
      </section>

      {/* ===== Trust strip ===== */}
      <section className="section hairline-top hairline-bot">
        <div className="container">
          <div className="med-stats">
            <div className="med-stat"><strong>1995</strong><span>Importer &amp; maker since</span></div>
            <div className="med-stat"><strong>100–500kVA+</strong><span>Stabilizers built to order</span></div>
            <div className="med-stat"><strong>Grade-A</strong><span>Genuine EVE LiFePO4</span></div>
            <div className="med-stat"><strong>24/7</strong><span>Industrial duty</span></div>
          </div>
        </div>
      </section>

      {/* ===== What we supply — three pillars ===== */}
      <section className="section">
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 28 }}>
            <h2 className="med-h2">What we supply at scale</h2>
            <p className="med-body">
              One partner for power quality and storage — assembled in our own factory or imported, stocked, delivered and serviced across Pakistan,
              quoted against your load, BOQ or tender.
            </p>
          </div>
          <div className="med-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 22 }}>
            {PILLARS.map((p) => (
              <div id={p.id} key={p.id} style={{ border: "1px solid var(--rule-strong)", borderRadius: 16, padding: "24px 22px", background: "#fff", scrollMarginTop: 90 }}>
                <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: 23, margin: "0 0 8px" }}>{p.title}</h3>
                <p style={{ fontSize: 14.5, lineHeight: 1.55, color: "var(--ink-2)", margin: "0 0 14px" }}>{p.body}</p>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                  {p.points.map((pt) => (
                    <li key={pt} style={{ display: "flex", gap: 9, alignItems: "flex-start", fontSize: 14, color: "var(--ink)" }}>
                      <span style={{ color: "var(--accent)", fontWeight: 700 }}>✓</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Industrial capacity lineup ===== */}
      <section className="section hairline-top">
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 28 }}>
            <h2 className="med-h2">3-phase stabilizers — sized to your load</h2>
            <p className="med-body">
              Assembled in our own factory against your connected load, with headroom for motor start-up. Not sure
              of the size? Send us your load list or single-line diagram and our engineers size it — free.
            </p>
          </div>
          <div className="med-sizes">
            {SIZES.map((s) => (
              <Link href={s.href} className="med-vs-card is-win" key={s.kva} style={{ color: "inherit", textDecoration: "none" }}>
                <div className="med-vs-tag">3-phase SJW</div>
                <div className="med-size-kva">{s.kva}</div>
                <p style={{ margin: "8px 0 0", fontSize: 15.5, lineHeight: 1.5, color: "var(--ink-2)" }}>{s.note}</p>
              </Link>
            ))}
          </div>
          <p className="med-scope">
            Every size, with what it runs and its price: <Link href="/industrial/3-phase-servo-stabilizer">3-phase servo stabilizers for factories</Link>.
            Custom input range or cabinet? We import the parts and build it to order.
          </p>
        </div>
      </section>

      {/* ===== Built for tenders & procurement ===== */}
      <section className="section" style={{ background: "var(--paper-2)" }}>
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 28 }}>
            <h2 className="med-h2">Built for tenders &amp; procurement</h2>
            <p className="med-body">
              We work the way procurement teams need us to — certified paperwork, engineer-led
              sizing, and a supplier that stands behind every unit.
            </p>
          </div>
          <div className="med-grid">
            {TENDER.map((v) => (
              <div className="med-grid-item" key={v.title} style={{ alignItems: "flex-start" }}>
                <span className="med-check" aria-hidden="true">✓</span>
                <span>
                  <strong>{v.title}</strong>
                  <br />
                  <span style={{ color: "var(--ink-2)", fontSize: 14.5 }}>{v.desc}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="med-cta" style={{ marginTop: 26 }}>
            <WhatsAppButton productName={B2B_WA} lead>
              Send us your tender, BOQ or load list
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
                Procurement <em>questions</em>.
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
            Get a quote for your project or tender.
          </h2>
          <p style={{ maxWidth: "54ch", margin: "0 auto 26px", fontSize: 16, lineHeight: 1.6, color: "oklch(85% 0.02 250 / 0.9)" }}>
            Message us what you need — stabilizer kVA, lithium batteries or cells — your city,
            and any tender or BOQ details. Our engineers reply with specs, documentation and pricing,
            usually the same day.
          </p>
          <WhatsAppButton productName={B2B_WA} variant="light" lead>
            Request a quote on WhatsApp
          </WhatsAppButton>
          <p style={{ marginTop: 16, fontSize: 14, color: "oklch(80% 0.02 250 / 0.8)" }}>
            Or call our engineers: {SITE.phoneDisplay}
          </p>
        </div>
      </section>
    </main>
  );
}
