import type { Metadata } from "next";
import Link from "next/link";
import { COMMON_FAQS, FaqBlock, FinalCta, NineCoils } from "@/components/industrial/IndustrialBlocks";
import JsonLd from "@/components/JsonLd";
import { HUB_PATH, INDUSTRIAL_SIZES, PRICES_AS_OF, ampsOf, priceLine, rs, sizePath } from "@/lib/industrial-sizes";
import { absUrl, SITE } from "@/lib/site";
import { getT } from "@/lib/i18n-server";

// "best 3 phase stabilizer in pakistan" buyer guide (2027-01-01; Raheel: "further optimize my AI search… super
// critical"). Answer engines quote a reseller's guide for this question, and that guide gives no price, no sizing
// table, no input range and no warranty terms. This page answers those first. Voltec sells stabilizers, so it says so
// and gives checks the buyer can use on ANY seller. No rival names, no "we are the best" (competitor + claims rules).

const PATH = "/industrial/best-3-phase-stabilizer-pakistan";
const UPDATED = "1 January 2027";
const UPDATED_ISO = "2027-01-01";
const H1 = "Best 3-phase stabilizer in Pakistan: how to choose";
const TITLE = "Best 3 Phase Stabilizer in Pakistan: 2027 Guide | Voltec";
const DESCRIPTION =
  "How to pick a 3-phase stabilizer in Pakistan: size by kW or amps, prices from Rs 280,000, and 8 checks to make with any seller before you pay.";

const CHECKS: [string, string, string][] = [
  ["Input range", "It must cover your lowest and your highest voltage. Measure both, in the evening and at midday.", "SJW9 Series: 220–490V, 3-phase"],
  ["Coils inside", "How many coils are there, and how many on each phase? More coils share the work when voltage is very low.", "9 coils: 3 on every phase (SJW9, 50–100 kVA)"],
  ["Each phase on its own", "If one phase is weak, only that phase should be corrected. Ask if there is one control per phase.", "One control board per phase"],
  ["Phase-failure cut-off", "If one phase goes, a 3-phase motor can burn. The stabilizer must cut the load.", "Included, with a restart delay"],
  ["Honest kVA", "Ask what running load in kW it is sold for, in writing. kVA is not kW.", "kW shown for every size above"],
  ["Output you can read", "Input and output meters on the door, so you can see it working.", "Digital volt and amp meters"],
  ["Warranty and service", "Who comes when it stops? Ask for the warranty period and the service contact.", "1 year, Voltec's own service team"],
  ["A live test", "Ask to see it correct a low and a high voltage before you pay.", "Shown at the Lahore showroom"],
];

const PICKS: [string, string][] = [
  ["One CNC router, lathe or small workshop (12–18 kW)", "30 kVA"],
  ["Laser cutting or welding line, CNC machines (30–36 kW)", "60 kVA"],
  ["Offset printing press (38–45 kW)", "75 kVA"],
  ["A whole mid-size factory on one supply (50–60 kW running together)", "100 kVA"],
];

const FAQS: { q: string; a: string }[] = [
  {
    q: "Which is the best 3-phase stabilizer in Pakistan?",
    a: `The best one is the unit that covers your lowest and highest voltage, corrects each phase on its own, cuts off when a phase fails, and is big enough for the machines that run together. For factories that is normally a 3-phase servo stabilizer. Voltec makes them from 30 to 200 kVA; prices (${PRICES_AS_OF}): ${priceLine(", ")}, with a 1-year warranty.`,
  },
  {
    q: "What size stabilizer do I need for a 150 amp 3-phase load?",
    a: `A 100 kVA stabilizer: it is rated for about 152 amps per phase at 380V. That is its full rating, so if big motors start while the rest is running, ask for the next size up. The Voltec 100 kVA is ${rs(850000)}. For 114 amps take 75 kVA, for 91 amps 60 kVA, and for 76 amps 50 kVA.`,
  },
  {
    q: "How do I work out the size from kW?",
    a: "Add the kW of the machines that run at the same time, then multiply by about 1.6 to 2. For example, 30 kW needs about 50 kVA and 60 kW needs about 100 kVA. The extra is for motors starting up.",
  },
  {
    q: "Servo or relay stabilizer for a factory?",
    a: "Servo. It corrects smoothly and handles motor start-up. A relay stabilizer corrects in steps and suits small home appliances.",
  },
  {
    q: "One big stabilizer for the factory, or one for each machine?",
    a: "If the machines share one supply and stand close together, one stabilizer for the total load is simpler. If they are far apart, or only one or two machines are sensitive, a separate unit for those machines costs less.",
  },
  {
    q: "150 amp 3 phase load ke liye kaunsa stabilizer chahiye?",
    a: `100 kVA. Is ki rating har phase par taqreeban 152 amp hai. Agar bari motors aik saath start hoti hain to aik size bara lein. Voltec 100 kVA ka rate ${rs(850000)} hai, 1 saal warranty ke saath. Machines ki list WhatsApp karein, hum size confirm kar dete hain.`,
  },
  {
    q: "فیکٹری کے لیے کون سا تھری فیز سٹیبلائزر اچھا ہے؟",
    a: `وہ جو آپ کے سب سے کم اور سب سے زیادہ وولٹیج کو سنبھالے، ہر فیز کو الگ ٹھیک کرے، اور فیز جانے پر لوڈ بند کر دے۔ وولٹیک SJW9 میں 9 کوائلز ہیں، ہر فیز پر 3۔ 50 kVA کی قیمت ${rs(340000)} اور 100 kVA کی قیمت ${rs(850000)} ہے، 1 سال وارنٹی کے ساتھ۔`,
  },
  ...COMMON_FAQS.slice(0, 3),
  COMMON_FAQS[4],
];

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { type: "article", title: TITLE, description: DESCRIPTION, url: absUrl(PATH), images: [{ url: absUrl("/assets/cards/sjw9-studio.webp") }] },
};

