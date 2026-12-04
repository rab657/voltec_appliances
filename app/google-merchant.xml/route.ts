import { feedRows } from "@/lib/chatgpt-feed";
import { absUrl } from "@/lib/site";

// Product feed for Google Merchant Center (Data sources → Add products from a file → link,
// fetched daily). Merchant Center's products are what Google shows on the Business Profile and
// in Search/Shopping, each linking to its product page, where the buyer orders on WhatsApp
// (Raheel, 2026-12-04: "take them up to our website where they can place an order on whatsapp").
// Same rows, copy and prices as the ChatGPT feed (lib/chatgpt-feed.ts), so a price change in
// lib/products.ts reaches Google on the next daily fetch. Links use the bare domain, which
// Merchant Center has claimed (www 308-redirects to it).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const items = (await feedRows()).map((r) => {
    const tags: [string, string][] = [
      ["g:id", r.item_id],
      ["title", r.title],
      ["description", r.description],
      ["link", absUrl(`/products/${r.item_id}`)],
      ["g:image_link", r.image_url],
      ["g:availability", "in_stock"],
      ["g:price", r.price],
      ...(r.sale_price ? ([["g:sale_price", r.sale_price]] as [string, string][]) : []),
      ["g:condition", "new"],
      ["g:brand", r.brand],
      ["g:identifier_exists", "no"],
      // Free local listings are not offered in Pakistan (Google's supported-country list, checked
      // 2026-12-04) and local inventory ads are paid, with ads paused. Without these two lines every
      // product carries a "Missing local inventory data" warning. Remove them to try local again.
      ["g:excluded_destination", "Free_local_listings"],
      ["g:excluded_destination", "Local_inventory_ads"],
      // Merchant Center return policies (2026-12-04, /warranty-returns): stabilizers use the account's
      // default policy; cells use the policy labelled "cells" (no returns after delivery).
      ...(r.brand === "EVE" ? ([["g:return_policy_label", "cells"]] as [string, string][]) : []),
    ];
    return `<item>${tags.map(([k, v]) => `<${k}>${esc(v)}</${k}>`).join("")}</item>`;
  });
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>` +
    `<title>Voltec Appliances</title><link>${absUrl("/")}</link>` +
    `<description>Voltec voltage stabilizers and EVE lithium cells, delivered anywhere in Pakistan.</description>\n` +
    items.join("\n") +
    `\n</channel></rss>\n`;
  return new Response(xml, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600" },
  });
}
