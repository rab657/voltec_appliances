import "server-only";
import { SITE } from "./site";
import { fmtRs, type CartItem, type DeliveryMethod } from "./shop";

// Every message the website shop sends (Raheel, 2026-12-05: "prepare all the emails + abandoned
// emails + whatsapp message etc"). One place, so the wording can be reviewed together:
// preview them all at /checkout/messages (dev and preview deploys only).
//
// Channels
//  - Email: only when the buyer typed one (optional at checkout). Sent through Resend when
//    RESEND_API_KEY + SHOP_EMAIL_FROM are set; otherwise skipped silently.
//  - WhatsApp, inside the chat the buyer opens: the order message is pre-filled for them; the
//    AI answers it (bank details + "send the receipt here"). Our follow-ups inside that chat
//    are free-form text (24-hour window).
//  - WhatsApp, outside a chat (abandoned cart, payment confirmed later than 24 h, dispatched):
//    needs Meta-approved templates (WA_TEMPLATES below). Created with
//    `node scripts/shop-wa-templates.mts create` only after Raheel approves the wording.
//
// Voice: short, plain, respectful (docs/messaging.md). WhatsApp in Roman Urdu. Never "copper"
// in WhatsApp; no discount talk (discounts live only in the WhatsApp AI).

export const SITE_URL = "https://voltecappliances.com";
const WA = `https://wa.me/${SITE.whatsapp}`;
const waText = (t: string) => `${WA}?text=${encodeURIComponent(t)}`;

export type OrderMsg = {
  ref: string;
  name: string;
  email?: string;
  items: Pick<CartItem, "model" | "version" | "versionNote" | "qty" | "price" | "image">[];
  total: number;
  city: string;
  method: DeliveryMethod;
};
export type CartMsg = {
  name?: string;
  items: Pick<CartItem, "model" | "version" | "qty" | "price" | "image" | "href">[];
  total: number;
  /** Link that rebuilds the cart: /cart?restore=<cartId> */
  resumeUrl: string;
};

const first = (n?: string) => (n || "").trim().split(/\s+/)[0] || "";
const itemLine = (i: OrderMsg["items"][number]) => `${i.qty} × ${i.model}${i.version ? ` (${i.version})` : ""}`;
const whereLine = (o: Pick<OrderMsg, "method" | "city">) =>
  o.method === "pickup" ? "Showroom pickup — Abid Market, Lahore" : `Delivery to ${o.city}`;

// ============================== EMAIL ==============================

type Email = { subject: string; preheader: string; html: string; text: string };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** One layout for every email: logo, headline, body blocks, one button, footer. Table-based for mail apps. */
function layout(o: { preheader: string; heading: string; intro: string; blocks: string[]; button?: { label: string; href: string; green?: boolean }; foot?: string }): string {
  const btn = o.button
    ? `<tr><td style="padding:8px 32px 28px"><a href="${o.button.href}" style="display:inline-block;background:${o.button.green ? "#1fa855" : "#7a2e22"};color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;line-height:1;padding:16px 26px;border-radius:999px">${esc(o.button.label)}</a></td></tr>`
    : "";
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.heading)}</title></head>
<body style="margin:0;padding:0;background:#f4efec;font-family:'Helvetica Neue',Arial,sans-serif;color:#231b18">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efec;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e9e0db">
<tr><td style="padding:26px 32px 8px"><img src="${SITE_URL}/assets/logo.png" alt="Voltec Appliances" width="132" style="display:block;height:auto;border:0"></td></tr>
<tr><td style="padding:14px 32px 6px"><h1 style="margin:0;font-size:26px;line-height:1.2;font-weight:600;letter-spacing:-0.01em">${esc(o.heading)}</h1></td></tr>
<tr><td style="padding:8px 32px 18px;font-size:16px;line-height:1.55;color:#4a3d38">${o.intro}</td></tr>
${o.blocks.map((b) => `<tr><td style="padding:0 32px 18px">${b}</td></tr>`).join("\n")}
${btn}
<tr><td style="padding:20px 32px 26px;border-top:1px solid #efe7e2;font-size:13px;line-height:1.6;color:#86766f">
${o.foot ? `${o.foot}<br><br>` : ""}Voltec Appliances · Trusted since 1995 · ${esc(SITE.addressDisplay)}<br>
WhatsApp / call <a href="${WA}" style="color:#7a2e22">${esc(SITE.phoneDisplay)}</a> · <a href="${SITE_URL}" style="color:#7a2e22">voltecappliances.com</a>
</td></tr></table></td></tr></table></body></html>`;
}

function itemsTable(items: OrderMsg["items"], total: number, note?: string): string {
  const rows = items
    .map(
      (i) => `<tr>
