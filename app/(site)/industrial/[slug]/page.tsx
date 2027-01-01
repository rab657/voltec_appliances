import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import WhatsAppButton from "@/components/WhatsAppButton";
import { absUrl, SITE } from "@/lib/site";
import { getT } from "@/lib/i18n-server";
import { HUB_PATH, INDUSTRIAL_SIZES, PRICES_AS_OF, ampsOf, rs, sizeBySlug, sizePath, SJW9_FACTS } from "@/lib/industrial-sizes";
import { COMMON_FAQS, FaqBlock, FinalCta, NineCoils, OriginSection, SizingSection } from "@/components/industrial/IndustrialBlocks";
import MachineView from "@/components/industrial/MachineView";
import { MACHINE_PAGES, machineBySlug } from "@/lib/industrial-machines";

// One page per 3-phase size ("65 kva stabilizer", "75 kva stabilizer price in pakistan", …).
// Data + owner facts: lib/industrial-sizes.ts. Research 2026-12-30: no Pakistani seller had a
// 65 or 75 kVA page, so these sizes answer a search nobody else answers.

export function generateStaticParams() {
  return [...INDUSTRIAL_SIZES.map((x) => ({ slug: x.slug })), ...MACHINE_PAGES.map((m) => ({ slug: m.slug }))];
}

export const dynamicParams = false;

const titleOf = (kva: number) => `${kva} kVA 3 Phase Stabilizer Price in Pakistan | Voltec`;

