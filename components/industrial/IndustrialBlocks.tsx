import Link from "next/link";
import WhatsAppButton from "@/components/WhatsAppButton";
import { COIL_POINTS, INDUSTRIAL_SIZES, ORIGIN_POINTS, SIZING_STEPS, ampsOf, rs, sizePath, type IndustrialSize } from "@/lib/industrial-sizes";

// Shared sections for the 3-phase factory pages (hub + one page per size).
// Server components; class names reuse the solar landing page styles (hyb-*, med-*).

export function OriginSection({ title = "Imported quality. Solid local support." }: { title?: string }) {
  return (
    <section className="section" style={{ background: "var(--paper-2)" }}>
      <div className="container">
        <div className="med-narrow" style={{ marginBottom: 24 }}>
          <div className="med-eyebrow">Why Voltec</div>
          <h2 className="med-h2">{title}</h2>
          <p className="med-body">
            Voltec makes its 3-phase stabilizers in its own factory, from imported raw material customised for
            Pakistan&apos;s grid. The same team sizes your machines before you buy and supports you after.
          </p>
        </div>
        <div className="hyb-why">
          {ORIGIN_POINTS.map((w) => (
            <div key={w.t}>
              <h3>{w.t}</h3>
              <p>{w.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** What is inside the SJW9 (50–100 kVA): 9 coils, 3 per phase. */
export function NineCoils() {
  return (
    <section className="section hairline-top" id="9-coils">
      <div className="container">
        <div className="coils-head">
          <div>
            <div className="med-eyebrow">SJW9 Series · 50 to 100 kVA</div>
            <h2 className="med-h2">9 coils inside. 3 on every phase.</h2>
            <p className="med-body">
              Each phase has <strong>two compensator coils</strong> that lift or cut the voltage, and <strong>one regulator coil</strong> that
              fine-tunes it. That is 6 compensator and 3 regulator coils in one cabinet. We call it <strong>double boost</strong>.
            </p>
            <p className="med-body">
              Comparing sellers? Ask each one: <strong>how many coils are inside, and how many on each phase?</strong>
            </p>
          </div>
          <figure className="hyb-hero-fig is-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/industrial/sjw9-9-coils.webp" alt="Inside a Voltec SJW9 3-phase stabilizer: 9 coils, two compensator coils and one regulator coil on each of the three phases" width={724} height={1300} loading="lazy" decoding="async" />
            <figcaption>Inside the SJW9: one shelf per phase, 3 coils on each</figcaption>
          </figure>
        </div>
        <div className="hyb-why" style={{ marginTop: 22 }}>
          {COIL_POINTS.map((w) => (
            <div key={w.t}>
              <h3>{w.t}</h3>
              <p>{w.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SizingSection({ highlight }: { highlight?: number }) {
  return (
    <section className="section hairline-top" id="sizing">
      <div className="container">
        <div className="med-narrow" style={{ marginBottom: 22 }}>
          <div className="med-eyebrow">How to size it</div>
          <h2 className="med-h2">What size 3-phase stabilizer does your factory need?</h2>
          <ol className="med-body" style={{ paddingLeft: 20, lineHeight: 1.7 }}>
            {SIZING_STEPS.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
          <p className="med-body" style={{ marginTop: 12 }}>
            Rule of thumb: <strong>kVA ≈ 1.6 to 2 × your total running kW</strong>. Not sure? Send your machine list (or a
            photo of the nameplates) on WhatsApp and we size it for you the same day.
          </p>
        </div>
        <div className="ind-table-wrap" style={{ overflowX: "auto" }}>
          <table className="ind-table">
            <thead>
              <tr>
                <th>Stabilizer</th>
                <th>Typical running load</th>
                <th>Amps per phase</th>
                <th>Price</th>
              </tr>
            </thead>
            <tbody>
              {INDUSTRIAL_SIZES.map((x) => (
                <tr key={x.kva} className={x.kva === highlight ? "is-on" : undefined}>
                  <td>
                    <Link href={sizePath(x)}>{x.kva} kVA 3-phase</Link>
                  </td>
                  <td>
                    {x.kwFrom}–{x.kwUpTo} kW (about {Math.round(x.kwFrom / 0.75)}–{Math.round(x.kwUpTo / 0.75)} HP)
                  </td>
                  <td>{ampsOf(x.kva)}A</td>
                  <td>{x.price ? rs(x.price) : "On WhatsApp, same day"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="med-body hyb-small" style={{ marginTop: 10 }}>
          Bigger than 200 kVA, or a special input range? We build it to order.
        </p>
      </div>
    </section>
  );
}

export function FaqBlock({ faqs, title }: { faqs: { q: string; a: string }[]; title: React.ReactNode }) {
  return (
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
              {title}
            </h2>
          </div>
          <div className="faq-list">
            {faqs.map((f, i) => (
              <details key={i} className="faq-item" open={i === 0}>
                <summary dir="auto">
                  {f.q}
                  <span className="faq-plus"></span>
                </summary>
                <div className="faq-a" dir="auto">{f.a}</div>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function FinalCta({ size }: { size?: IndustrialSize }) {
  const msg = size
    ? `Hi Voltec! ${size.kva} kVA 3-phase stabilizer chahiye. Machines / load: ___ kW. City: ___`
    : "Hi Voltec! Factory ke liye 3-phase stabilizer chahiye. Machines / load: ___ kW. City: ___";
  return (
    <section className="why-band">
      <div className="container" style={{ textAlign: "center" }}>
        <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: "clamp(30px,4vw,52px)", lineHeight: 1.05, margin: "0 0 14px" }}>
          Send your machine list. Get the right size and price.
        </h2>
        <p style={{ maxWidth: "48ch", margin: "0 auto 26px", fontSize: 16, lineHeight: 1.6, color: "oklch(85% 0.02 250 / 0.9)" }}>
          Tell us your machines (kW or HP) and your city on WhatsApp. We confirm the size, the price and the delivery date the
          same day.
        </p>
        <WhatsAppButton lead from={size ? `industrial-${size.kva}kva` : "industrial-3phase"} productName={size ? `${size.kva} kVA 3-phase stabilizer` : "3-phase factory stabilizer"} message={msg}>
          WhatsApp 0321 1644447
        </WhatsAppButton>
      </div>
    </section>
  );
}

/** FAQs every industrial page shares (origin, support, delivery, warranty). */
export const COMMON_FAQS: { q: string; a: string }[] = [
  {
    q: "Is it made in Pakistan or imported?",
    a: "Voltec makes the stabilizer in its own factory in Pakistan, at imported quality. The raw material comes from China, customised for Pakistan's grid. You get solid local support from Voltec's own team.",
  },
  {
    q: "How long is the delivery time?",
    a: "Send your load and city on WhatsApp and we give you a delivery date. Sizes in stock go out within days; larger or custom units take longer, and we tell you the date before you order.",
  },
  {
    q: "Can you make a custom size or input range?",
    a: "Yes. Voltec is an importer itself, so it can import parts to a custom requirement: a special input range, a size above 200 kVA, or a custom cabinet. Send the requirement on WhatsApp.",
  },
  {
    q: "What warranty do I get?",
    a: "1 year, backed by Voltec's own service team. Voltec has supplied Pakistani industry, government and defence institutions since 1995.",
  },
  {
    q: "Do you deliver to Karachi, Faisalabad and other cities?",
    a: "Yes, anywhere in Pakistan, including Karachi, Faisalabad, Gujranwala, Sialkot, Multan, Rawalpindi, Islamabad and Peshawar. The head office and showroom are in Lahore; other cities are supplied by cargo. Pay by bank transfer.",
  },
  {
    q: "What does a servo stabilizer protect against?",
    a: "Low and high voltage on each phase, phase failure (one phase drops), and surges when power returns, with a delay before the load reconnects. Each phase is corrected on its own, so one weak phase does not pull the others down.",
  },
];
