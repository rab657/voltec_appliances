import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { familyBySlug, membersOf, isProductInHiddenFamily } from "@/lib/showcase-data";
import type { Product } from "@/lib/types";
import ProductCard from "@/components/products/ProductCard";
import LineTabs, { type LineTab } from "@/components/products/LineTabs";
import WhatsAppButton from "@/components/WhatsAppButton";
import JsonLd from "@/components/JsonLd";
import { SITE, absUrl } from "@/lib/site";
import { getT } from "@/lib/i18n-server";
import { getMediaMap, resolveProducts } from "@/lib/product-media";
import "@/styles/products.css";

// Products page (redesign, 2026-12-03). Raheel compared ours with fronus.com/products
// and aptinverex.com/solar-batteries: the old sidebar of filters landed above the
// products on phones, cards were two cramped columns. Now: sticky product-line
// tabs, one section per line with a tinted band, cards with one plain line and
// two short specs, and readable list rows on phones.
//
// URLs are unchanged: /products (all lines), ?range=<family slug> (one line),
// ?cat=<category> (stabilizers = servo + AVR; cells, industrial, parts = one line).

interface Line {
  key: string;
  slug: string;
  href: string;
  families: string[];
  tint: string;
  name: string; // i18n key
  line: string; // i18n key
  img: string;
}

const LINES: Line[] = [
  { key: "servo", slug: "svc", href: "/products?range=svc", families: ["svc"], tint: "servo", name: "mn.servo.t", line: "rg.servo.p", img: "/assets/home/r-servo.jpg" },
  { key: "ind", slug: "industrial", href: "/products?range=industrial", families: ["industrial"], tint: "ind", name: "mn.ind.t", line: "rg.ind.p", img: "/assets/home/r-sjw.jpg" },
  { key: "cells", slug: "cells", href: "/products?cat=cells", families: ["cells"], tint: "cell", name: "mn.cells.t", line: "rg.cells.p", img: "/assets/home/r-cell.jpg" },
  { key: "avr", slug: "avr", href: "/products?range=avr", families: ["avr"], tint: "avr", name: "mn.avr.t", line: "mn.avr.d", img: "/assets/home/r-avr.png" },
  { key: "parts", slug: "parts", href: "/products?cat=parts", families: ["relay", "led"], tint: "part", name: "mn.parts.t", line: "mn.parts.d", img: "/assets/home/r-relay.png" },
];
const CAT_LINES: Record<string, string[]> = {
  stabilizers: ["servo", "avr"],
  industrial: ["ind"],
  cells: ["cells"],
  parts: ["parts"],
};