export async function generateMetadata({ params }: PageProps<"/industrial/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const m = machineBySlug(slug);
  if (m) {
    const path = `/industrial/${m.slug}`;
    return {
      title: { absolute: m.metaTitle },
      description: m.metaDescription,
      alternates: { canonical: path },
      openGraph: { type: "website", title: m.title, url: absUrl(path), images: [{ url: absUrl("/assets/cards/sjw9-studio.webp") }] },
    };
  }
  const x = sizeBySlug(slug);
  if (!x) return {};
  const title = titleOf(x.kva);
  // Google cuts descriptions at ~155 characters: price and load first.
  const description = `${x.kva} kVA 3-phase servo stabilizer: ${x.price ? rs(x.price) : "same-day price on WhatsApp"}, for ${x.kwFrom}–${x.kwUpTo} kW of machines. Own factory, 1-year warranty, delivery across Pakistan.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: sizePath(x) },
    openGraph: { type: "website", title, description, url: absUrl(sizePath(x)), images: [{ url: absUrl(x.image ?? "/assets/cards/sjw9-studio.webp") }] },
  };
}

export default async function IndustrialSizePage({ params }: PageProps<"/industrial/[slug]">) {
  const { slug } = await params;
  const t = await getT();
  const m = machineBySlug(slug);
  if (m) return <MachineView m={m} homeLabel={t("nav.home")} />;
  const x = sizeBySlug(slug);
  if (!x) notFound();
  const url = absUrl(sizePath(x));
  const i = INDUSTRIAL_SIZES.indexOf(x);
  const smaller = INDUSTRIAL_SIZES[i - 1];
  const bigger = INDUSTRIAL_SIZES[i + 1];
  const priceText = x.price ? rs(x.price) : "on WhatsApp, the same day";
  const wa = `Hi Voltec! ${x.kva} kVA 3-phase stabilizer chahiye. Machines / load: ___ kW. City: ___`;

  const facts: [string, string][] = [
    ["Model", `Voltec ${x.series ? `${x.series}, ` : ""}${x.model}, 3-phase servo motor voltage stabilizer, buck & boost`],
    ["Runs", `About ${x.kwFrom}–${x.kwUpTo} kW of running load (${Math.round(x.kwFrom / 0.75)}–${Math.round(x.kwUpTo / 0.75)} HP)`],
    ["Current", `Up to ${ampsOf(x.kva)} amps per phase at 380V (full rating)`],
    ["Input", x.input ?? "Wide 3-phase input; set to your lowest and highest voltage (tell us your readings)"],
    ["Output", x.output ?? "380–400V 3-phase ±3%"],
    ...(x.series ? SJW9_FACTS : []),
    ["Protection", "Over and under voltage, phase failure, delay before reconnect, digital volt and amp meters"],
    ["Price", x.price ? `${rs(x.price)} (${PRICES_AS_OF})` : "On WhatsApp, the same day"],
    ["Made", "In Voltec's own factory in Pakistan, from imported raw material customised for Pakistan's grid"],
    ["Service", "Solid local support from Voltec's own team · 1-year warranty · delivered anywhere in Pakistan"],
  ];

  const faqs: { q: string; a: string }[] = [
    {
      q: `What can a ${x.kva} kVA 3-phase stabilizer run?`,
      a: `About ${x.kwFrom}–${x.kwUpTo} kW of running load on a 3-phase supply, with room for motor start-up. Typical uses: ${x.uses.join(", ").toLowerCase()}. If your machines add up to more, go up a size${bigger ? ` (${bigger.kva} kVA)` : ""}.`,
    },
    {
      q: `What is the price of a ${x.kva} kVA stabilizer in Pakistan?`,
      a: x.price
        ? `The Voltec ${x.model} is ${rs(x.price)} (${PRICES_AS_OF}), with a 1-year warranty and delivery anywhere in Pakistan.`
        : `Send "${x.kva} kVA" and your city on WhatsApp (0321 1644447) and Voltec gives you the price and delivery date the same day. Every unit has a 1-year warranty.`,
    },
    {
      q: `Is ${x.kva} kVA the right size for me?`,
      a: `Add the running kW of your machines and multiply by about 1.6–2. If you get close to ${x.kva}, this is your size. ${smaller ? `Below about ${smaller.kwUpTo} kW, the ${smaller.kva} kVA is enough. ` : ""}Send your machine list on WhatsApp and Voltec confirms it.`,
    },
    {
      q: `How many amps can a ${x.kva} kVA 3-phase stabilizer handle?`,
      a: `About ${ampsOf(x.kva)} amps per phase at 380V. That is the full rating; leave room for motors starting.${bigger ? ` If your load is higher, take the ${bigger.kva} kVA (about ${ampsOf(bigger.kva)} amps).` : ""}`,
    },
    ...COMMON_FAQS,
    {
      q: `${x.kva} kVA stabilizer kitne kW chala sakta hai?`,
      a: `Taqreeban ${x.kwFrom} se ${x.kwUpTo} kW tak ka chalta load, 3-phase. Rate ${x.price ? rs(x.price) : "WhatsApp par usi din"}. Imported quality, apni factory mein tayyar hota hai, mazboot local support, 1 saal warranty.`,
    },
  ];

  return (
    <main>
      <JsonLd
        id={`ld-ind-${x.kva}-faq`}
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <JsonLd
        id={`ld-ind-${x.kva}-product`}
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: `Voltec ${x.model} ${x.kva} kVA 3-phase servo voltage stabilizer`,
          brand: { "@type": "Brand", name: "Voltec" },
          image: absUrl(x.image ?? "/assets/cards/sjw9-studio.webp"),
          description: `${x.kva} kVA 3-phase servo voltage stabilizer for about ${x.kwFrom}–${x.kwUpTo} kW. Made in Voltec's own factory in Pakistan, 1-year warranty.`,
          url,
          ...(x.price
            ? {
                offers: {
                  "@type": "Offer",
                  price: x.price,
                  priceCurrency: "PKR",
                  // Only the sizes with their own product page are kept in stock; the rest are made to order.
                  availability: x.productId ? "https://schema.org/InStock" : "https://schema.org/MadeToOrder",
                  url,
                  seller: { "@type": "Organization", name: SITE.name },
                },
              }
            : {}),
        }}
      />
      <JsonLd
        id={`ld-ind-${x.kva}-crumbs`}
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
            { "@type": "ListItem", position: 2, name: "3-phase servo stabilizer", item: absUrl(HUB_PATH) },
            { "@type": "ListItem", position: 3, name: `${x.kva} kVA`, item: url },
          ],
        }}
      />

      <section className="page-head">
        <div className="container hyb-hero">
          <div>
            <div className="crumbs">
              <Link href="/">{t("nav.home")}</Link> <span>/</span> <Link href={HUB_PATH}>3-phase stabilizers</Link> <span>/</span> <span>{x.kva} kVA</span>
            </div>
            <div className="med-eyebrow">{x.series ?? "3-phase servo"} · For factories · Since 1995</div>
            <h1>{x.kva} kVA 3-phase servo voltage stabilizer</h1>
            <p className="page-lede" style={{ maxWidth: "58ch" }}>
              For about <strong>{x.kwFrom}–{x.kwUpTo} kW</strong> of machines on a 3-phase line. It corrects each phase on its
              own and keeps the output at {x.output ?? "380–400V ±3%"}, so a voltage drop does not stop your production.{" "}
              <strong>Made in our own factory, solid local support, 1-year warranty.</strong>
            </p>
            <div className="hyb-price-line">
              <span>
                <b>Price</b>: {priceText}
              </span>
              {x.input && (
                <span>
                  <b>Input</b>: {x.input}
                </span>
              )}
            </div>
            <div className="med-cta">
              <WhatsAppButton lead from={`industrial-${x.kva}kva`} productName={`${x.kva} kVA 3-phase stabilizer`} message={wa}>
                {x.price ? "Order on WhatsApp" : "Get the price on WhatsApp"}
              </WhatsAppButton>
              {x.productId && (
                <Link href={`/products/${x.productId}`} className="btn btn-ghost">
                  Full specs
                </Link>
              )}
            </div>
          </div>
          <figure className="hyb-hero-fig">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={x.image ?? "/assets/cards/sjw9-studio.webp"} alt={x.image ? `Voltec ${x.model} ${x.kva} kVA 3-phase servo voltage stabilizer` : `Voltec SJW-series 3-phase servo stabilizer, the range the ${x.kva} kVA belongs to`} width={804} height={1400} fetchPriority="high" />
            <figcaption>{x.image ? `Voltec ${x.model}` : "Voltec SJW-series 3-phase servo stabilizer (75 kVA shown)"}</figcaption>
          </figure>
        </div>
      </section>

      {x.series && <NineCoils />}

      <section className="section hairline-top">
        <div className="container">
          <div className="med-narrow" style={{ marginBottom: 18 }}>
            <h2 className="med-h2">What a {x.kva} kVA runs</h2>
            <ul className="ind-uses">
              {x.uses.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
            {x.proof && (
              <p className="med-body" style={{ marginTop: 14 }}>
                <strong>On site:</strong> {x.proof}
              </p>
            )}
          </div>
          {x.video && (
            <div className="hyb-proof" style={{ marginTop: 28 }}>
              <video src={x.video} poster={x.video.replace(/\.mp4$/, "-poster.webp")} controls muted playsInline preload="none" />
              <div>
                <h2 className="med-h2">See it working.</h2>
                <p className="med-body">{x.proof}</p>
                {x.productId && (
                  <p className="med-body" style={{ marginTop: 14 }}>
                    <Link href={`/products/${x.productId}`}>More videos and full specs on the {x.model} page</Link>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="section hairline-top">
        <div className="container">
          <h2 className="med-h2" style={{ marginBottom: 18 }}>{x.kva} kVA at a glance</h2>
          <dl className="hyb-facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <OriginSection />
      <SizingSection highlight={x.kva} />
      <FaqBlock faqs={faqs} title={<>{x.kva} kVA <em>questions</em>.</>} />

      <section className="section hairline-top">
        <div className="container med-narrow">
          <p className="med-body">
            Other sizes:{" "}
            {smaller && <Link href={sizePath(smaller)}>{smaller.kva} kVA</Link>}
            {smaller && bigger && " · "}
            {bigger && <Link href={sizePath(bigger)}>{bigger.kva} kVA</Link>} · <Link href={HUB_PATH}>all 3-phase stabilizers</Link>
          </p>
        </div>
      </section>

      <FinalCta size={x} />
    </main>
  );
}