<td width="64" style="padding:10px 12px 10px 0;vertical-align:top"><img src="${i.image.startsWith("http") ? i.image : SITE_URL + i.image}" width="56" height="56" alt="" style="display:block;border-radius:10px;background:#f6f2ef;object-fit:contain"></td>
<td style="padding:10px 0;vertical-align:top;font-size:15px;line-height:1.4"><b>${esc(i.model)}</b>${i.version ? `<br><span style="color:#86766f">${esc(i.version)}${i.versionNote ? ` · ${esc(i.versionNote)}` : ""}</span>` : ""}<br><span style="color:#86766f">Qty ${i.qty}</span></td>
<td align="right" style="padding:10px 0;vertical-align:top;font-size:15px;white-space:nowrap">${fmtRs(i.price * i.qty)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #efe7e2;border-radius:14px;padding:6px 16px">${rows}
<tr><td colspan="2" style="padding:12px 0 4px;border-top:1px solid #efe7e2;font-size:15px;color:#4a3d38">Total</td><td align="right" style="padding:12px 0 4px;border-top:1px solid #efe7e2;font-size:20px;font-weight:600">${fmtRs(total)}</td></tr>
${note ? `<tr><td colspan="3" style="padding:0 0 10px;font-size:13px;color:#86766f">${esc(note)}</td></tr>` : ""}</table>`;
}

function bankBlock(ref: string): string {
  const b = SITE.bank;
  const row = (k: string, v: string, mono = false) =>
    `<tr><td style="padding:6px 0;font-size:14px;color:#86766f">${k}</td><td align="right" style="padding:6px 0;font-size:15px;font-weight:600${mono ? ";font-family:Menlo,monospace;letter-spacing:.02em" : ""}">${esc(v)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf4f1;border:1px solid #ecd9d1;border-radius:14px;padding:12px 16px">
<tr><td colspan="2" style="padding:2px 0 8px;font-size:13px;font-weight:700;letter-spacing:.08em;color:#7a2e22">BANK TRANSFER</td></tr>
${row("Bank", b.bankName)}${row("Account title", b.accountTitle)}${row("Account number", b.accountNumber, true)}${row("IBAN", b.iban, true)}${row("Reference", ref, true)}
</table>`;
}

const steps = (n: 1 | 2 | 3) => {
  const s = ["Transfer the total", "Send the receipt on WhatsApp", "We confirm and dispatch"];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${s
    .map(
      (t, i) =>
        `<tr><td width="34" style="padding:5px 0;vertical-align:top"><span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:50%;font-size:13px;font-weight:700;${i + 1 < n ? "background:#1fa855;color:#fff" : i + 1 === n ? "background:#7a2e22;color:#fff" : "background:#efe7e2;color:#86766f"}">${i + 1 < n ? "✓" : i + 1}</span></td><td style="padding:7px 0;font-size:15px;color:${i + 1 <= n ? "#231b18" : "#86766f"}">${t}</td></tr>`,
    )
    .join("")}</table>`;
};

const receiptWa = (ref: string) => waText(`Hi Voltec! Here is my bank transfer receipt for order ${ref}.\n(Ref: web-order ${ref})`);

/** 1 · Right after "Place order". */
export function orderPlacedEmail(o: OrderMsg): Email {
  const heading = `Order ${o.ref} — almost done`;
  const preheader = `Transfer ${fmtRs(o.total)} and send the receipt on WhatsApp. We dispatch as soon as it's confirmed.`;
  const html = layout({
    preheader,
    heading,
    intro: `${first(o.name) ? `Thank you, ${esc(first(o.name))}. ` : "Thank you. "}We've saved your order. To complete it, transfer the total to our bank account and send us the receipt on WhatsApp.`,
    blocks: [
      itemsTable(o.items, o.total, `${whereLine(o)}. ${o.method === "pickup" ? "" : "Lahore: our own team (charge confirmed on WhatsApp). Other cities: cargo, paid to the cargo company on arrival."}`),
      bankBlock(o.ref),
      steps(1),
    ],
    button: { label: "Send receipt on WhatsApp", href: receiptWa(o.ref), green: true },
    foot: "No cash on delivery. Every Voltec stabilizer has a 1-year warranty.",
  });
  const text = [
    heading, "", `${o.items.map(itemLine).join("\n")}`, `Total: ${fmtRs(o.total)}`, whereLine(o), "",
    `Bank: ${SITE.bank.bankName}`, `Account title: ${SITE.bank.accountTitle}`, `Account number: ${SITE.bank.accountNumber}`, `IBAN: ${SITE.bank.iban}`, `Reference: ${o.ref}`, "",
    `Send the receipt on WhatsApp: ${receiptWa(o.ref)}`,
  ].join("\n");
  return { subject: `Your Voltec order ${o.ref} — bank details inside`, preheader, html, text };
}

