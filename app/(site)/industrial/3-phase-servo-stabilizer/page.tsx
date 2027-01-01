import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import WhatsAppButton from "@/components/WhatsAppButton";
import { absUrl, SITE } from "@/lib/site";
import { getT } from "@/lib/i18n-server";
import { HUB_PATH, INDUSTRIAL_SIZES, PRICED_SIZES, PRICES_AS_OF, UNPRICED_KVA, priceLine, rs, sizePath } from "@/lib/industrial-sizes";
import { MACHINE_PAGES } from "@/lib/industrial-machines";
import { COMMON_FAQS, FaqBlock, FinalCta, NineCoils, OriginSection, SizingSection } from "@/components/industrial/IndustrialBlocks";

// "Industrial / factory / 3-phase servo voltage stabilizer" — the hub for factory searches.
// WHY (2026-12-30, Raheel): "when someone searches voltage stabilizer for industry, factory, 3 phase
// servo motor, 65kva, 75kva, 100kva = we should come up" + "be better than powerage/titan".
// Research the same day: rivals show up only through resellers (conflicting prices), no one in
// Pakistan has a 65 or 75 kVA page, no sizing method, no local support / lead-time message.
// Owner facts live in lib/industrial-sizes.ts.

const UPDATED = "1 January 2027";
const UPDATED_ISO = "2027-01-01";
const TITLE = "3 Phase Servo Voltage Stabilizer for Factories | Voltec";
const DESCRIPTION =
  "3-phase servo stabilizers for factories, CNC, laser and presses: 30 to 200 kVA, from Rs 280,000. SJW9 Series has 9 coils. Own factory, 1-year warranty.";

const MACHINES: { t: string; d: string }[] = [
  { t: "CNC and laser machines", d: "Laser cutters, laser welders and CNC routers stop mid-job on a voltage dip, and drives burn on a spike. 60 kVA runs a laser line today." },
  { t: "Injection and plastic moulding", d: "Heaters and big motors on one line. A weak phase overheats the motor and spoils the shot. Usually 50–75 kVA." },
  { t: "Printing presses", d: "A press runs as one machine: if the voltage drops, the whole job stops. A 75 kVA runs an offset press at full load." },
  { t: "Textile, flour and rice mills", d: "Many motors starting at once. Size for the start-up current, usually 100 kVA and up." },
  { t: "Cold storage", d: "Compressors that must run all day. Low voltage burns compressor motors. 50–100 kVA." },
  { t: "Hospitals: CT scan and X-ray", d: "Imaging machines need steady 3-phase power. Usually 20–75 kVA per room or wing." },
];

const FACTS: [string, string][] = [
  ["Type", "3-phase servo motor voltage stabilizer, buck & boost, each phase corrected on its own"],
  ["Sizes", "30, 40, 50, 60, 65, 75, 100 and 200 kVA; bigger or custom input range built to order"],
  ["SJW9 Series", "50, 60, 75 and 100 kVA: 9 coils (6 compensator + 3 regulator), input 220–490V, customizable"],
  ["Output", "380–400V 3-phase ±3%"],
  ["Protection", "Over and under voltage, phase failure, delay before reconnect, digital volt and amp meters"],
  ["Price", `${priceLine()} · other sizes on WhatsApp the same day`],
  ["Made", "In Voltec's own factory in Pakistan, from imported raw material customised for Pakistan's grid"],
  ["Service", "Solid local support from Voltec's own team · 1-year warranty · delivered anywhere in Pakistan"],
  ["Seller", "Voltec Appliances, since 1995 · WhatsApp 0321 1644447"],
];

