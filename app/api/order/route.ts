import { NextResponse } from "next/server";
import { after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { acModel } from "@/lib/ac-products";
import { priceLine } from "@/lib/shop-catalog";
import { ORDER_REF_RE, newOrderRef, normalisePhone, isLahore, cleanQualify, type CartItem } from "@/lib/shop";
import { clientIp, recordEvent } from "@/lib/analytics-server";
import { cookie, sendServerEvent } from "@/lib/meta-capi";
import { sendOrderEmail } from "@/lib/shop-messages";

export const runtime = "nodejs";

// Website orders, bank transfer only (no COD). Two callers:
//  - the cart checkout (2026-12-05): { ref, cartId, items[{id, version, qty}], contact, delivery, eventId }
//  - the old AC checkout:            { model: "R3", qty, name, phone, address, city }
// Every price is derived here from the catalogue, never from the browser.
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const db = getSupabaseAdmin();
    if (!db) return NextResponse.json({ error: "unavailable" }, { status: 503 });
    if (b.model && !Array.isArray(b.items)) return legacyAcOrder(b, db);

    const items = (Array.isArray(b.items) ? b.items : [])
      .slice(0, 10)
      .map((i: { id?: string; version?: string; qty?: number }) => priceLine(String(i.id || ""), String(i.version || ""), Number(i.qty) || 1))
      .filter(Boolean) as CartItem[];
    if (!items.length) return NextResponse.json({ error: "empty_cart" }, { status: 400 });

    const c = b.contact || {};
    const d = b.delivery || {};
    const name = String(c.name || "").trim().slice(0, 80);
    const phone = normalisePhone(String(c.phone || ""));
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.email || "").trim()) ? String(c.email).trim().slice(0, 120) : "";
    const method = d.method === "pickup" ? "pickup" : "delivery";
    const city = method === "pickup" ? "Lahore" : String(d.city || "").trim().slice(0, 60);
    const address = method === "pickup" ? "Showroom pickup — Abid Market, Lahore" : String(d.address || "").trim().slice(0, 300);
    if (!name || !phone || !city || !address) {
      return NextResponse.json({ error: "missing_fields", fields: { name: !name, phone: !phone, city: !city, address: !address } }, { status: 400 });
    }

    const total = items.reduce((s, i) => s + i.price * i.qty, 0);
    const eventId = String(b.eventId || "").slice(0, 64) || crypto.randomUUID();
    const cartId = /^[0-9a-f-]{36}$/i.test(String(b.cartId || "")) ? String(b.cartId) : null;
    const meta = {
      fbp: cookie(req, "_fbp") || null,
      fbc: cookie(req, "_fbc") || null,
      ip: clientIp(req) || null,
      ua: (req.headers.get("user-agent") || "").slice(0, 300),
      event_id: eventId,
      source_url: String(b.href || "").slice(0, 300),
      ab: b.ab && typeof b.ab === "object" && ["gate", "open"].includes(String(b.ab.fit)) ? { fit: String(b.ab.fit) } : null,
    };
    const first = items[0];
    const summary = items.map((i) => `${i.qty} × ${i.model}${i.version ? ` (${i.version})` : ""}`).join(", ");

    // The browser made the ref so WhatsApp could open in the same tap; take it if it is new.
    let ref = ORDER_REF_RE.test(String(b.ref || "")) ? String(b.ref) : newOrderRef();
    const rich = {
      model: first.id,
      product_name: summary,
      unit_price: first.price,
      qty: items.reduce((s, i) => s + i.qty, 0),
      total,
      customer_name: name,
      phone,
      address,
      city,
      status: "pending_payment",
      items: items.map((i) => ({ id: i.id, model: i.model, version: i.version, note: i.versionNote, qty: i.qty, price: i.price })),
      email: email || null,
      delivery: method,
      payment: "bank_transfer",
      cart_id: cartId,
      ad_ref: b.adRef && typeof b.adRef === "object" ? b.adRef : null,
      meta,
      qualify: cleanQualify(b.qualify),
    };
    let saved = false;
    let refChanged = false;
    for (let attempt = 0; attempt < 3 && !saved; attempt++) {
      const { error } = await db.from("orders").insert({ ...rich, order_ref: ref });
      if (!error) { saved = true; break; }
      if (/duplicate|unique/i.test(error.message)) { ref = newOrderRef(); refChanged = true; continue; }
      // `orders` has not had scripts/shop.sql yet: keep the extras in `notes`.
      if (/column|schema cache/i.test(error.message)) {
        const { error: e2 } = await db.from("orders").insert({
          order_ref: ref, model: rich.model, product_name: rich.product_name, unit_price: rich.unit_price, qty: rich.qty,
          total, customer_name: name, phone, address, city, status: "pending_payment",
          notes: JSON.stringify({ items: rich.items, email, delivery: method, payment: "bank_transfer", cart_id: cartId, ad_ref: rich.ad_ref, meta, qualify: rich.qualify }),
        });
        if (!e2) { saved = true; break; }
      }
      return NextResponse.json({ error: "insert_failed" }, { status: 500 });
    }
    if (!saved) return NextResponse.json({ error: "insert_failed" }, { status: 500 });

    after(async () => {
      if (cartId) {
        const { data: cart } = await db.from("carts").select("reminders").eq("id", cartId).maybeSingle();
        const reminded = Array.isArray(cart?.reminders) && cart.reminders.length > 0;
        await db.from("carts").update({
          step: "placed", order_ref: ref, phone, name, city, email: email || null, delivery: method, updated_at: new Date().toISOString(),
          ...(reminded ? { recovered_at: new Date().toISOString() } : {}),
        }).eq("id", cartId);
      }
      // Meta: "order placed, paying by bank transfer" = AddPaymentInfo. Purchase is sent only
      // when the money is confirmed (Ops → Mark paid), so ad delivery learns from real sales.
      const custom = {
        currency: "PKR", value: total, content_type: "product", order_id: ref,
        content_ids: items.map((i) => i.id), contents: items.map((i) => ({ id: i.id, quantity: i.qty, item_price: i.price })),
        num_items: rich.qty, payment_type: "bank_transfer",
      };
      const traffic = await recordEvent(req, {
        event: "order_placed",
        params: { ref, value: total, items: summary, city, delivery: method, lahore: isLahore(city), cart_id: cartId, ...(rich.ad_ref ? { ad: rich.ad_ref } : {}), ...(meta.ab ? { ab_fit: meta.ab.fit } : {}) },
        path: "/checkout",
      });
      if (traffic === "visitor") {
        await sendServerEvent({ eventName: "AddPaymentInfo", eventId, sourceUrl: meta.source_url, user: { phone, email, name, city, externalId: cartId || ref, fbp: meta.fbp || undefined, fbc: meta.fbc || undefined, ip: meta.ip || undefined, ua: meta.ua }, custom });
      }
      if (email) await sendOrderEmail({ ref, name, email, items, total, city, method });
    });

    return NextResponse.json({ ref, total, refChanged });
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
}

// Old AC checkout (/checkout?model=R3): unchanged behaviour.
async function legacyAcOrder(b: Record<string, unknown>, db: NonNullable<ReturnType<typeof getSupabaseAdmin>>) {
  const m = acModel(String(b.model || ""));
  if (!m) return NextResponse.json({ error: "invalid_model" }, { status: 400 });
  const qty = Math.max(1, Math.min(50, parseInt(String(b.qty ?? 1), 10) || 1));
  const name = String(b.name || "").trim();
  const phone = String(b.phone || "").trim();
  const address = String(b.address || "").trim();
  const city = String(b.city || "").trim();
  if (!name || !phone || !address || !city) return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  const ref = newOrderRef();
  const total = m.price * qty;
  const { error } = await db.from("orders").insert({
    order_ref: ref, model: m.code, product_name: m.name, unit_price: m.price, qty, total,
    customer_name: name, phone, address, city, status: "pending_payment",
  });
  if (error) return NextResponse.json({ error: "insert_failed" }, { status: 500 });
  return NextResponse.json({ ref, total });
}
