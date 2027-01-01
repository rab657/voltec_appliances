import { MACHINE_PAGES } from "@/lib/industrial-machines";
import { HUB_PATH, INDUSTRIAL_SIZES, sizePath } from "@/lib/industrial-sizes";
import { MEDICAL_PAGES } from "@/lib/medical-pages";
import type { MetadataRoute } from "next";
import { getMediaMap, resolveProducts } from "@/lib/product-media";
import { FAMILIES, isProductInHiddenFamily } from "@/lib/showcase-data";
import { getPublishedPosts } from "@/lib/blog";
import { absUrl } from "@/lib/site";
import { SIZING_PRESETS } from "@/lib/sizing-presets";

// A sitemap.ts is a Route Handler and is CACHED AT BUILD TIME by default. Blog
// posts are seeded straight into Supabase (see scripts/seed-*.mts) and go live
// without a deploy, so a build-time sitemap silently omits every post published
// since the last deploy — /blog/eve-cells-original-test-report was live and
// missing from the sitemap on 2026-09-21 for exactly this reason. Revalidating
// hourly was meant to keep it honest, but on Vercel the ISR copy never regenerated:
// on 2026-11-16 the sitemap was still the 16:38 build 4+ hours later and missed the
// newly published comparison post. Render per request (like llms.txt): one cheap
// Supabase read per crawl is fine.
/** Last real edit of the home, About and industrial pages. Change it when their content changes. Every page used to
 *  say "modified now" on every crawl, which teaches search engines to ignore the date; pages without a known date
 *  now carry none. */
const REVIEWED = new Date("2027-01-01");

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: absUrl("/"), lastModified: REVIEWED, changeFrequency: "weekly", priority: 1 },
    { url: absUrl("/products"), changeFrequency: "weekly", priority: 0.9 },
    // The dated price list — owns "voltage stabilizer price in pakistan".
    { url: absUrl("/voltage-stabilizer-price-in-pakistan"), changeFrequency: "weekly", priority: 0.9 },
    // Sizing calculator + worked answers (2026-11-13) — the pages answer engines quote.
    { url: absUrl("/stabilizer-size-calculator"), changeFrequency: "monthly", priority: 0.9 },
    { url: absUrl("/stabilizer-size"), changeFrequency: "monthly", priority: 0.85 },
    { url: absUrl("/ac"), changeFrequency: "weekly", priority: 0.9 },
    // ⚠️ /industrial was omitted here until 2026-09-21 and had 0 organic impressions in
    // 28 days as a result — it is the bulk / tender / importer page and the destination
    // of the live Google Search campaign. Never drop a real route from this list.
    { url: absUrl("/industrial"), lastModified: REVIEWED, changeFrequency: "weekly", priority: 0.9 },
    { url: absUrl(HUB_PATH), lastModified: REVIEWED, changeFrequency: "weekly", priority: 0.9 },
    ...INDUSTRIAL_SIZES.map((x) => ({ url: absUrl(sizePath(x)), lastModified: REVIEWED, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...MACHINE_PAGES.map((m) => ({ url: absUrl(`/industrial/${m.slug}`), lastModified: REVIEWED, changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: absUrl("/industrial/best-3-phase-stabilizer-pakistan"), lastModified: REVIEWED, changeFrequency: "monthly", priority: 0.85 },
    { url: absUrl("/industrial/3-phase-stabilizer-price-pakistan"), lastModified: REVIEWED, changeFrequency: "monthly", priority: 0.8 },
    { url: absUrl("/solar"), changeFrequency: "monthly", priority: 0.8 },
    // Owns "stabilizer for solar inverter", hybrid and on-grid (2026-12-02): sizes, the public 10 kVA price, net metering.
    { url: absUrl("/stabilizer-for-solar-inverter"), changeFrequency: "monthly", priority: 0.9 },
    { url: absUrl("/medical"), changeFrequency: "monthly", priority: 0.9 },
    ...MEDICAL_PAGES.map((m) => ({ url: absUrl(`/medical/${m.slug}`), changeFrequency: "monthly" as const, priority: 0.8 })),
    // Pre-order page for the coming-soon solid-state (SCR + IGBT) range.
    { url: absUrl("/pre-order"), changeFrequency: "weekly", priority: 0.8 },
    { url: absUrl("/blog"), changeFrequency: "weekly", priority: 0.7 },
    { url: absUrl("/about"), lastModified: REVIEWED, changeFrequency: "monthly", priority: 0.5 },
    { url: absUrl("/contact"), changeFrequency: "monthly", priority: 0.6 },
    { url: absUrl("/warranty-returns"), changeFrequency: "yearly", priority: 0.4 },
    { url: absUrl("/privacy"), changeFrequency: "yearly", priority: 0.2 },
  ];

  // Every model has its own page (2026-08-19) — stabilizers/industrial too.
  // Same list the site shows: admin overrides can hide models (e.g. 3/5/7/30 kVA).
  const productPages: MetadataRoute.Sitemap = resolveProducts(await getMediaMap()).filter(
    (p) => !p.hidden && !isProductInHiddenFamily(p),
  ).map((p) => ({
    url: absUrl(`/products/${p.id}`),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const showcasePages: MetadataRoute.Sitemap = FAMILIES.filter((f) => !f.hidden).map((f) => ({
    url: absUrl(`/showcase/${f.slug}`),
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  const posts = await getPublishedPosts();
  const blogPages: MetadataRoute.Sitemap = posts.map((p) => ({
    url: absUrl(`/blog/${p.slug}`),
    lastModified: new Date(p.date),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const sizingPages: MetadataRoute.Sitemap = SIZING_PRESETS.map((p) => ({
    url: absUrl(`/stabilizer-size/${p.slug}`),
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  return [...staticPages, ...sizingPages, ...productPages, ...showcasePages, ...blogPages];
}