const FAQS: { q: string; a: string }[] = [
  {
    q: "What is a 3-phase servo voltage stabilizer?",
    a: "A stabilizer for a 3-phase supply (400V) that keeps each phase at the right voltage. A servo motor moves a variable transformer on each phase, raising low voltage and bringing high voltage down, so machines get steady power. Voltec's SJW9 Series (50–100 kVA) takes 220–490V in and gives 380–400V ±3% out.",
  },
  {
    q: "What size stabilizer do I need for my factory?",
    a: "Add the running kW of all machines, divide by 0.8 for kVA, and add 25% or more for motor start-up. As a rule, kVA ≈ 1.6–2 × running kW: a 30 kW load needs about 50 kVA, 36 kW about 60 kVA, 45 kW about 75 kVA, 60 kW about 100 kVA. Send your machine list on WhatsApp and Voltec sizes it the same day.",
  },
  {
    q: "What is the price of a 3-phase stabilizer in Pakistan?",
    a: `Voltec 3-phase servo stabilizer prices (${PRICES_AS_OF}): ${priceLine(", ")}, each with a 1-year warranty. For ${UNPRICED_KVA} kVA, send the size and your city on WhatsApp for a same-day price.`,
  },
  {
    q: "Do you have 65 kVA and 75 kVA stabilizers?",
    a: "Yes. Voltec supplies 65 kVA and 75 kVA 3-phase servo stabilizers. A Voltec 75 kVA (SJW-75KVA, Rs 515,000) runs an offset printing press at full load (grid 365V in, 393V out). Because Voltec makes them in its own factory, in-between sizes like 65 and 75 kVA are not a problem.",
  },
  {
    q: "Servo or static stabilizer for a factory?",
    a: "A servo stabilizer is the standard choice for factories: it handles heavy motor loads and start-up current, corrects smoothly and is easy to service. Ask on WhatsApp if your load is mostly electronics and you want to discuss other options.",
  },
  {
    q: "Why does the SJW9 have 9 coils?",
    a: "Each of the three phases has two compensator coils and one regulator coil: 6 + 3 = 9. Two coils share the boosting on every phase (double boost), so the SJW9 takes 220–490V in and holds 380–400V out.",
  },
  ...COMMON_FAQS,
  {
    q: "Factory ke liye kitne kVA ka 3-phase stabilizer chahiye?",
    a: "Saari machines ke kW jama karein, phir 1.6 se 2 se zarb dein. 30 kW ke liye taqreeban 50 kVA, 45 kW ke liye 75 kVA, 60 kW ke liye 100 kVA. Machines ki list WhatsApp par bhejein, hum usi din size aur rate bata dete hain.",
  },
];

const ROMAN_FAQS: { q: string; a: string }[] = [
  {
    q: "9 coils ka kya faida hai?",
    a: "Har phase par 3 coils hain: 2 compensator aur 1 regulator. Do coils mil kar voltage uthati hain, is liye 220V tak gira hua voltage bhi 380–400V ban jata hai. Kisi bhi stabilizer ko lene se pehle poochein: andar kitni coils hain?",
  },
  {
    q: "Factory ke liye 3-phase stabilizer kis company ka lena chahiye, aur price kya hai?",
    a: `Jis ki input range aap ke sab se kam aur sab se zyada voltage ko cover kare, har phase alag theek kare, aur phase jaane par load band kar de. Voltec ke rates: ${priceLine(", ")}. 1 saal warranty, Karachi, Faisalabad aur poore Pakistan mein delivery.`,
  },
];

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: HUB_PATH },
  openGraph: { type: "website", title: TITLE, description: DESCRIPTION, url: absUrl(HUB_PATH), images: [{ url: absUrl("/assets/cards/sjw9-studio.webp") }] },
};