/** 2 · Ops → Mark paid. */
export function paymentConfirmedEmail(o: OrderMsg): Email {
  const heading = "Payment received — thank you";
  const preheader = `Order ${o.ref} is confirmed. We're preparing it for ${o.method === "pickup" ? "pickup" : "dispatch"}.`;
  return {
    subject: `Payment received — order ${o.ref}`,
    preheader,
    html: layout({
      preheader,
      heading,
      intro: `${first(o.name) ? `${esc(first(o.name))}, we` : "We"} have received ${fmtRs(o.total)} for order <b>${o.ref}</b>. ${o.method === "pickup" ? "Your stabilizer is ready to collect from our showroom." : "We're testing and packing your stabilizer now and will send the cargo details on WhatsApp."}`,
      blocks: [itemsTable(o.items, o.total), steps(3)],
      button: o.method === "pickup" ? { label: "Directions to the showroom", href: SITE.directionsUrl } : { label: "Message us on WhatsApp", href: WA, green: true },
    }),
    text: `${heading}\nOrder ${o.ref}: ${fmtRs(o.total)} received.\n${o.items.map(itemLine).join("\n")}`,
  };
}

/** 3 · Ops → Mark dispatched. */
export function dispatchedEmail(o: OrderMsg & { cargo?: string; tracking?: string }): Email {
  const heading = "Your stabilizer is on its way";
  const preheader = `Order ${o.ref} has left Lahore${o.cargo ? ` with ${o.cargo}` : ""}.`;
  return {
    subject: `On its way — order ${o.ref}`,
    preheader,
    html: layout({
      preheader,
      heading,
      intro: `Order <b>${o.ref}</b> has been dispatched to ${esc(o.city)}${o.cargo ? ` with <b>${esc(o.cargo)}</b>` : ""}${o.tracking ? ` (bilty <b>${esc(o.tracking)}</b>)` : ""}. Pay the cargo company when it arrives. Need help installing it? Message us any time.`,
      blocks: [itemsTable(o.items, o.total)],
      button: { label: "WhatsApp us", href: WA, green: true },
      foot: "Keep this email: it is your proof of purchase for the 1-year warranty.",
    }),
    text: `${heading}\nOrder ${o.ref} → ${o.city}${o.cargo ? ` (${o.cargo})` : ""}${o.tracking ? ` bilty ${o.tracking}` : ""}.`,
  };
}

/** 4 · Abandoned checkout, ~1 hour later (only if they typed an email). */
export function cartReminderEmail1(c: CartMsg): Email {
  const heading = "Your stabilizer is still in your cart";
  const preheader = "It's saved. Finish your order in a minute, or ask us anything on WhatsApp.";
  return {
    subject: "You left something in your cart",
    preheader,
    html: layout({
      preheader,
      heading,
      intro: `${first(c.name) ? `${esc(first(c.name))}, we` : "We"} saved your cart. Finish the order in a minute and pay by bank transfer — or message us if you want to check the size first. We reply the same day.`,
      blocks: [itemsTable(c.items, c.total)],
      button: { label: "Finish my order", href: c.resumeUrl },
      foot: "Not sure which version you need? Send us your inverter size and lowest voltage on WhatsApp.",
    }),
    text: `${heading}\n${c.items.map((i) => `${i.qty} × ${i.model}`).join("\n")}\nTotal ${fmtRs(c.total)}\nFinish: ${c.resumeUrl}`,
  };
}

