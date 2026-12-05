import { NextResponse } from "next/server";
import { opsAuthorised } from "@/lib/ops-bearer";
import { getSupabaseAdmin } from "@/lib/supabase";
import { sendServerEvent } from "@/lib/meta-capi";
import { sendEmail, paymentConfirmedEmail, dispatchedEmail, WA_CHAT, type OrderMsg } from "@/lib/shop-messages";
import type { DeliveryMethod } from "@/lib/shop";

export const runtime = "nodejs";

// Ops → website: move a website order on (Ops /web-orders). Private: Bearer = this site's
// service-role key (lib/ops-bearer.ts). The website holds the Meta and WhatsApp keys, so the
// follow-ups happen here:
//   paid        → Meta CAPI Purchase (the real sale, deduped by order ref) + email + WhatsApp text
//   dispatched  → email + WhatsApp text (cargo name / bilty number)
//   cancelled   → nothing sent
// WhatsApp texts go only inside a 24-hour window (the buyer wrote in the last 24 h); otherwise
// the answer says so and Ops shows "send by hand" (templates order_payment_confirmed /
// order_dispatched once Meta approves them).

type Body = { ref?: string; status?: "paid" | "dispatched" | "cancelled" | "pending_payment"; cargo?: string; tracking?: string; by?: string; notify?: boolean };

export async function POST(req: Request) {
  if (!opsAuthorised(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const ref = String(b.ref || "");
  const status = b.status;
  if (!/^VLT-[A-Z0-9]{4,8}$/.test(ref) || !status || !["paid", "dispatched", "cancelled", "pending_payment"].includes(status)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const { data: o } = await db.from("orders").select("*").eq("order_ref", ref).maybeSingle();
  if (!o) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = { status };
  if (status === "paid" && !o.paid_at) patch.paid_at = nowIso;
  if (status === "pending_payment" || status === "cancelled") {
    patch.paid_at = null;
    patch.dispatched_at = null;
  }
  if (status === "dispatched") {
    patch.dispatched_at = nowIso;
    if (!o.paid_at) patch.paid_at = nowIso;
  }
  const note = [o.notes && !String(o.notes).startsWith("{") ? o.notes : null, b.cargo || b.tracking ? `Cargo: ${[b.cargo, b.tracking].filter(Boolean).join(" · ")}` : null]
    .filter(Boolean).join("\n");
  if (note && !String(o.notes || "").startsWith("{")) patch.notes = note;

  let { error } = await db.from("orders").update(patch).eq("order_ref", ref);
  if (error && /column|schema cache/i.test(error.message)) {
    ({ error } = await db.from("orders").update({ status }).eq("order_ref", ref)); // before scripts/shop.sql
  }
  if (error) return NextResponse.json({ error: "Could not update the order." }, { status: 500 });

  const sent: string[] = [];
  if (b.notify === false || status === "cancelled" || status === "pending_payment") return NextResponse.json({ ok: true, sent });

  let extra: { items?: OrderMsg["items"]; email?: string; delivery?: string; meta?: Record<string, string> } = {};
  try { extra = o.notes && String(o.notes).startsWith("{") ? JSON.parse(o.notes) : {}; } catch { /* plain notes */ }
  const items = (o.items || extra.items || [{ model: o.product_name, qty: o.qty, price: o.unit_price }]).map((i: OrderMsg["items"][number]) => ({ ...i, image: i.image || "/assets/solar/svc10-solar-studio.jpg" }));
  const msg: OrderMsg & { cargo?: string; tracking?: string } = {
    ref, name: o.customer_name, email: o.email || extra.email, items, total: Number(o.total), city: o.city,
    method: ((o.delivery || extra.delivery) === "pickup" ? "pickup" : "delivery") as DeliveryMethod, cargo: b.cargo, tracking: b.tracking,
  };
  const meta = (o.meta || extra.meta || {}) as Record<string, string>;

  // 1 · Meta: the real sale. Once per order (event_id = ref), even if Ops presses it twice.
  // Orders placed on a dev server or preview never reach Meta: a test order must not teach ad
  // delivery a fake Rs 90,000 sale.
  const fromLiveSite = /^https:\/\/(www\.)?voltecappliances\.com\//.test(meta.source_url || "https://voltecappliances.com/");
  if (fromLiveSite && (status === "paid" || (status === "dispatched" && !o.paid_at))) {
    const ok = await sendServerEvent({
      eventName: "Purchase",
      eventId: `purchase-${ref}`,
      actionSource: "website",
      sourceUrl: meta.source_url || "https://voltecappliances.com/checkout",
      user: { phone: o.phone, email: msg.email, name: o.customer_name, city: o.city, externalId: o.cart_id || ref, fbp: meta.fbp, fbc: meta.fbc, ip: meta.ip, ua: meta.ua },
      custom: {
        currency: "PKR", value: Number(o.total), order_id: ref, content_type: "product",
        content_ids: items.map((i: { id?: string; model: string }) => i.id || i.model),
        contents: items.map((i: { id?: string; model: string; qty: number; price: number }) => ({ id: i.id || i.model, quantity: i.qty, item_price: i.price })),
      },
    });
    if (ok) sent.push("meta_purchase");
  }

  // 2 · Email.
  if (msg.email) {
    const e = status === "paid" ? paymentConfirmedEmail(msg) : dispatchedEmail(msg);
    if (await sendEmail(msg.email, e)) sent.push("email");
  }

  // 3 · WhatsApp text, only inside the 24-hour window.
  const phone = String(o.phone || "").replace(/\D/g, "");
  const { data: lastIn } = await db.from("whatsapp_messages").select("created_at").eq("wa_id", phone).eq("direction", "in")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  const open = lastIn && Date.now() - new Date(lastIn.created_at).getTime() < 23.5 * 3600_000;
  if (open && process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID) {
    const text = status === "paid" ? WA_CHAT.paymentConfirmed(msg) : WA_CHAT.dispatched(msg);
    const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: phone, type: "text", text: { body: text } }),
    }).catch(() => null);
    if (res?.ok) {
      sent.push("whatsapp");
      const j = await res.json().catch(() => ({}));
      await db.from("whatsapp_messages").insert({
        wa_id: phone, direction: "out", type: "human:text", body: text, sent_at: nowIso,
        raw: { source: "ops-web-order", by: b.by || "ops", wamid: j?.messages?.[0]?.id ?? null },
      }).then(() => undefined, () => undefined);
    }
  }
  return NextResponse.json({ ok: true, sent, whatsappWindow: !!open });
}
