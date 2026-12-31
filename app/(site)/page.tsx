import Link from "next/link";
import { PRODUCTS } from "@/lib/products";
import { getPublishedPosts } from "@/lib/blog";
import { isProductInHiddenFamily } from "@/lib/showcase-data";
import ProductCard from "@/components/products/ProductCard";
import { tintOf } from "@/lib/product-tint";
import WhatsAppButton from "@/components/WhatsAppButton";
import HomeHero from "@/components/home/HomeHero";
import HomeRange from "@/components/home/HomeRange";
import JsonLd from "@/components/JsonLd";
import ShowroomMap from "@/components/ShowroomMap";
import { getT, getContent } from "@/lib/i18n-server";
import { getMediaMap, applyMedia } from "@/lib/product-media";
import "@/styles/home.css";

// Four cards fill one row. The old list named two hidden models, so only one card showed.
const FEATURED_IDS = ["vt-svc-10k-inv", "vt-svc-10k", "vt-avr-a100-r3", "vt-eve-lf100"];

// Each card's copy lives in the i18n dictionary (serve.<key>.{t,d,tag}).
const SERVE_KEYS = ["med", "ind", "gov", "home"];

// Brand-level buyer questions — the head queries Voltec should own on AI/search
// answer engines. Rendered on-page AND emitted as FAQPage structured data.
const HOME_FAQS: { q: string; a: string }[] = [
  {
    q: "Which Voltec voltage stabilizer should I buy?",
    a: "It depends on what you're protecting. For one appliance — a fridge, deep freezer or a single AC — choose an AVR relay stabilizer (the Voltec A-series). For bigger loads, choose a servo (SVC) stabilizer by load: 10 kVA for loads up to 6 kW and 15 kVA for 6–10 kW, including solar inverters, CNC and laser machines. For sensitive or precision equipment like laser, CNC, medical or lab machines, the right type is a solid-state (SCR or IGBT) stabilizer — our solid-state range is coming soon, and you can pre-order it now on our pre-order page. For a factory or three-phase load, choose a three-phase SJW-series system, built to order.",
  },
  {
    q: "What lithium cells do I need for my solar system?",
    a: "For a 48 V solar battery you need 16 LFP cells in series (16S), each 3.2 V nominal — use 8 cells for 24 V and 4 for 12 V. For capacity, our EVE LF100LA (100 Ah) cells make a 48 V bank of about 5 kWh with 16 in series; a second string gives about 10 kWh. Tell us your inverter voltage and backup hours and we'll size it for you.",
  },
  {
    q: "Are Voltec's EVE lithium cells genuine?",
    a: "Yes. We supply genuine Grade-A prismatic LFP cells from EVE, one of the world's top cell makers. Every cell is laser-welded, carries a scannable factory QR code, and is matched for capacity and voltage before it ships. Genuine LFP lasts 5,000+ cycles — over a decade of daily use.",
  },
  {
    q: "Inverter, SCR, servo or relay stabilizer — what's the difference?",
    a: "A relay (AVR) stabilizer is the cheapest and fixes voltage in steps — best for one appliance. A servo (SVC) stabilizer uses a motor to correct voltage smoothly to ±3% — best for solar inverters, machines and any load bigger than one appliance. An SCR (thyristor) stabilizer is solid-state with no moving parts and switches faster than a servo, correcting in steps to ±5% — the cost-effective way to protect tier-1 sensitive equipment like laser machines. An inverter (IGBT) stabilizer is fully electronic and corrects steplessly with a clean pure-sine output — best for your most sensitive, highest-precision equipment. Voltec supplies relay and servo stabilizers today; our SCR and IGBT range is coming soon, with pre-orders open.",
  },
  {
    q: "Do you deliver across Pakistan?",
    a: "Yes. Voltec Appliances is a nationwide Pakistani brand, in power equipment since 1995: order from any product page on WhatsApp and we deliver to your city (Lahore by our own team, every other city by cargo). Head office and showroom: Lahore. We are a manufacturer and importer: servo stabilizers from 10 kVA up, three-phase systems and AVR relay stabilizers are made in our own factory in Pakistan, and EVE cells are imported directly. We also supply bulk and export orders to the UAE and China. Message us on WhatsApp at +92 321 1644447 for stock, pricing and freight.",
  },
  {
    q: "Do you supply businesses, factories and bulk orders?",
    a: "Yes. Alongside home stabilizers and cells, we make three-phase industrial voltage stabilizers (50 kVA and above) in our own factory, to your spec, and supply EVE cells, PCB relays and LED modules in bulk for installers, manufacturers and exporters. Send us your load list or requirement and our engineers will quote it.",
  },
];

