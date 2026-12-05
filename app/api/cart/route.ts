import { NextResponse, after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { clientIp } from "@/lib/analytics-server";
import { cookie, sendServerEvent } from "@/lib/meta-capi";
import { PROD_HOSTS, isAutomationUA } from "@/lib/traffic";
import { priceLine } from "@/lib/shop-catalog";
import { normalisePhone, cleanQualify } from "@/lib/shop";

export const runtime = "nodejs";

// Keeps a copy of the browser cart so an abandoned checkout can be followed up
// (Raheel calls / the reminder job messages the people who typed a phone number and left).
// Best-effort: the shop works without the `carts` table (scripts/shop.sql).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STEPS = ["cart", "checkout", "contact", "placed"];

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const id = String(b.cartId || "");
    if (!UUID.test(id)) return NextResponse.json({ ok: false }, { status: 400 });
    const db = getSupabaseAdmin();
    if (!db) return NextResponse.json({ ok: false });

    const items = (Array.isArray(b.items) ? b.items : [])
      .slice(0, 10)
      .map((i: { id?: string; version?: string; qty?: number }) => priceLine(String(i.id || ""), String(i.version || ""), Number(i.qty) || 1))
      .filter(Boolean)
      .map((i: NonNullable<ReturnType<typeof priceLine>>) => ({ id: i.id, version: i.version, qty: i.qty, price: i.price, model: i.model }));
    const total = items.reduce((s: number, i: { price: number; qty: number }) => s + i.price * i.qty, 0);

    const c = b.contact || {};
    const phone = c.phone ? normalisePhone(String(c.phone)) : null;
    const row: Record<string, unknown> = {
      id,
      items,
      total,
      step: STEPS.includes(b.step) ? b.step : "cart",
      updated_at: new Date().toISOString(),
      ip: clientIp(req) || null,
      ua: (req.headers.get("user-agent") || "").slice(0, 300) || null,
      fbp: cookie(req, "_fbp") || null,
      fbc: cookie(req, "_fbc") || null,
    };
    if (phone) row.phone = phone;
    if (c.name) row.name = String(c.name).slice(0, 80);
    if (c.email) row.email = String(c.email).slice(0, 120);
    if (c.city) row.city = String(c.city).slice(0, 60);
    if (c.address) row.address = String(c.address).slice(0, 300);
    if (c.phoneRaw) row.phone_raw = String(c.phoneRaw).slice(0, 30);
    if (c.delivery === "delivery" || c.delivery === "pickup") row.delivery = c.delivery;
    if (b.adRef && typeof b.adRef === "object") row.ad_ref = b.adRef;
    if (b.landing) row.landing = String(b.landing).slice(0, 200);
    const qualify = cleanQualify(b.qualify);
    if (qualify) {
      row.qualify = qualify;
      if (!row.city) row.city = qualify.city;
    }

    // First time we learn who this is (phone or email): tell Meta, so the person can be
    // retargeted even if they never place the order. Live site, people only.
    const email = typeof row.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email) ? row.email : undefined;
    let firstContact = false;
    if (phone || email) {
      const { data: prev } = await db.from("carts").select("phone, email").eq("id", id).maybeSingle();
      firstContact = !prev?.phone && !prev?.email;
    }

    let { error } = await db.from("carts").upsert(row, { onConflict: "id" });
    // Before the `qualify` column exists (scripts/shop.sql), save the rest rather than nothing.
    if (error && row.qualify && /qualify|column|schema cache/i.test(error.message)) {
      delete row.qualify;
      ({ error } = await db.from("carts").upsert(row, { onConflict: "id" }));
    }

    const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(":")[0].toLowerCase();
    if (!error && firstContact && PROD_HOSTS.includes(host) && !isAutomationUA(String(row.ua || ""))) {
      after(() =>
        sendServerEvent({
          eventName: "CheckoutContact",
          eventId: `contact-${id}`,
          sourceUrl: "https://voltecappliances.com/checkout",
          user: {
            phone: phone || undefined, email, name: (row.name as string) || undefined, city: (row.city as string) || undefined,
            externalId: id, fbp: (row.fbp as string) || undefined, fbc: (row.fbc as string) || undefined,
            ip: (row.ip as string) || undefined, ua: (row.ua as string) || undefined,
          },
          custom: { currency: "PKR", value: total, content_type: "product", content_ids: items.map((i: { id: string }) => i.id) },
        }).then(() => undefined),
      );
    }
    return NextResponse.json({ ok: !error });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}

// Reminder links (/cart?restore=<id>) rebuild the cart from here. Returns the lines only, no contact details.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  // Checkout pre-fill: the visitor's city from Vercel's IP lookup (Pakistan only). Nothing stored.
  if (q.get("hint") === "1") {
    const country = req.headers.get("x-vercel-ip-country") || "";
    const city = decodeURIComponent(req.headers.get("x-vercel-ip-city") || "");
    return NextResponse.json({ city: country === "PK" && city ? city : "" });
  }
  const id = q.get("id") || "";
  if (!UUID.test(id)) return NextResponse.json({ items: [] }, { status: 400 });
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ items: [] });
  const { data } = await db.from("carts").select("items, order_ref").eq("id", id).maybeSingle();
  if (!data || data.order_ref) return NextResponse.json({ items: [], placed: !!data?.order_ref });
  const items = (Array.isArray(data.items) ? data.items : [])
    .map((i: { id: string; version: string; qty: number }) => priceLine(i.id, i.version, i.qty))
    .filter(Boolean);
  return NextResponse.json({ items });
}
