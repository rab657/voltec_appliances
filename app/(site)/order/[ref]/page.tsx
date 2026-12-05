import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { getSupabaseAdmin } from "@/lib/supabase";
import { SITE } from "@/lib/site";
import { fmtRs } from "@/lib/shop";
import { ShopFlow, CopyBtn, OrderWaButton } from "@/components/cart/ShopBits";
import "@/styles/shop.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, title: "Your order — Voltec" };

// Order placed (2026-12-05): bank details with copy buttons, the WhatsApp step with the order
// number filled in, and what happens next. Works for cart orders and old AC orders.

type Line = { id?: string; model: string; version?: string; note?: string; qty: number; price: number };
type Order = {
  order_ref: string; model: string; product_name: string; qty: number; unit_price: number; total: number;
  customer_name: string; city: string; address: string; status: string; created_at: string;
  items?: Line[] | null; delivery?: string | null; notes?: string | null; paid_at?: string | null; dispatched_at?: string | null;
};

const IMAGES: Record<string, string> = {
  "vt-svc-10k-inv": "/assets/solar/svc10-solar-studio.jpg",
};

export default async function OrderPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ placed?: string; wa?: string }> }) {
  const { ref } = await params;
  const sp = await searchParams;
  const db = getSupabaseAdmin();
  let order: Order | null = null;
  if (db && /^VLT-[A-Z0-9]{4,8}$/.test(ref)) {
    const { data } = await db.from("orders").select("*").eq("order_ref", ref).maybeSingle();
    order = (data as Order) || null;
  }

  if (!order) {
    return (
      <section className="od">
        <ShopFlow />
        <div className="od-wrap">
          <h1 className="od-h1">Order not found</h1>
          <p className="od-lede">We couldn&apos;t find order <b>{ref}</b>. Check the link, or message us on WhatsApp — {SITE.phoneDisplay}.</p>
          <Link className="ct-cta" href="/">Back to Voltec</Link>
        </div>
      </section>
    );
  }

  // Lines: the `items` column, else notes JSON (before scripts/shop.sql), else the old single line.
  let extra: { items?: Line[]; delivery?: string } = {};
  try {
    extra = order.notes ? JSON.parse(order.notes) : {};
  } catch {
    /* plain-text notes */
  }
  const lines: Line[] = order.items?.length
    ? order.items
    : extra.items?.length
      ? extra.items
      : [{ model: order.product_name, qty: order.qty, price: order.unit_price }];
  const pickup = (order.delivery || extra.delivery) === "pickup";
  const first = order.customer_name.trim().split(/\s+/)[0];
  const paid = order.status === "paid" || !!order.paid_at || order.status === "dispatched";
  const dispatched = order.status === "dispatched" || !!order.dispatched_at;
  const b = SITE.bank;

  const waReceipt =
    `https://wa.me/${SITE.whatsapp}?text=` +
    encodeURIComponent(`Hi Voltec! Here is my bank transfer receipt for order ${order.order_ref} (${fmtRs(order.total)}).\n(Ref: web-order ${order.order_ref})`);
  const waHelp =
    `https://wa.me/${SITE.whatsapp}?text=` +
    encodeURIComponent(`Hi Voltec! I have a question about my order ${order.order_ref}.\n(Ref: web-order ${order.order_ref})`);
  const step = dispatched ? 4 : paid ? 3 : 1;

  return (
    <section className="od">
      <ShopFlow />
      <div className="od-wrap">
        <header className="co-top">
          <Link href="/" className="co-logo" aria-label="Voltec Appliances home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/logo-306.webp" alt="Voltec Appliances" width={110} height={37} />
          </Link>
          <ol className="co-steps" aria-label="Checkout steps">
            <li className="is-done">Cart</li>
            <li className="is-done">Details</li>
            <li className={paid ? "is-done" : "is-on"}>Pay &amp; WhatsApp</li>
          </ol>
        </header>

        <div className="od-hero">
          <span className={`od-check ${sp.placed ? "is-anim" : ""}`} aria-hidden="true">
            <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-16" /></svg>
          </span>
          <p className="od-eye mono">Order {order.order_ref}</p>
          <h1 className="od-h1">
            {dispatched ? "On its way" : paid ? `Payment received${first ? `, ${first}` : ""}` : `Thank you${first ? `, ${first}` : ""} — one last step`}
          </h1>
          <p className="od-lede">
            {dispatched
              ? "Your stabilizer has been dispatched. We've sent the cargo details on WhatsApp."
              : paid
                ? "Your order is confirmed. We're testing and packing it now."
                : `Transfer ${fmtRs(order.total)} to the account below, then send us the receipt on WhatsApp. We dispatch as soon as it's confirmed.`}
          </p>
          {sp.wa && !paid && (
            <p className="od-wanote">WhatsApp opened in a new tab with your order — send the receipt there after you transfer.</p>
          )}
        </div>

        <ol className="od-track" aria-label="Order progress">
          {["Order placed", "Transfer & send receipt", "Payment confirmed", "Dispatched"].map((s, i) => (
            <li key={s} className={i < step ? "is-done" : i === step ? "is-on" : ""}>
              <span>{i < step ? "✓" : i + 1}</span>
              <b>{s}</b>
            </li>
          ))}
        </ol>

        <div className="od-grid">
          <div className="od-main">
            {!paid && (
              <div className="od-card od-bank">
                <div className="od-card-h">
                  <span className="od-num">1</span>
                  <div>
                    <h2>Transfer {fmtRs(order.total)}</h2>
                    <p>From any bank or app (IBFT / Raast). Put <b>{order.order_ref}</b> in the note if you can.</p>
                  </div>
                </div>
                <dl className="od-dl">
                  <div><dt>Bank</dt><dd>{b.bankName}</dd></div>
                  <div><dt>Account title</dt><dd>{b.accountTitle}</dd><CopyBtn value={b.accountTitle} label="account title" /></div>
                  <div><dt>Account number</dt><dd className="mono">{b.accountNumber}</dd><CopyBtn value={b.accountNumber} label="account number" /></div>
                  <div><dt>IBAN</dt><dd className="mono">{b.iban}</dd><CopyBtn value={b.iban} label="IBAN" /></div>
                  <div><dt>Amount</dt><dd className="mono">{order.total}</dd><CopyBtn value={String(order.total)} label="amount" /></div>
                </dl>
              </div>
            )}

            {!paid && (
              <div className="od-card od-receipt">
                <div className="od-card-h">
                  <span className="od-num">2</span>
                  <div>
                    <h2>Send the receipt on WhatsApp</h2>
                    <p>Your order number is already in the message. Attach the transfer screenshot and send.</p>
                  </div>
                </div>
                <OrderWaButton href={waReceipt} label="Send receipt on WhatsApp" step="receipt" refId={order.order_ref} />
                <p className="od-small">{SITE.phoneDisplay} · we reply the same day, Mon–Sat 10:30am–8:30pm</p>
              </div>
            )}

            <div className="od-card od-next">
              <h2>What happens next</h2>
              <ul>
                <li><b>We check your payment</b> with the bank, usually within an hour in shop hours.</li>
                <li><b>We test your unit</b> on our bench before it is packed.</li>
                <li>
                  {pickup ? (
                    <><b>You collect it</b> from our showroom — {SITE.addressDisplay}.</>
                  ) : (
                    <><b>We dispatch to {order.city}</b> — {/^lahore/i.test(order.city) ? "our own team in Lahore." : "by cargo; you pay the cargo company when it arrives."}</>
                  )}
                </li>
              </ul>
            </div>
          </div>

          <aside className="od-card od-summary" aria-label="Order summary">
            <h2>Your order</h2>
            <ul className="co-items">
              {lines.map((l, i) => (
                <li key={i}>
                  <span className="co-thumb">
                    {l.id && IMAGES[l.id] ? <Image src={IMAGES[l.id]} alt="" width={64} height={64} sizes="64px" /> : <span className="co-thumb-ph" />}
                    <em>{l.qty}</em>
                  </span>
                  <span className="co-iname">
                    <b>{l.model}</b>
                    {l.version && <span>{l.version}{l.note ? ` · ${l.note}` : ""}</span>}
                  </span>
                  <span className="co-iprice">{fmtRs(l.price * l.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="co-total"><span>Total</span><b>{fmtRs(order.total)}</b></div>
            <dl className="od-meta">
              <div><dt>Name</dt><dd>{order.customer_name}</dd></div>
              <div><dt>{pickup ? "Pickup" : "Deliver to"}</dt><dd>{pickup ? "Abid Market showroom, Lahore" : `${order.address}, ${order.city}`}</dd></div>
              <div><dt>Payment</dt><dd>Bank transfer{paid ? " · received ✓" : ""}</dd></div>
            </dl>
            <OrderWaButton href={waHelp} label="Questions? WhatsApp us" step="help" refId={order.order_ref} className="od-wa is-ghost" />
          </aside>
        </div>
      </div>
    </section>
  );
}