/** 5 · Abandoned checkout, ~24 hours later. Last one: no more after this. */
export function cartReminderEmail2(c: CartMsg): Email {
  const heading = "Still thinking it over?";
  const preheader = "See it tested live before you buy — on video or at our Lahore showroom.";
  return {
    subject: "Questions before you order?",
    preheader,
    html: layout({
      preheader,
      heading,
      intro: `Buying a stabilizer is a big decision. Ask us for a live test video on WhatsApp, or visit our showroom at Abid Market, Lahore. Every unit is tested before it leaves, and it carries a 1-year warranty.`,
      blocks: [
        itemsTable(c.items, c.total),
        `<p style="margin:0;font-size:15px;line-height:1.6;color:#4a3d38">✓ Trusted since 1995 &nbsp; ✓ Delivered across Pakistan &nbsp; ✓ 1-year warranty</p>`,
      ],
      button: { label: "Finish my order", href: c.resumeUrl },
      foot: `<a href="${waText("Hi Voltec! I have a question before I order.")}" style="color:#7a2e22">Ask a question on WhatsApp</a>`,
    }),
    text: `${heading}\nFinish: ${c.resumeUrl}`,
  };
}

// ============================== WHATSAPP ==============================

/** Free-form texts we send INSIDE the buyer's open chat (24-hour window). Roman Urdu. */
export const WA_CHAT = {
  /** First reply to the pre-filled order message. The AI sends this (with the saved Bank details). */
  orderReceived: (o: OrderMsg) =>
    [
      `Shukriya ${first(o.name) || ""}! Aap ka order ${o.ref} mil gaya hai. ✅`.replace("  ", " "),
      "",
      ...o.items.map((i) => `• ${itemLine(i)} — ${fmtRs(i.price * i.qty)}`),
      `Total: ${fmtRs(o.total)}`,
      whereLine(o),
      "",
      "Payment bank transfer se hoti hai:",
      `${SITE.bank.bankName}`,
      `Title: ${SITE.bank.accountTitle}`,
      `Account: ${SITE.bank.accountNumber}`,
      `IBAN: ${SITE.bank.iban}`,
      "",
      "Transfer kar ke receipt ka screenshot yahin bhej dein. Confirm hotay hi hum dispatch kar dete hain.",
    ].join("\n"),
  paymentConfirmed: (o: OrderMsg) =>
    o.method === "pickup"
      ? `Payment mil gayi hai, shukriya! Order ${o.ref} confirm hai. Aap jab chahein showroom se le lein: Abid Market, Temple Road, Lahore (Mon–Sat 10:30am–8:30pm).`
      : `Payment mil gayi hai, shukriya! Order ${o.ref} confirm hai. Hum unit test kar ke pack kar rahe hain — dispatch hotay hi bilty ki detail bhej dein gay.`,
  dispatched: (o: OrderMsg & { cargo?: string; tracking?: string }) =>
    `Aap ka order ${o.ref} dispatch ho gaya hai${o.cargo ? ` (${o.cargo}${o.tracking ? `, bilty ${o.tracking}` : ""})` : ""}. Cargo charges maal receive karte waqt cargo company ko dein. Installation mein koi sawal ho to yahin message kar dein.`,
  /** If the receipt doesn't come within a day. */
  paymentNudge: (o: Pick<OrderMsg, "ref">) =>
    `Assalam o Alaikum! Order ${o.ref} abhi payment ka wait kar raha hai. Transfer ho gaya ho to receipt yahin bhej dein; koi sawal ho to bata dein.`,
};

/**
 * Templates for messages OUTSIDE a chat. Meta must approve each one before it can be sent.
 * Variables: {{1}}, {{2}} … in order. Button URLs take one variable at the end.
 */
