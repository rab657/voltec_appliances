import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import WhatsAppButton from "@/components/WhatsAppButton";
import { absUrl, SITE } from "@/lib/site";
import { getT } from "@/lib/i18n-server";
import { HUB_PATH, INDUSTRIAL_SIZES, PRICES_AS_OF, UNPRICED_KVA, priceLine, rs, sizePath } from "@/lib/industrial-sizes";
import { MACHINE_PAGES } from "@/lib/industrial-machines";
import { COMMON_FAQS, FaqBlock, FinalCta, OriginSection } from "@/components/industrial/IndustrialBlocks";

// "3 phase stabilizer price in pakistan" guide (2026-12-30). Research: reseller prices for the same
// rival model differ by up to 2× (e.g. one 100 kVA listed from Rs 8.5 lakh to 17.5 lakh); nobody
// explains what drives the price. Voltec publishes its own: 50 kVA 340k, 60 kVA 450k, 75 kVA 515k.
// No rival prices or names here (competitor rule: never concede or quote rival paper specs).

const PATH = "/industrial/3-phase-stabilizer-price-pakistan";
const UPDATED = "1 January 2027";
const TITLE = "3 Phase Stabilizer Price in Pakistan (2027) | Voltec";
const DESCRIPTION =
  "3-phase stabilizer prices in Pakistan: 30 kVA Rs 280,000, 50 kVA Rs 340,000, 60 kVA Rs 450,000, 75 kVA Rs 515,000, 100 kVA Rs 850,000. How to compare.";

const DRIVERS: { t: string; d: string }[] = [
  { t: "Size (kVA)", d: "The biggest factor. More kVA means bigger transformers and servo drives. Size it right: too small trips, too big wastes money." },
  { t: "Coils inside", d: "Ask how many coils, and how many on each phase. Voltec's SJW9 Series (50–100 kVA) has 9: two compensator and one regulator coil per phase, so it can lift a very low line." },
  { t: "Input range", d: "A unit that keeps correcting from a very low to a very high voltage needs bigger windings. Buy the range your line actually needs: tell us your lowest and highest readings." },
  { t: "Each phase corrected", d: "A proper 3-phase servo corrects every phase on its own, so one weak phase does not drag the others down. Cheaper designs may not." },
  { t: "Protection", d: "Phase-failure cut-off, over and under voltage cut-off and a delay before reconnect protect your motors. Check they are included." },
  { t: "Warranty and support", d: "Ask what the warranty covers and who supports you after the sale. Voltec gives a 1-year warranty and solid local support from its own team." },
  { t: "Delivery time", d: "Ask for a date before you order. Voltec makes them in its own factory and tells you the delivery date up front." },
];

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { type: "article", title: TITLE, description: DESCRIPTION, url: absUrl(PATH), images: [{ url: absUrl("/assets/cards/sjw9-studio.webp") }] },
};