export async function generateMetadata({ searchParams }: PageProps<"/products">): Promise<Metadata> {
  const sp = await searchParams;
  const slug = typeof sp.range === "string" ? sp.range : undefined;
  const cat = typeof sp.cat === "string" ? sp.cat : undefined;
  const range = slug ? familyBySlug(slug) : undefined;
  if (range && !range.hidden) {
    return {
      title: `${range.name} — all models & prices`,
      description: range.blurb,
      alternates: { canonical: `/products?range=${range.slug}` },
    };
  }
  if (cat && CAT_LINES[cat]) {
    const t = await getT();
    const name = cat === "stabilizers" ? t("cat.stabilizers") : t(LINES.find((l) => l.key === CAT_LINES[cat][0])!.name);
    return {
      title: `${name} — all models & prices`,
      alternates: { canonical: `/products?cat=${cat}` },
    };
  }
  return {
    title: "Shop Products — Voltage Stabilizers, Lithium Cells & Industrial",
    description:
      "Servo (SVC) and AVR relay voltage stabilizers, genuine EVE lithium cells, and three-phase industrial systems to 500 kVA — from our Lahore showroom, delivered across Pakistan.",
    alternates: { canonical: "/products" },
  };
}

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const sp = await searchParams;
  const t = await getT();
  const mediaMap = await getMediaMap();
  // Code products + admin-created variants; visibility respects admin overrides.
  const resolved = resolveProducts(mediaMap);
  const isHidden = (p: Product) =>
    isProductInHiddenFamily(p) || (mediaMap[p.id] ? mediaMap[p.id].hidden : Boolean(p.hidden));

  const lines = LINES.map((l) => ({
    ...l,
    items: l.families
      .flatMap((slug) => {
        const f = familyBySlug(slug);
        return f && !f.hidden ? membersOf(f, resolved) : [];
      })
      .filter((p) => !isHidden(p)),
  })).filter((l) => l.items.length > 0);

  const rangeSlug = typeof sp.range === "string" ? sp.range : undefined;
  const cat = typeof sp.cat === "string" ? sp.cat : undefined;
  const fromRange = rangeSlug ? lines.find((l) => l.slug === rangeSlug || l.families.includes(rangeSlug)) : undefined;
  const fromCat = !fromRange && cat && CAT_LINES[cat]?.length === 1 ? lines.find((l) => l.key === CAT_LINES[cat][0]) : undefined;
  const current = fromRange ?? fromCat; // a single-line page
  const catLines = !current && cat && CAT_LINES[cat] ? lines.filter((l) => CAT_LINES[cat].includes(l.key)) : undefined;
  const shown = current ? [current] : catLines?.length ? catLines : lines;
  const entries = shown.flatMap((l) => l.items);

  const models = (n: number) => (n === 1 ? t("pl.model") : t("pl.models").replace("{n}", String(n)));
  const title = current ? t(current.name) : catLines?.length ? t("cat.stabilizers") : t("pl.h1");
  const intro = current ? t(current.line) : t("pl.intro");

  const tabs: LineTab[] = current
    ? lines.map((l) => ({ key: l.key, label: t(l.name), href: l.href, count: l.items.length }))
    : shown.map((l) => ({ key: l.key, label: t(l.name), href: `#line-${l.key}`, count: l.items.length }));

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: title,
          numberOfItems: entries.length,
          itemListElement: entries.map((p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: absUrl(`/products/${p.id}`),
            name: p.name,
          })),
        }}
      />
      <main className="pl">
        <section className="pl-head">
          <div className="container">
            <div className="pl-crumbs">
              <Link href="/">{t("nav.home")}</Link>
              <span aria-hidden="true">/</span>
              {current || catLines?.length ? (
                <>
                  <Link href="/products">{t("shop.crumb")}</Link>
                  <span aria-hidden="true">/</span>
                  <span>{title}</span>
                </>
              ) : (
                <span>{t("shop.crumb")}</span>
              )}
            </div>
            <h1>{title}</h1>
            <p>{intro}</p>
            <div className="pl-count">{models(entries.length)}</div>
          </div>
        </section>

        {tabs.length > 1 && <LineTabs tabs={tabs} active={current?.key} label={t("pl.tabs")} />}

        <div className="container">
          {current ? (
            <section className="pl-sec" id={`line-${current.key}`}>
              <div className="pl-grid">
                {current.items.map((p) => (
                  <ProductCard key={p.id} p={p} tint={current.tint} />
                ))}
              </div>
            </section>
          ) : (
            shown.map((l) => (
              <section key={l.key} className="pl-sec" id={`line-${l.key}`} aria-labelledby={`h-${l.key}`}>
                <div className={`pl-band t-${l.tint}`}>
                  <div>
                    <h2 id={`h-${l.key}`}>{t(l.name)}</h2>
                    <p>{t(l.line)}</p>
                  </div>
                  <div className="pl-band-r">
                    <span className="pl-pill">{models(l.items.length)}</span>
                    <Link href={l.href} className="pl-see">
                      {t("pl.seeLine")} <i aria-hidden="true">→</i>
                    </Link>
                  </div>
                </div>
                <div className="pl-grid">
                  {l.items.map((p) => (
                    <ProductCard key={p.id} p={p} tint={l.tint} />
                  ))}
                </div>
              </section>
            ))
          )}

          {current && (
            <section className="pl-other" aria-labelledby="pl-other-h">
              <h2 id="pl-other-h">{t("pl.other")}</h2>
              <div className="pl-rows">
                {lines
                  .filter((l) => l.key !== current.key)
                  .map((l) => (
                    <Link key={l.key} href={l.href} className="pl-rr">
                      <span className={`pl-t t-${l.tint}`}>
                        <Image src={l.img} alt="" width={60} height={60} />
                      </span>
                      <span>
                        <b>{t(l.name)}</b>
                        <small>{models(l.items.length)}</small>
                      </span>
                      <span className="pl-a" aria-hidden="true">→</span>
                    </Link>
                  ))}
              </div>
            </section>
          )}

          <section className="pl-help">
            <div>
              <h2>{t("shop.help.t")}</h2>
              <p>{t("shop.help.d")}</p>
            </div>
            <WhatsAppButton from="products-help">{t("shop.help.btn")}</WhatsAppButton>
          </section>
        </div>

        <section className="b2b-band">
          <div className="container b2b-inner">
            <div>
              <div className="eyebrow light" style={{ marginBottom: 16 }}>
                {t("b2b.k")}
              </div>
              <h2
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 400,
                  fontSize: "clamp(32px,4vw,52px)",
                  lineHeight: 1.05,
                  letterSpacing: "-0.02em",
                  margin: "0 0 16px",
                }}
              >
                {t("b2b.t")}
              </h2>
              <p
                style={{
                  fontSize: 16,
                  lineHeight: 1.6,
                  color: "oklch(95% 0.01 40 / 0.85)",
                  maxWidth: "52ch",
                  margin: 0,
                }}
              >
                {t("b2b.d")}
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
              <WhatsAppButton variant="light">{t("b2b.btn")}</WhatsAppButton>
              <a href={`tel:${SITE.phone.replace(/[^+\d]/g, "")}`} className="btn btn-ghost-light">
                {t("cta.call")} {SITE.phoneDisplay}
              </a>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