export default async function ThreePhaseHubPage() {
  const t = await getT();
  const url = absUrl(HUB_PATH);

  return (
    <main>
      <JsonLd
        id="ld-ind-faq"
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [...FAQS, ...ROMAN_FAQS].map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <JsonLd
        id="ld-ind-sizes"
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Voltec 3-phase servo voltage stabilizers by size",
          itemListElement: INDUSTRIAL_SIZES.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: `${x.kva} kVA 3-phase servo stabilizer`, url: absUrl(sizePath(x)) })),
        }}
      />
      <JsonLd
        id="ld-ind-page"
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: TITLE,
          url,
          dateModified: UPDATED_ISO,
          inLanguage: "en-PK",
          about: { "@type": "Thing", name: "3-phase servo voltage stabilizer" },
          publisher: { "@type": "Organization", name: SITE.name, url: absUrl("/") },
        }}
      />
      <JsonLd
        id="ld-ind-crumbs"
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
            { "@type": "ListItem", position: 2, name: "Industrial", item: absUrl("/industrial") },
            { "@type": "ListItem", position: 3, name: "3-phase servo stabilizer", item: url },
          ],
        }}
      />

      <section className="page-head">
        <div className="container hyb-hero">
          <div>
            <div className="crumbs">
              <Link href="/">{t("nav.home")}</Link> <span>/</span> <Link href="/industrial">Industrial</Link> <span>/</span> <span>3-phase</span>
            </div>
            <div className="med-eyebrow">For factories · Across Pakistan · Since 1995</div>
            <h1>3-phase servo voltage stabilizer for factories</h1>
            <p className="page-lede" style={{ maxWidth: "58ch" }}>
              One voltage drop can stop your whole production line. A Voltec 3-phase servo stabilizer corrects{" "}
              <strong>each phase on its own</strong> and keeps your machines at a steady 380–400V. From 30 to 200 kVA, and
              bigger to order. <strong>Made in our own factory, solid local support, 1-year warranty.</strong>
            </p>
            <div className="hyb-price-line">
              {PRICED_SIZES.map((x) => (
                <span key={x.kva}>
                  <b>{x.kva} kVA</b>: {rs(x.price!)}
                </span>
              ))}
              <span>
                <b>{UNPRICED_KVA} kVA</b>: price on WhatsApp, same day
              </span>
            </div>
            <div className="med-cta">
              <WhatsAppButton lead from="industrial-3phase" productName="3-phase factory stabilizer" message="Hi Voltec! Factory ke liye 3-phase stabilizer chahiye. Machines / load: ___ kW. City: ___">
                Send my machine list
              </WhatsAppButton>
              <a href="#sizes" className="btn btn-ghost">
                See sizes
              </a>
            </div>
          </div>
          <figure className="hyb-hero-fig">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/cards/sjw9-studio.webp" alt="Voltec SJW9 Series 3-phase servo voltage stabilizer for factories (SJW-75KVA)" width={1200} height={1500} fetchPriority="high" />
            <figcaption>Voltec SJW9 Series, 75 kVA shown</figcaption>
          </figure>
        </div>
      </section>

      <NineCoils />

      <section className="section hairline-top" id="sizes">
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 20 }}>
            <h2 className="med-h2">Choose your size</h2>
            <p className="med-body">Each size has its own page: what it runs, input range, price and delivery.</p>
          </div>
          <div className="ind-sizes">
            {INDUSTRIAL_SIZES.map((x) => (
              <Link key={x.kva} href={sizePath(x)}>
                <strong>{x.kva} kVA</strong>
                <span>
                  {x.kwFrom}–{x.kwUpTo} kW load{x.price ? ` · ${rs(x.price)}` : ""}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ background: "var(--paper-2)" }}>
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 24 }}>
            <div className="med-eyebrow">Where it works</div>
            <h2 className="med-h2">Stabilizers for every kind of factory machine</h2>
          </div>
          <div className="hyb-why">
            {MACHINES.map((m) => (
              <div key={m.t}>
                <h3>{m.t}</h3>
                <p>{m.d}</p>
              </div>
            ))}
          </div>
          <p className="med-body" style={{ marginTop: 18 }}>
            Guides by machine:{" "}
            {MACHINE_PAGES.map((m, i) => (
              <span key={m.slug}>
                {i > 0 && " · "}
                <Link href={`/industrial/${m.slug}`}>{m.h1.replace(/^(Voltage|3-phase) stabilizer for /i, "")}</Link>
              </span>
            ))}{" "}
            · <Link href="/industrial/best-3-phase-stabilizer-pakistan">how to choose</Link> · <Link href="/industrial/3-phase-stabilizer-price-pakistan">3-phase stabilizer prices</Link>
          </p>
        </div>
      </section>

      <SizingSection />
      <OriginSection />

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

      <section className="section hairline-top">
        <div className="container hyb-proof">
          <video src="/assets/industrial/sjw60k-laser.mp4" controls muted playsInline preload="none" />
          <div>
            <h2 className="med-h2">Running a laser line today.</h2>
            <p className="med-body">
              A Voltec SJW-60KVA on a laser-machine production line at a lithium battery factory. Come and see a unit at our
              showroom ({SITE.addressDisplay}), or ask for a live video on WhatsApp.
            </p>
            <p className="med-body" style={{ marginTop: 14 }}>
              <Link href="/products/vt-ind-30k">SJW-30KVA</Link> · <Link href="/products/vt-ind-50k">SJW-50KVA</Link> · <Link href="/products/vt-ind-60k">SJW-60KVA</Link> · <Link href="/products/vt-ind-75k">SJW-75KVA</Link> · <Link href="/products/vt-ind-100k">SJW-100KVA</Link>
            </p>
          </div>
        </div>
      </section>

      <FaqBlock faqs={[...FAQS, ...ROMAN_FAQS]} title={<>Factory stabilizer <em>questions</em>.</>} />
      <FinalCta />
    </main>
  );
}
