import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { PRODUCTS, getProduct } from "@/lib/products";
import { familySlugOf, familyBySlug, membersOf, isProductInHiddenFamily } from "@/lib/showcase-data";
import { acModel } from "@/lib/ac-products";
import ProductCard from "@/components/products/ProductCard";
import { tintOf } from "@/lib/product-tint";
import JsonLd from "@/components/JsonLd";
import ViewItemTracker from "@/components/ViewItemTracker";
import CellDetail from "@/components/CellDetail";
import PdpShell, { type PdpMedia, type PdpModel, type PdpTrust } from "@/components/pdp/PdpShell";
import PdpDetails from "@/components/pdp/PdpDetails";
import "@/styles/stabilizer.css";
import "@/styles/pdp.css";
import { SITE, absUrl, VOLTEC_ORG } from "@/lib/site";
import { productOffer, productPrice } from "@/lib/product-offer";
import { rescueProduct } from "@/lib/slug-rescue";
import { getT, getContent } from "@/lib/i18n-server";
import { getMediaMap, resolveProducts } from "@/lib/product-media";
import { videoPoster, videoSource } from "@/lib/video";

export function generateStaticParams() {
  return PRODUCTS.filter((p) => !isProductInHiddenFamily(p)).map((p) => ({ id: p.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/products/[id]">): Promise<Metadata> {
  const { id } = await params;
  const product = getProduct(id);
  if (!product || isProductInHiddenFamily(product)) return { title: "Product not found" };
  // People search "<model> price in pakistan" (GSC: servo 10 kVA price ranks 6–14, EVE
  // cell price ranks 3–9 with 0 clicks) — say it in the title, and lead the
  // description with the price when the product has a public one.
  const priced = ["stabilizers", "industrial", "cells"].includes(product.categoryId);
  const pricePrefix = product.price ? `Rs ${product.price.toLocaleString("en-PK")}. ` : "";
  return {
    title: priced ? `${product.name} — Price in Pakistan` : `${product.name} — ${product.category}`,
    description: pricePrefix + product.tagline + " " + product.description.slice(0, 120),
    alternates: { canonical: `/products/${product.id}` },
    // Retired products (hidden in code, e.g. the DALY BMS, or hidden in the admin
    // overrides, e.g. 3/5/7/30 kVA) still resolve by URL but are linked from
    // nowhere — keep them out of the index.
    ...(product.hidden || (await getMediaMap())[product.id]?.hidden ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: "website",
      title: `${product.name} | ${SITE.name}`,
      description: product.tagline,
      url: absUrl(`/products/${product.id}`),
      images: [{ url: absUrl(`/${product.image}`) }],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: PageProps<"/products/[id]">) {
  const { id } = await params;
  const mediaMap = await getMediaMap();
  // Resolve includes admin-created variants (and applies name/media overrides).
  const resolved = resolveProducts(mediaMap);
  const merged = resolved.find((p) => p.id === id);
  if (!merged || isProductInHiddenFamily(merged)) {
    // Dead URLs bleed search equity — try to recognise what the slug meant before
    // giving up (see lib/slug-rescue.ts). Unconfident matches still 404.
    const rescue = rescueProduct(id);
    if (rescue) permanentRedirect(rescue);
    notFound();
  }
  // Every model gets its OWN page (user decision 2026-08-19) — no redirect to
  // the family showcase, no in-page model switching. Range navigation happens
  // via sibling link chips in the buy panel.
  const product = merged;
  const phoneHref = `tel:${SITE.phone.replace(/[^+\d]/g, "")}`;
  const famSlug = familySlugOf(product);
  const family = famSlug ? familyBySlug(famSlug) : undefined;
  const t = await getT();
  const { lc } = await getContent();
  const familyName = family ? lc(family.name) : "";
  const gallery = merged.images && merged.images.length ? merged.images : [product.image];
  // Photos first, then any clips — the gallery only plays self-hosted files, so
  // a YouTube/Vimeo link (which the admin UI allows) is skipped rather than
  // rendered as a dead <video>.
  const media: PdpMedia[] = [
    ...gallery.map((src) => ({ type: "img" as const, src })),
    ...(merged.videos || []).flatMap((url) => {
      const v = videoSource(url);
      return v && v.kind === "file"
        ? [{ type: "video" as const, src: v.src, poster: videoPoster(v.src) }]
        : [];
    }),
  ];

  // Related products, Alladin-style: the OTHER capacities/models of this range
  // come first (the buy panel stays purely single-product — user decision
  // 2026-08-19), then other visible products from the same category.
  const famMembers = family ? membersOf(family, resolved).filter((p) => !p.hidden) : [];
  const siblings = famMembers.filter((p) => p.id !== product.id);
  const sameCat = resolved.filter(
    (x) =>
      x.id !== product.id &&
      x.categoryId === product.categoryId &&
      !x.hidden &&
      !isProductInHiddenFamily(x) &&
      !siblings.some((s) => s.id === x.id),
  );
  const related = [...siblings, ...sameCat].slice(0, 4);

  // Priced AC models (R2/R3/R4) map to the bank-transfer checkout.
  const rMatch = product.name.match(/\bR[2-9]\b/);
  const ac = rMatch ? acModel(rMatch[0]) : undefined;
  const price = merged.price ?? ac?.price;
  const isStab = product.categoryId === "stabilizers" || product.categoryId === "industrial";
  const spec = (re: RegExp) => (product.specs.find((s) => re.test(s[0])) || [])[1];
  const glance: [string, string][] | undefined = isStab
    ? ([
        [t("cfg.bestfor"), lc(product.useFor || spec(/capacity/i) || "")],
        [t("cfg.input"), lc(spec(/input/i) || spec(/works from/i) || "")],
        [t("cfg.output"), lc(spec(/output/i) || "")],
        [t("cfg.efficiency"), lc(spec(/efficiency/i) || spec(/response|correction/i) || "")],
      ] as [string, string][])
    : undefined;
  const trust: PdpTrust[] =
    product.tech === "AVR"
      ? [
          { icon: "shield", k: "pp.trust.wty1" },
          { icon: "store", k: "cfg.moq" },
          { icon: "truck", k: "pp.trust.deliv" },
          { icon: "bank", k: "pp.trust.pay" },
        ]
      : isStab
        ? [
            { icon: "check", k: "pp.trust.cert" },
            { icon: "box", k: "pp.trust.custom" },
            { icon: "truck", k: "pp.trust.deliv" },
            { icon: "bank", k: "pp.trust.pay" },
          ]
        : [
            { icon: "truck", k: "pp.trust.deliv" },
            { icon: "bank", k: "pp.trust.pay" },
            { icon: "store", k: "cfg.moq" },
          ];

  return (
    <>
      <ViewItemTracker
        id={product.id}
        name={product.name}
        category={product.category}
      />
      {/* Product markup must carry offers/review/aggregateRating or Search
          Console flags it critical — inquiry-only products get no Product
          schema at all (breadcrumbs + org markup still describe the page). */}
      {productOffer(product) && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Product",
            name: product.name,
            description: product.description,
            category: product.category,
            sku: product.id.toUpperCase(),
            // EVE cells carry the manufacturer's brand (Voltec is the seller, set
            // on the Offer); every other line is sold under the Voltec name.
            brand: { "@type": "Brand", name: /^EVE\b/.test(product.name) ? "EVE" : SITE.shortName },
            image: absUrl(`/${product.image}`),
            // Voltec makes the AVR A-series; the other lines are imported (brand stays Voltec).
            ...(product.tech === "AVR" ? { manufacturer: VOLTEC_ORG } : {}),
            additionalProperty: product.specs.map(([k, v]) => ({
              "@type": "PropertyValue",
              name: k,
              value: v,
            })),
            offers: productOffer(product),
          }}
        />
      )}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
            { "@type": "ListItem", position: 2, name: "Products", item: absUrl("/products") },
            {
              "@type": "ListItem",
              position: 3,
              name: product.category,
              item: absUrl(`/products?cat=${product.categoryId}`),
            },
            { "@type": "ListItem", position: 4, name: product.name },
          ],
        }}
      />
      {product.cell ? (
        <CellDetail product={{ ...product, image: gallery[0], images: gallery, price: merged.price }} />
      ) : (
      <main>
        <section style={{ padding: "28px 0 0" }}>
          <div className="container">
            <div
              className="crumbs"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                letterSpacing: "0.14em",
                color: "var(--ink-3)",
                textTransform: "uppercase",
                display: "flex",
                gap: 10,
              }}
            >
              <Link href="/">{t("nav.home")}</Link> <span>/</span>
              <Link href="/products">{t("nav.products")}</Link> <span>/</span>
              <Link href={`/products?cat=${product.categoryId}`}>{lc(product.category)}</Link>{" "}
              <span>/</span>
              <span>{lc(product.name)}</span>
            </div>
          </div>
        </section>

        <section>
          <div className="container">
            <PdpShell
              h1={lc(product.name)}
              lede={lc(product.tagline)}
              model={
                {
                  id: product.id,
                  name: lc(product.name),
                  waName: product.name,
                  sku: product.id.toUpperCase(),
                  type: lc(product.category),
                  price,
                  compareAt: merged.compareAt,
                  unitNote: price ? t("cfg.perunit") : undefined,
                  media,
                  status: product.status,
                  tech: product.tech,
                  badge: product.badge,
                  glance,
                  buyHref: ac ? `/checkout?model=${ac.code}` : undefined,
                } satisfies PdpModel
              }
              familySlug={famSlug}
              badges={
                product.status === "upcoming"
                  ? [t("pdp.preorderopen"), t("pp.since")]
                  : [
                      ...(productPrice(product) ? [t("pp.ready")] : []),
                      t("pp.since"),
                      ...(product.badge ? [lc(product.badge)] : []),
                    ]
              }
              datasheet={product.datasheet}
              trust={trust}
              phone={phoneHref}
            />

            {family && siblings.length > 0 && (
              <Link
                href={`/products?range=${family.slug}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 16,
                  padding: "16px 20px",
                  margin: "0 auto 8px",
                  maxWidth: 900,
                  borderRadius: 12,
                  background: "var(--ink)",
                  color: "#fff",
                  textDecoration: "none",
                }}
              >
                <span style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <span
                    className="mono"
                    style={{
                      fontSize: 10,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      color: "var(--steel-bright, oklch(68% 0.14 245))",
                    }}
                  >
                    {familyName} · {t("pdp.allmodels")}
                  </span>
                  <span
                    style={{
                      fontFamily: "var(--font-display)",
                      fontSize: 20,
                      lineHeight: 1.1,
                    }}
                  >
                    {t("pdp.seerange").replace("{n}", String(famMembers.length))}
                  </span>
                </span>
                <span className="arrow" style={{ fontSize: 20 }}>
                  →
                </span>
              </Link>
            )}

            <PdpDetails
              description={lc(product.description)}
              features={(product.features || []).map((f) => lc(f))}
              specs={product.specs.map(([k, v]) => [lc(k), lc(v)] as [string, string])}
            />

            {/* Product brochure (e.g. the SVC-10KVA (INV) solar brochure): both pages + the PDF */}
            {product.brochure && (
              <section className="pp-brochure hyb-brochure" style={{ maxWidth: 900, margin: "0 auto 32px" }}>
                <div>
                  <h2 className="med-h2" style={{ fontSize: "clamp(26px,3vw,34px)" }}>The brochure</h2>
                  <p className="med-body">
                    Both pages: what it does, where it goes, and the full specifications. Share it with your installer.
                  </p>
                  <a href={`/${product.brochure.pdf}`} className="btn btn-ghost" download style={{ marginTop: 14 }}>
                    Download the brochure (PDF)
                  </a>
                </div>
                <div className="hyb-brochure-pages">
                  {product.brochure.pages.map((src, i) => (
                    <a key={src} href={`/${product.brochure!.pdf}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/${src}`} alt={`${product.name} brochure, page ${i + 1}`} loading="lazy" />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {product.guide && (
              <Link
                href={product.guide.href}
                className="btn-link"
                style={{ display: "block", maxWidth: 900, margin: "0 auto 28px", fontWeight: 600 }}
              >
                {product.guide.label} <span className="arrow">→</span>
              </Link>
            )}

            <div
              style={{
                margin: "0 auto 40px",
                maxWidth: 900,
                padding: 24,
                background: "var(--accent-soft)",
                border: "1px solid var(--accent)",
                borderRadius: 8,
              }}
            >
              <div
                className="mono"
                style={{
                  fontSize: 10,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: "var(--accent-deep)",
                  marginBottom: 10,
                }}
              >
                {t("pdp.note.k")}
              </div>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: "var(--ink)" }}>
                {t("pdp.note.d")}
              </p>
            </div>
          </div>
        </section>

        {related.length > 0 && (
          <section className="section">
            <div className="container">
              <div className="section-head">
                <div className="num">{t("pdp.related.n")}</div>
                <h2 dangerouslySetInnerHTML={{ __html: t("pdp.related.t") }} />
                <Link href={`/products?cat=${product.categoryId}`} className="btn-link">
                  {t("pdp.seeall")} <span className="arrow">→</span>
                </Link>
              </div>
              <div className="pl-grid pl-pb">
                {related.map((p) => (
                  <ProductCard key={p.id} p={p} tint={tintOf(p)} from="related" />
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      )}
    </>
  );
}