export default async function BestThreePhasePage() {
  const t = await getT();
  return (
    <main>
      <JsonLd
        id="ld-best3-article"
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: H1,
          description: DESCRIPTION,
          url: absUrl(PATH),
          image: absUrl("/assets/cards/sjw9-studio.webp"),
          datePublished: UPDATED_ISO,
          dateModified: UPDATED_ISO,
          inLanguage: "en-PK",
          author: { "@type": "Organization", name: SITE.name, url: absUrl("/about") },
          publisher: { "@id": absUrl("/#organization") },
        }}
      />
      <JsonLd
        id="ld-best3-faq"
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <JsonLd
        id="ld-best3-crumbs"
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
            { "@type": "ListItem", position: 2, name: "3-phase servo stabilizer", item: absUrl(HUB_PATH) },
            { "@type": "ListItem", position: 3, name: "How to choose", item: absUrl(PATH) },
          ],
        }}
      />

      <section className="page-head">
        <div className="container med-narrow">
          <div className="crumbs">
            <Link href="/">{t("nav.home")}</Link> <span>/</span> <Link href={HUB_PATH}>3-phase stabilizers</Link> <span>/</span> <span>How to choose</span>
          </div>
          <div className="med-eyebrow">Buyer guide · Updated {UPDATED}</div>
          <h1>{H1}</h1>
          <p className="page-lede">
            For a factory in Pakistan, choose a <strong>3-phase servo stabilizer</strong> that covers your lowest and highest voltage,
            corrects each phase on its own, and cuts off if a phase fails. Most factories need <strong>50 to 100 kVA</strong>. Voltec&apos;s prices
            run from <strong>{rs(280000)} for 30 kVA to {rs(850000)} for 100 kVA</strong>.
          </p>
          <p className="med-body hyb-small">
            We make and sell stabilizers ourselves, so use the checks below on every seller, us included.
          </p>
        </div>
      </section>

      <section className="section hairline-top">
        <div className="container">
          <h2 className="med-h2" style={{ marginBottom: 18 }}>Size and price, by kW or amps</h2>
          <div style={{ overflowX: "auto" }}>
            <table className="ind-table">
              <thead>
                <tr>
                  <th>Stabilizer</th>
                  <th>Price</th>
                  <th>Running load</th>
                  <th>Amps</th>
                </tr>
              </thead>
              <tbody>
                {INDUSTRIAL_SIZES.map((x) => (
                  <tr key={x.kva}>
                    <td>
                      <Link href={sizePath(x)}>{x.kva} kVA</Link>
                    </td>
                    <td>{x.price ? rs(x.price) : "On WhatsApp"}</td>
                    <td>
                      {x.kwFrom}–{x.kwUpTo} kW
                    </td>
                    <td>{ampsOf(x.kva)}A</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="med-body hyb-small" style={{ marginTop: 10 }}>
            Prices: {PRICES_AS_OF}, 1-year warranty included. Amps are per phase, the full rating at 380V; the kW column leaves room for motors starting. If the two point to different sizes, take the bigger one.
          </p>
        </div>
      </section>

      <section className="section" style={{ background: "var(--paper-2)" }}>
        <div className="container">
          <h2 className="med-h2" style={{ marginBottom: 18 }}>8 checks before you pay any seller</h2>
          <div style={{ overflowX: "auto" }}>
            <table className="ind-table">
              <thead>
                <tr>
                  <th>Check</th>
                  <th>What to ask</th>
                  <th>Voltec&apos;s answer</th>
                </tr>
              </thead>
              <tbody>
                {CHECKS.map(([a, b, c]) => (
                  <tr key={a}>
                    <td>
                      <strong>{a}</strong>
                    </td>
                    <td>{b}</td>
                    <td>{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <NineCoils />

      <section className="section hairline-top">
        <div className="container med-narrow">
          <h2 className="med-h2">Which size for which machine</h2>
          <ul className="ind-uses">
            {PICKS.map(([a, b]) => (
              <li key={a}>
                {a}: <strong>{b}</strong>
              </li>
            ))}
          </ul>
          <h2 className="med-h2" style={{ marginTop: 34 }}>Seen working</h2>
          <p className="med-body">
            In December 2026 a Voltec 75 kVA was running an offset printing press at full load: 365V came in from the grid and 393V went out to the press.{" "}
            <Link href="/industrial/stabilizer-for-printing-press">Watch the video</Link>. A 60 kVA runs a laser-machine line at a battery factory.{" "}
            <Link href="/industrial/stabilizer-for-cnc-laser-machines">See the laser line</Link>.
          </p>
        </div>
      </section>

      <FaqBlock faqs={FAQS} title={<>Your <em>questions</em>.</>} />
      <FinalCta />
    </main>
  );
}
