import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { PRODUCTS, getProduct } from "@/lib/products";
import { familySlugOf, familyBySlug, membersOf, isProductInHiddenFamily } from "@/lib/showcase-data";
import { acModel } from "@/lib/ac-products";
import { shopProduct } from "@/lib/shop-catalog";
import ProductCard from "@/components/products/ProductCard";
import { tintOf } from "@/lib/product-tint";
import JsonLd from "@/components/JsonLd";
import ViewItemTracker from "@/components/ViewItemTracker";
import ProductHero, { type HeroMedia, type HeroModel } from "@/components/pdp/ProductHero";
import { SpecsSection, FeaturesSection, ProblemSection, ExtraSection, LiveSection, FaqSection, AskBand } from "@/components/pdp/ProductSections";
import "@/styles/stabilizer.css";
import "@/styles/pdp.css";
import "@/styles/pdp2.css";
import { SITE, absUrl, VOLTEC_ORG, isVoltecMade } from "@/lib/site";
import { productOffer } from "@/lib/product-offer";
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
  const media: HeroMedia[] = [
    ...gallery.map((src) => ({ type: "img" as const, src })),
    ...(merged.videos || []).flatMap((url) => {
      const v = videoSource(url);
      return v && v.kind === "file"
        ? [{ type: "video" as const, src: v.src, poster: videoPoster(v.src) }]
        : [];
    }),
  ];

  // Related products: the OTHER visible models of this range first, then other
  // visible products from the same category.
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
  const pg = product.page || {};
  const cell = product.cell;

  // Cells keep their extra photos and clips on `cell`; fold them into the gallery.
  const heroMedia: HeroMedia[] = cell
    ? [
        ...media.filter((x) => x.type === "img"),
        ...(cell.gallery || []).map((src) => ({ type: "img" as const, src })),
        ...(cell.videos || []).map((v) => ({ type: "video" as const, src: v.src, poster: v.poster })),
      ]
    : media;
  const firstVideo = heroMedia.find((x) => x.type === "video");
  const secondVideo = heroMedia.filter((x) => x.type === "video")[1];

  // Spec tiles: the product's own, else short values from the spec table (+ the
  // 1-year warranty every stabilizer carries).
  const short = (v: string) => v.split(" (")[0].trim();
  const tiles: [string, string][] = pg.tiles
    ? pg.tiles.map(([v, l]) => [lc(v), lc(l)] as [string, string])
    : (() => {
        const out: [string, string][] = product.specs
          .map(([k, v]) => [lc(short(v)), lc(k)] as [string, string])
          .filter(([v]) => v.length > 0 && v.length <= 26)
          .slice(0, isStab ? 5 : 6);
        if (isStab && !out.some(([, l]) => /warranty/i.test(l))) out.push(["1 year", lc("Warranty")]);
        return out;
      })();

  const h1 = lc(pg.h1 || product.name);
  const specRows: [string, string][] = [
    ...product.specs.map(([k, v]) => [lc(k), lc(v)] as [string, string]),
    ...(cell?.certifications?.length ? [[lc("Certifications (EVE)"), cell.certifications.join(", ")] as [string, string]] : []),
  ];
  const download = product.brochure
    ? { href: product.brochure.pdf, label: t("p2.brochure") }
    : product.datasheet
      ? { href: product.datasheet, label: t("p2.datasheet") }
      : undefined;
  const featureCards = pg.featureCards
    ? pg.featureCards.map((c) => ({ title: lc(c.title), text: lc(c.text) }))
    : (product.features || cell?.features || []).map((f) => ({ title: lc(f) }));
  const faqs = [
    ...(pg.faqs || []).map((f) => ({ q: lc(f.q), a: lc(f.a) })),
    // Answer engines answer "where can I buy X" from this: the product page itself, nationwide.
    { q: t("p2.fq.buy").replace("{n}", product.name), a: t("p2.fa.buy") },
    { q: t("p2.fq.pay"), a: t("p2.fa.pay") },
    { q: t("p2.fq.see"), a: t("p2.fa.see") },
  ];
  const hero: HeroModel = {
    id: product.id,
    waName: product.name,
    h1,
    subtitle: pg.subtitle && lc(pg.subtitle),
    eyebrow: lc(pg.eyebrow || product.category),
    lede: lc(pg.lede || product.tagline),
    photoBadge: pg.photoBadge ? lc(pg.photoBadge) : product.status === "upcoming" ? t("p2.soon") : t("p2.inStock"),
    brandBadge: pg.brandBadge && { ...pg.brandBadge, label: lc(pg.brandBadge.label) },
    tiles,
    versions: pg.versions?.map((v) => ({ ...v, label: lc(v.label), note: v.note && lc(v.note) })),
    versionsLabel: pg.versionsLabel && lc(pg.versionsLabel),
    price,
    compareAt: merged.compareAt,
    priceNote: pg.priceNote && lc(pg.priceNote),
    cartonSize: cell?.cartonSize,
    media: heroMedia,
    status: product.status,
    liveCta: pg.liveCta ? lc(pg.liveCta) : firstVideo ? t("p2.watch") : undefined,
    liveTarget: cell ? "wa" : "video",
    buyHref: ac ? `/checkout?model=${ac.code}` : undefined,
    buy: shopProduct(product.id) ?? undefined,
    inStock: product.status !== "upcoming",
  };

  return (
    <>
      <ViewItemTracker
        id={product.id}
        name={product.name}
        category={product.category}
        price={price}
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
            // Only the lines Voltec makes itself carry it as manufacturer (brand stays Voltec).
            ...(isVoltecMade(product) ? { manufacturer: VOLTEC_ORG } : {}),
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
      {faqs.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }}
        />
      )}
      <main className="p2">
        <div className="container">
          <nav className="p2-crumbs mono" aria-label="Breadcrumb">
            <Link href="/">{t("nav.home")}</Link>
            <span aria-hidden="true">/</span>
            <Link href={family ? `/products?range=${family.slug}` : `/products?cat=${product.categoryId}`}>{family ? familyName : lc(product.category)}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{h1}</span>
          </nav>

          <ProductHero m={hero} phoneHref={phoneHref} phoneDisplay={SITE.phoneDisplay} />

          <SpecsSection eyebrow={t("p2.eSpecs")} title={h1.length > 28 ? t("p2.eSpecs") : t("p2.specsT").replace("{n}", h1)} specs={specRows} download={download} />

          <FeaturesSection eyebrow={t("p2.eFeat")} title={pg.featuresTitle ? lc(pg.featuresTitle) : t("p2.featT")} cards={featureCards} />

          {pg.problems && pg.problems.length > 0 && (
            <ProblemSection
              eyebrow={t("p2.eProblem")}
              title={lc(pg.problemsTitle || "")}
              problems={pg.problems.map((p) => ({ when: p.when && lc(p.when), title: lc(p.title), text: lc(p.text) }))}
              fixLabel={t("p2.fix")}
              fix={pg.fix && lc(pg.fix)}
            />
          )}

          {pg.extra && <ExtraSection title={lc(pg.extra.title)} cards={pg.extra.cards.map((c) => ({ title: lc(c.title), text: lc(c.text) }))} />}

          {firstVideo && (
            <LiveSection
              eyebrow={t("p2.eLive")}
              title={pg.live ? lc(pg.live.title) : t("p2.liveT")}
              text={pg.live ? lc(pg.live.text) : t("p2.liveD")}
              stats={pg.live?.stats?.map(([v, l]) => [lc(v), lc(l)] as [string, string])}
              video={firstVideo}
            />
          )}

          {pg.live2 && secondVideo && (
            <LiveSection
              eyebrow={t("p2.eLive")}
              title={lc(pg.live2.title)}
              text={lc(pg.live2.text)}
              stats={pg.live2.stats?.map(([v, l]) => [lc(v), lc(l)] as [string, string])}
              video={secondVideo}
            />
          )}

          {product.guide && (
            <Link href={product.guide.href} className="p2-guide">
              {lc(product.guide.label)} <span aria-hidden="true">→</span>
            </Link>
          )}

          <FaqSection title={t("p2.faqT")} faqs={faqs} />

          <AskBand
            title={h1.length > 28 ? t("p2.askT2") : t("p2.askT").replace("{n}", h1)}
            line={pg.askLine ? lc(pg.askLine) : t("p2.askD")}
            waLabel={t("p2.waUs")}
            waName={product.name}
            callLabel={t("p2.call").replace("{p}", SITE.phoneDisplay)}
            phoneHref={phoneHref}
          />

          {related.length > 0 && (
            <section className="p2-sec p2-related">
              <div className="p2-head">
                <h2 className="p2-h2">{t("p2.others")}</h2>
                <Link href={family ? `/products?range=${family.slug}` : `/products?cat=${product.categoryId}`} className="p2-more">
                  {t("p2.seeAll").replace("{n}", String(family ? famMembers.length : related.length + 1))} <span aria-hidden="true">→</span>
                </Link>
              </div>
              <div className="pl-grid pl-pb">
                {related.map((p) => (
                  <ProductCard key={p.id} p={p} tint={tintOf(p)} from="related" />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
