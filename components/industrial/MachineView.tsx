import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import WhatsAppButton from "@/components/WhatsAppButton";
import { absUrl } from "@/lib/site";
import { HUB_PATH, INDUSTRIAL_SIZES, rs, sizePath } from "@/lib/industrial-sizes";
import type { MachinePage } from "@/lib/industrial-machines";
import { COMMON_FAQS, FaqBlock, FinalCta, OriginSection } from "@/components/industrial/IndustrialBlocks";

// "Stabilizer for <machine>" page body. Data: lib/industrial-machines.ts.
export default function MachineView({ m, homeLabel }: { m: MachinePage; homeLabel: string }) {
  const url = absUrl(`/industrial/${m.slug}`);
  const faqs = [...m.faqs, ...COMMON_FAQS.slice(0, 4)];
  const sizeLink = (kva: number) => INDUSTRIAL_SIZES.find((x) => x.kva === kva);

  return (
    <main>
      <JsonLd
        id={`ld-${m.slug}-faq`}
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <JsonLd
        id={`ld-${m.slug}-crumbs`}
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
            { "@type": "ListItem", position: 2, name: "3-phase servo stabilizer", item: absUrl(HUB_PATH) },
            { "@type": "ListItem", position: 3, name: m.h1, item: url },
          ],
        }}
      />

      <section className="page-head">
        <div className="container hyb-hero">
          <div>
            <div className="crumbs">
              <Link href="/">{homeLabel}</Link> <span>/</span> <Link href={HUB_PATH}>3-phase stabilizers</Link> <span>/</span> <span>{m.eyebrow.split(" · ")[0]}</span>
            </div>
            <div className="med-eyebrow">{m.eyebrow}</div>
            <h1>{m.h1}</h1>
            <p className="page-lede" style={{ maxWidth: "58ch" }}>
              {m.lede} <strong>Made in our own factory, solid local support, 1-year warranty.</strong>
            </p>
            <div className="med-cta">
              <WhatsAppButton lead from={m.slug} productName={m.h1} message={m.wa}>
                Send my machine details
              </WhatsAppButton>
              <a href="#sizes" className="btn btn-ghost">
                Which size?
              </a>
            </div>
          </div>
          <figure className="hyb-hero-fig is-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/cards/sjw75-studio.webp" alt="Voltec SJW-75KVA 3-phase servo voltage stabilizer" width={804} height={1400} />
            <figcaption>Voltec SJW-75KVA, 3-phase servo stabilizer</figcaption>
          </figure>
        </div>
      </section>

      <section className="section hairline-top">
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 24 }}>
            <div className="med-eyebrow">The problem</div>
            <h2 className="med-h2">What bad voltage does to these machines</h2>
          </div>
          <div className="hyb-why">
            {m.problems.map((p) => (
              <div key={p.t}>
                <h3>{p.t}</h3>
                <p>{p.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {m.video && (
        <section className="section hairline-top">
          <div className="container hyb-proof">
            <video src={m.video.src} poster={m.video.src.replace(/\.mp4$/, "-poster.webp")} controls muted playsInline preload="none" />
            <div>
              <h2 className="med-h2">{m.video.title}</h2>
              <p className="med-body">{m.video.text}</p>
            </div>
          </div>
        </section>
      )}

      <section className="section hairline-top" id="sizes">
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 18 }}>
            <h2 className="med-h2">Which size?</h2>
            <p className="med-body">Typical sizes. Send your machine&apos;s nameplate on WhatsApp and we confirm it the same day.</p>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="ind-table">
              <thead>
                <tr>
                  <th>Your load</th>
                  <th>Stabilizer</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                {m.sizes.map((s) => {
                  const x = sizeLink(s.kva);
                  return (
                    <tr key={s.load}>
                      <td>{s.load}</td>
                      <td>{x ? <Link href={sizePath(x)}>{s.kva} kVA 3-phase</Link> : `${s.kva} kVA single-phase`}</td>
                      <td>{x?.price ? rs(x.price) : s.kva === 10 ? rs(90000) : "On WhatsApp, same day"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <OriginSection />
      <FaqBlock faqs={faqs} title={<>Your <em>questions</em>.</>} />
      <FinalCta />
    </main>
  );
}