export default async function ThreePhasePricePage() {
  const t = await getT();
  const priced = INDUSTRIAL_SIZES.filter((x) => x.price);
  const faqs = [
    {
      q: "What is the price of a 3-phase stabilizer in Pakistan?",
      a: `Voltec's published prices (${PRICES_AS_OF}): ${priced.map((x) => `${x.kva} kVA ${rs(x.price!)}`).join(", ")}, each with a 1-year warranty and delivery anywhere in Pakistan. Other sizes (${UNPRICED_KVA} kVA and custom) are priced on WhatsApp the same day.`,
    },
    {
      q: "Why do 3-phase stabilizer prices vary so much?",
      a: "Size, input range, whether each phase is corrected on its own, the protections included, and the warranty and support behind it. Two units with the same kVA can be very different inside. Compare these, not just the price.",
    },
    {
      q: "How much does a 100 kVA 3-phase stabilizer cost?",
      a: `The Voltec SJW9 Series 100 kVA is ${rs(850000)} (${PRICES_AS_OF}), with a 1-year warranty and delivery anywhere in Pakistan. It runs about 50–60 kW of machines and has 9 coils inside, 3 on every phase.`,
    },
    ...COMMON_FAQS.slice(0, 3),
    {
      q: "3 phase stabilizer ki qeemat Pakistan mein kitni hai?",
      a: `Voltec ke rates: ${priceLine(", ")}. Baqi sizes ka rate WhatsApp par usi din. Imported quality, apni factory mein tayyar, mazboot local support, 1 saal warranty.`,
    },
  ];

  return (
    <main>
      <JsonLd
        id="ld-3ph-price-faq"
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <JsonLd
        id="ld-3ph-price-crumbs"
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
            { "@type": "ListItem", position: 2, name: "3-phase servo stabilizer", item: absUrl(HUB_PATH) },
            { "@type": "ListItem", position: 3, name: "3-phase stabilizer price", item: absUrl(PATH) },
          ],
        }}
      />

      <section className="page-head">
        <div className="container med-narrow">
          <div className="crumbs">
            <Link href="/">{t("nav.home")}</Link> <span>/</span> <Link href={HUB_PATH}>3-phase stabilizers</Link> <span>/</span> <span>Price</span>
          </div>
          <div className="med-eyebrow">Price guide · Updated {UPDATED}</div>
          <h1>3-phase stabilizer price in Pakistan</h1>
          <p className="page-lede">
            Voltec publishes its prices. <strong>{priceLine()}</strong>, each
            with a 1-year warranty, made in our own factory, with solid local support. Every other size is priced on WhatsApp the
            same day.
          </p>
        </div>
      </section>

      <section className="section hairline-top">
        <div className="container">
          <h2 className="med-h2" style={{ marginBottom: 18 }}>Prices by size</h2>
          <div style={{ overflowX: "auto" }}>
            <table className="ind-table">
              <thead>
                <tr>
                  <th>Size</th>
                  <th>Runs about</th>
                  <th>Price ({PRICES_AS_OF})</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {INDUSTRIAL_SIZES.map((x) => (
                  <tr key={x.kva}>
                    <td>
                      <Link href={sizePath(x)}>{x.kva} kVA 3-phase</Link>
                    </td>
                    <td>
                      {x.kwFrom}–{x.kwUpTo} kW
                    </td>
                    <td>{x.price ? rs(x.price) : "On WhatsApp, same day"}</td>
                    <td>
                      <WhatsAppButton lead from="industrial-price" productName={`${x.kva} kVA 3-phase stabilizer`} message={`Hi Voltec! ${x.kva} kVA 3-phase stabilizer ka rate chahiye. City: ___`}>
                        {x.price ? "Order" : "Get price"}
                      </WhatsAppButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="med-body hyb-small" style={{ marginTop: 10 }}>
            Prices include a 1-year warranty. Freight to your city is quoted on WhatsApp. Pay by bank transfer. Showroom: {SITE.addressDisplay}.
          </p>
        </div>
      </section>

      <section className="section" style={{ background: "var(--paper-2)" }}>
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 24 }}>
            <h2 className="med-h2">What changes the price</h2>
            <p className="med-body">Two stabilizers with the same kVA can be very different inside. Compare these seven things.</p>
          </div>
          <div className="hyb-why">
            {DRIVERS.map((d) => (
              <div key={d.t}>
                <h3>{d.t}</h3>
                <p>{d.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <OriginSection />

      <section className="section hairline-top">
        <div className="container med-narrow">
          <p className="med-body" style={{ marginBottom: 24 }}>
            Comparing sellers? Read <Link href="/industrial/best-3-phase-stabilizer-pakistan">how to choose a 3-phase stabilizer</Link>.
          </p>
          <h2 className="med-h2">By machine</h2>
          <ul className="ind-uses">
            {MACHINE_PAGES.map((m) => (
              <li key={m.slug}>
                <Link href={`/industrial/${m.slug}`}>{m.h1}</Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <FaqBlock faqs={faqs} title={<>Price <em>questions</em>.</>} />
      <FinalCta />
    </main>
  );
}