export default async function HomePage() {
  const t = await getT();
  const { lc } = await getContent();
  const mediaMap = await getMediaMap();
  const featured = FEATURED_IDS.map((id) => PRODUCTS.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => applyMedia(p, mediaMap))
    .filter((p) => !p.hidden && !isProductInHiddenFamily(p));
  const posts = (await getPublishedPosts()).slice(0, 3);
  return (
    <main>
      {/* Hero: one brand slide + product slides (home redesign, 2026-12-03) */}
      <HomeHero />

      {/* Trust band: the page's one H1, the numbers and customer logos */}
      <section className="hm-trust">
        <div className="container hm-trust-in">
          <h1 dangerouslySetInnerHTML={{ __html: t("home.h1") }}></h1>
          <div className="hm-stats">
            <div>
              <strong>1995</strong>
              <span>{t("trust.years")}</span>
            </div>
            <div>
              <strong>10,000+</strong>
              <span>{t("trust.customers")}</span>
            </div>
            <div>
              <strong>24/7</strong>
              <span>{t("hm.trust.wa")}</span>
            </div>
          </div>
        </div>
        <div className="container">
          <div className="hm-logos">
            <span>{t("hm.trustedby")}</span>
            {/* eslint-disable @next/next/no-img-element */}
            <img src="/assets/client-kns-88.webp" alt="K&N's" width={154} height={88} loading="lazy" decoding="async" />
            <img src="/assets/client-chughtai.png" alt="Chughtai Labs" width={500} height={165} loading="lazy" decoding="async" />
            <img src="/assets/client-fauji-88.webp" alt="Fauji Fertilizer" width={254} height={88} loading="lazy" decoding="async" />
            <img src="/assets/client-4-88.webp" alt="Client" width={194} height={88} loading="lazy" decoding="async" />
            <img src="/assets/client-5.png" alt="Client" width={166} height={64} loading="lazy" decoding="async" />
            {/* eslint-enable @next/next/no-img-element */}
          </div>
        </div>
      </section>

      {/* Official partner — EVE Energy. Full colour, deliberately NOT in the greyed
          clients strip: this is a supply relationship, not a logo wall. Kept
          deliberately quiet (2026-07-31) — it leads with direct factory import
          rather than a distributor-status claim, and must not out-shout the range
          section below it. */}
      <section className="partner-strip">
        <div className="container">
          <div className="partner-inner">
            <div className="partner-mark">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/partners/eve-logo-88.webp" alt="EVE Energy" className="partner-logo" width={180} height={88} loading="lazy" decoding="async" />
            </div>
            <div className="partner-copy">
              <div className="eyebrow">{t("partner.eyebrow")}</div>
              <h3>{t("partner.title")}</h3>
              <p dangerouslySetInnerHTML={{ __html: t("partner.body") }}></p>
              <div className="partner-badge">{t("partner.badge")}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Products: three big cards + rows (home redesign, 2026-12-03) */}
      <HomeRange />

      {/* Best sellers */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <div className="num">{t("sec.popular.k")}</div>
            <h2 dangerouslySetInnerHTML={{ __html: t("sec.popular.t") }}></h2>
            <Link href="/products" className="btn-link">
              {t("cta.shopall")} <span className="arrow">→</span>
            </Link>
          </div>
          <div className="pl-grid pl-pb">
            {featured.map((p) => (
              <ProductCard key={p.id} p={p} tint={tintOf(p)} from="home" />
            ))}
          </div>
        </div>
      </section>

      {/* Dealers — voltage stabilizers only (SVC now, SCR + IGBT coming; user,
          2026-10-01), never cells. MOQ 10 pcs. Price is quoted on WhatsApp,
          never printed. */}
      <section className="dealer-band" id="dealers">
        <div className="container dealer-grid">
          <div className="dealer-copy">
            <div className="eyebrow">{t("dealer.k")}</div>
            <h2 dangerouslySetInnerHTML={{ __html: t("dealer.t") }}></h2>
            <p>{t("dealer.body")}</p>
            <WhatsAppButton
              lead
              from="home-dealer"
              productName="stabilizer dealership"
              message="Hi Voltec! I want to become a Voltec stabilizer dealer. My city is "
            >
              {t("dealer.cta")}
            </WhatsAppButton>
            <Link href="/products?cat=stabilizers" className="btn-link dealer-range-link">
              {t("dealer.range")} <span className="arrow">→</span>
            </Link>
          </div>
          <div className="dealer-facts">
            {["moq", "range", "ship", "price"].map((k) => (
              <div key={k} className="dealer-fact">
                <strong>{t(`dealer.${k}.n`)}</strong>
                <span>{t(`dealer.${k}.l`)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who we serve */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <div className="num">{t("sec.serve.k")}</div>
            <h2 dangerouslySetInnerHTML={{ __html: t("sec.serve.t") }}></h2>
            <Link href="/contact" className="btn-link">
              {t("cta.talksales")} <span className="arrow">→</span>
            </Link>
          </div>
          <div className="serve-grid">
            {SERVE_KEYS.map((k) => (
              <div key={k} className="serve-card">
                <span className="serve-tag">{t(`serve.${k}.tag`)}</span>
                <h3>{t(`serve.${k}.t`)}</h3>
                <p>{t(`serve.${k}.d`)}</p>
                {k === "med" && (
                  <Link href="/medical" className="serve-cta">
                    {t("serve.med.cta")} <span className="arrow">→</span>
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why us */}
      <section className="why-band">
        <div className="container">
          <div className="why-grid">
            <div className="why-intro">
              <div className="eyebrow light">{t("why.k")}</div>
              <h2>{t("why.t")}</h2>
            </div>
            <div className="why-items">
              <div className="why-item">
                <div className="why-num">01</div>
                <h3>{t("why.1t")}</h3>
                <p>{t("why.1d")}</p>
              </div>
              <div className="why-item">
                <div className="why-num">02</div>
                <h3>{t("why.2t")}</h3>
                <p>{t("why.2d")}</p>
              </div>
              <div className="why-item">
                <div className="why-num">03</div>
                <h3>{t("why.3t")}</h3>
                <p>{t("why.3d")}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Blog teaser */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div className="num">{t("sec.learn.k")}</div>
            <h2 dangerouslySetInnerHTML={{ __html: t("sec.learn.t") }}></h2>
            <Link href="/blog" className="btn-link">
              {t("cta.readall")} <span className="arrow">→</span>
            </Link>
          </div>
          <div className="guide-grid">
            {posts.map((p) => (
              <Link key={p.id} href={`/blog/${p.slug}`} className="guide-card">
                <div className="guide-top">
                  <span className="guide-cat">{lc(p.category)}</span>
                  <span className="guide-time">{p.readTime} {t("blog.min")}</span>
                </div>
                <h3>{lc(p.title)}</h3>
                <p>{lc(p.excerpt)}</p>
                <span className="guide-link">{t("blog.readguide")} →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Brand-level FAQ — head buyer questions, also emitted as FAQPage schema */}
      <section className="section" id="faq" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="faq-wrap">
            <div className="faq-aside">
              <div
                className="num"
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 12,
                  letterSpacing: "0.14em",
                  color: "var(--ink-3)",
                  textTransform: "uppercase",
                  marginBottom: 14,
                }}
              >
                FAQ
              </div>
              <h2
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 400,
                  fontSize: "clamp(30px,3.6vw,46px)",
                  lineHeight: 1.02,
                  letterSpacing: "-0.02em",
                  margin: 0,
                }}
              >
                Which Voltec product <em>do I need?</em>
              </h2>
              <p style={{ marginTop: 16, fontSize: 14, color: "var(--ink-2)", lineHeight: 1.6 }}>
                The quick answers buyers ask most. Still unsure?{" "}
                <WhatsAppButton variant="light">Ask our team</WhatsAppButton>
              </p>
            </div>
            <div className="faq-list">
              {HOME_FAQS.map((f, i) => (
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

      {/* Showroom map + directions — Google Business Profile's "add directions /
          add a map to your website" ask, on the URL the profile links to. */}
      <ShowroomMap from="home" />

      <JsonLd
        id="ld-home-faq"
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: HOME_FAQS.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />
    </main>
  );
}
