import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  orderPlacedEmail, paymentConfirmedEmail, dispatchedEmail, cartReminderEmail1, cartReminderEmail2, WA_CHAT, WA_TEMPLATES, abandonedAlertNote, SITE_URL,
} from "@/lib/shop-messages";
import { orderWhatsAppText } from "@/lib/shop";
import { priceLine } from "@/lib/shop-catalog";
import { ShopFlow } from "@/components/cart/ShopBits";
import "@/styles/shop.css";

export const metadata: Metadata = { title: "Shop messages — preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Every message the shop sends, with sample data, for review before anything goes live.
// Local dev and Vercel preview deploys only.
export default function MessagesPreview() {
  if (process.env.VERCEL_ENV === "production") notFound();

  const line = priceLine("vt-svc-10k-inv", "Above 140V", 1)!;
  const order = { ref: "VLT-7K2QMA", name: "Muhammad Ali", email: "ali@example.com", items: [line], total: line.price, city: "Multan", method: "delivery" as const };
  const cart = { name: "Muhammad Ali", items: [line], total: line.price, resumeUrl: `${SITE_URL}/cart?restore=8f1c2a7e-1111-4bbb-8ccc-123456789abc` };
  const emails = [
    { when: "Right after Place order (if they typed an email)", e: orderPlacedEmail(order) },
    { when: "Ops → Mark paid", e: paymentConfirmedEmail(order) },
    { when: "Ops → Mark dispatched", e: dispatchedEmail({ ...order, cargo: "Asia Cargo", tracking: "55120" }) },
    { when: "Abandoned checkout, ~1 hour", e: cartReminderEmail1(cart) },
    { when: "Abandoned checkout, ~24 hours (last)", e: cartReminderEmail2(cart) },
  ];
  const fill = (body: string, ex: readonly string[]) => ex.reduce((s, v, i) => s.replace(`{{${i + 1}}}`, v), body);

  return (
    <section className="mp">
      <ShopFlow />
      <h1>Shop messages</h1>
      <p>
        Every email and WhatsApp message in the website order flow, with sample data (order VLT-7K2QMA, SVC-10KVA (INV), Multan).
        Nothing on this page sends anything. WhatsApp templates need Meta&apos;s approval before they can be used.
      </p>

      <h2>WhatsApp — inside the buyer&apos;s chat</h2>
      <div className="mp-grid">
        <div className="mp-card">
          <header><b>1 · Buyer sends (pre-filled)</b><span>Opens with Place order</span></header>
          <div className="mp-wa"><div className="mp-bubble">{orderWhatsAppText({ ref: order.ref, items: order.items, total: order.total, name: order.name, city: order.city, method: "delivery" })}</div></div>
        </div>
        <div className="mp-card">
          <header><b>2 · Our reply: order received + bank details</b><span>AI sends it (or Raheel)</span></header>
          <div className="mp-wa"><div className="mp-bubble is-in">{WA_CHAT.orderReceived(order)}</div></div>
        </div>
        <div className="mp-card">
          <header><b>3 · No receipt after a day</b><span>Payment nudge</span></header>
          <div className="mp-wa"><div className="mp-bubble is-in">{WA_CHAT.paymentNudge(order)}</div></div>
        </div>
        <div className="mp-card">
          <header><b>4 · Payment confirmed</b><span>Ops → Mark paid</span></header>
          <div className="mp-wa"><div className="mp-bubble is-in">{WA_CHAT.paymentConfirmed(order)}</div></div>
        </div>
        <div className="mp-card">
          <header><b>5 · Dispatched</b><span>Ops → Mark dispatched</span></header>
          <div className="mp-wa"><div className="mp-bubble is-in">{WA_CHAT.dispatched({ ...order, cargo: "Asia Cargo", tracking: "55120" })}</div></div>
        </div>
        <div className="mp-card">
          <header><b>Alert to Raheel (+971)</b><span>Abandoned checkout with a phone, ~1 hour · approved template ai_handover_alert</span></header>
          <div className="mp-wa">
            <div className="mp-bubble is-in">
              {`Voltec AI handed a chat to you: website cart left. Customer: Muhammad, +923001234567 Note: ${abandonedAlertNote({ name: "Muhammad Ali", phone: "923001234567", items: [line], total: line.price, city: "Multan" })} Please reply to them from the business WhatsApp.`}
            </div>
            <div className="mp-btns" style={{ alignSelf: "flex-start" }}><span>Open in Ops</span></div>
          </div>
        </div>
      </div>

      <h2>WhatsApp templates — outside a chat (need Meta approval)</h2>
      <div className="mp-grid">
        {WA_TEMPLATES.map((t) => (
          <div className="mp-card" key={t.name}>
            <header><b>{t.name}</b><span>{t.category} · {t.when}</span></header>
            <div className="mp-wa">
              <div className="mp-bubble is-in">{fill(t.body, t.example)}</div>
              {t.buttons.length > 0 && <div className="mp-btns" style={{ alignSelf: "flex-start" }}>{t.buttons.map((b) => <span key={b.text}>{b.text}</span>)}</div>}
            </div>
            <div className="mp-meta">Body: <code>{t.body}</code></div>
          </div>
        ))}
      </div>

      <h2>Emails</h2>
      <div className="mp-grid">
        {emails.map(({ when, e }) => (
          <div className="mp-card" key={e.subject}>
            <header><b>{e.subject}</b><span>{when} · preview text: {e.preheader}</span></header>
            <iframe srcDoc={e.html} title={e.subject} />
          </div>
        ))}
      </div>
    </section>
  );
}