export const WA_TEMPLATES = [
  {
    name: "cart_reminder_1",
    category: "MARKETING",
    language: "en", // Roman Urdu is written in Latin script; Meta files it under English
    when: "~1 hour after a checkout with a phone number and no order",
    body: "Assalam o Alaikum {{1}}! Aap ka {{2}} cart mein save hai. Order 1 minute mein mukammal karein, ya koi sawal ho to yahin poochein — hum aaj hi jawab dein gay.",
    example: ["Ali", "SVC-10KVA (INV)"],
    buttons: [
      { type: "URL", text: "Order mukammal karein", url: `${SITE_URL}/cart?src=wa&restore={{1}}`, example: "8f1c2a7e-1111-4bbb-8ccc-123456789abc" },
      { type: "QUICK_REPLY", text: "Sawal poochna hai" },
    ],
  },
  {
    name: "cart_reminder_2",
    category: "MARKETING",
    language: "en",
    when: "~24 hours later, only if there was no reply and no order. The last reminder.",
    body: "Assalam o Alaikum {{1}}! Stabilizer lene se pehle tasalli kar lein: hum aap ko live test ki video bhej sakte hain, ya aap Abid Market, Lahore showroom par chalta hua dekh lein. 1 saal warranty. Aap ka {{2}} abhi bhi save hai.",
    example: ["Ali", "SVC-10KVA (INV)"],
    buttons: [
      { type: "QUICK_REPLY", text: "Live video bhejein" },
      { type: "URL", text: "Order karein", url: `${SITE_URL}/cart?src=wa&restore={{1}}`, example: "8f1c2a7e-1111-4bbb-8ccc-123456789abc" },
    ],
  },
  {
    name: "order_payment_confirmed",
    category: "UTILITY",
    language: "en",
    when: "Ops → Mark paid, when the chat is older than 24 hours",
    body: "Payment mil gayi hai, shukriya! Order {{1}} confirm hai. Hum unit test kar ke pack kar rahe hain aur dispatch ki detail jald bhej dein gay.",
    example: ["VLT-7K2QMA"],
    buttons: [],
  },
  {
    name: "order_dispatched",
    category: "UTILITY",
    language: "en",
    when: "Ops → Mark dispatched, when the chat is older than 24 hours",
    body: "Aap ka order {{1}} dispatch ho gaya hai: {{2}}. Cargo charges maal receive karte waqt cargo company ko dein. Koi sawal ho to yahin message karein.",
    example: ["VLT-7K2QMA", "Asia Cargo, bilty 55120"],
    buttons: [],
  },
  {
    name: "order_payment_reminder",
    category: "UTILITY",
    language: "en",
    when: "24 hours after an order with no receipt (only if the chat window has closed)",
    body: "Assalam o Alaikum! Order {{1}} ({{2}}) abhi payment ka wait kar raha hai. Transfer ho gaya ho to receipt yahin bhej dein.",
    example: ["VLT-7K2QMA", "Rs 90,000"],
    buttons: [],
  },
] as const;

/** Alert to Raheel's +971 when a checkout with a phone number goes cold (existing approved template). */
export function abandonedAlertNote(c: { name?: string; phone: string; items: { model: string; version?: string }[]; total: number; city?: string }): string {
  return `Website cart left: ${c.items.map((i) => i.model + (i.version ? ` ${i.version}` : "")).join(", ")} ${fmtRs(c.total)}${c.city ? `, ${c.city}` : ""}. Call ${c.name ? c.name + " " : ""}+${c.phone}`;
}

// ============================== SENDING ==============================

export async function sendEmail(to: string, e: Email): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.SHOP_EMAIL_FROM; // e.g. "Voltec Appliances <orders@voltecappliances.com>" (domain verified in Resend)
  if (!key || !from || !to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject: e.subject, html: e.html, text: e.text, reply_to: process.env.SHOP_EMAIL_REPLY_TO || undefined }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendOrderEmail(o: OrderMsg): Promise<boolean> {
  return o.email ? sendEmail(o.email, orderPlacedEmail(o)) : false;
}
