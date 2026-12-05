import "server-only";
import { getSupabaseAdmin } from "./supabase";
import { cartReminderEmail1, cartReminderEmail2, sendEmail, SITE_URL, abandonedAlertNote } from "./shop-messages";
import { priceLine } from "./shop-catalog";

// Abandoned checkouts (Raheel, 2026-12-05). A cart counts as abandoned when the buyer typed a
// phone number at checkout and no order followed within an hour.
//
//   ~1 h  → alert Raheel's +971 (approved template ai_handover_alert; he calls / WhatsApps them)
//           + email #1 if they typed an email
//           + WhatsApp template cart_reminder_1 to the buyer (only with CART_REMINDERS=on, after Meta approves it)
//   ~24 h → email #2 + cart_reminder_2 (same conditions). Nothing after that.
//
// Skipped: anyone who has since written to us on WhatsApp (they are in a conversation), anyone
// with an order from the same number in the last 3 days, Riaz Sb's test number.
// Mode (env CART_REMINDERS): off = report only (default) · alert = Raheel + emails · on = also the buyer's WhatsApp.

const HOUR = 3600_000;
// Raheel 2026-12-05: "go engage them instantly". First touch ~15 min after the last keystroke
// (long enough that they've really left, short enough that they still remember the cart).
const FIRST_TOUCH = 15 * 60_000;
const TEST_NUMBERS = ["923214855800"]; // Riaz Sb's own number: AI tests, never leads

type CartRow = {
  id: string; items: { id: string; version: string; qty: number }[]; total: number; name: string | null; phone: string;
  email: string | null; city: string | null; updated_at: string; created_at: string; reminders: { at: string; channel: string; template?: string; stage: number }[];
};

export type ReminderReport = { mode: string; checked: number; due: { id: string; phone: string; stage: number; actions: string[] }[] };

async function graphTemplate(to: string, name: string, components: unknown[]): Promise<boolean> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_ID;
  if (!token || !phoneId) return false;
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to, type: "template", template: { name, language: { code: "en" }, components } }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function runCartReminders(opts: { dryRun?: boolean } = {}): Promise<ReminderReport> {
  const mode = opts.dryRun ? "off" : (process.env.CART_REMINDERS || "off").toLowerCase();
  const db = getSupabaseAdmin();
  const report: ReminderReport = { mode, checked: 0, due: [] };
  if (!db) return report;
  const now = Date.now();
  const { data, error } = await db
    .from("carts")
    .select("id, items, total, name, phone, email, city, updated_at, created_at, reminders")
    .is("order_ref", null)
    .not("phone", "is", null)
    .gte("updated_at", new Date(now - 3 * 24 * HOUR).toISOString())
    .lte("updated_at", new Date(now - FIRST_TOUCH).toISOString())
    .limit(100);
  if (error || !data) return report;
  report.checked = data.length;

  const { data: alertRow } = await db.from("whatsapp_ai_config").select("value").eq("key", "alerts").maybeSingle();
  const alertTo: string | undefined = (alertRow?.value as { to?: string } | null)?.to;

  for (const c of data as CartRow[]) {
    if (TEST_NUMBERS.includes(c.phone)) continue;
    const sent = Array.isArray(c.reminders) ? c.reminders : [];
    const stage = sent.some((r) => r.stage === 2) ? 3 : sent.some((r) => r.stage === 1) ? 2 : 1;
    if (stage === 3) continue;
    if (stage === 2) {
      const firstAt = Date.parse(sent.find((r) => r.stage === 1)!.at);
      if (now - firstAt < 23 * HOUR) continue;
    }
    // In a conversation already, or bought? Then leave them alone.
    const { count: wrote } = await db.from("whatsapp_messages").select("id", { count: "exact", head: true })
      .eq("wa_id", c.phone).eq("direction", "in").gte("created_at", c.created_at);
    if (wrote) continue;
    const { count: ordered } = await db.from("orders").select("id", { count: "exact", head: true })
      .eq("phone", c.phone).gte("created_at", new Date(now - 3 * 24 * HOUR).toISOString());
    if (ordered) continue;

    const lines = c.items.map((i) => priceLine(i.id, i.version, i.qty)).filter((x): x is NonNullable<typeof x> => !!x);
    if (!lines.length) continue;
    const total = lines.reduce((s, i) => s + i.price * i.qty, 0);
    const resumeUrl = `${SITE_URL}/cart?restore=${c.id}`;
    const first = (c.name || "").trim().split(/\s+/)[0] || "";
    const model = lines.map((l) => l.model).join(", ");
    const actions: string[] = [];

    if (mode !== "off") {
      if (stage === 1 && alertTo) {
        const ok = await graphTemplate(alertTo, "ai_handover_alert", [
          { type: "body", parameters: [
            { type: "text", text: "website cart left" },
            { type: "text", text: `${first ? first + ", " : ""}+${c.phone}` },
            { type: "text", text: abandonedAlertNote({ name: c.name || undefined, phone: c.phone, items: lines, total, city: c.city || undefined }).slice(0, 600) },
          ] },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: c.phone }] },
        ]);
        if (ok) actions.push("alert_raheel");
      }
      if (c.email) {
        const e = (stage === 1 ? cartReminderEmail1 : cartReminderEmail2)({ name: c.name || undefined, items: lines, total, resumeUrl: `${resumeUrl}&src=email${stage}` });
        if (await sendEmail(c.email, e)) actions.push(`email_${stage}`);
      }
      if (mode === "on") {
        const tpl = stage === 1 ? "cart_reminder_1" : "cart_reminder_2";
        const ok = await graphTemplate(c.phone, tpl, [
          { type: "body", parameters: [{ type: "text", text: first || "Sir" }, { type: "text", text: model }] },
          { type: "button", sub_type: "url", index: stage === 1 ? "0" : "1", parameters: [{ type: "text", text: c.id }] },
        ]);
        if (ok) {
          actions.push(`wa_${tpl}`);
          // Log it in the chat so the Ops inbox shows it and the AI has the context when they reply.
          const text = stage === 1
            ? `Assalam o Alaikum ${first || "Sir"}! Aap ka ${model} cart mein save hai. Order 1 minute mein mukammal karein, ya koi sawal ho to yahin poochein — hum aaj hi jawab dein gay.\n[Buttons: Order mukammal karein · Sawal poochna hai]`
            : `Assalam o Alaikum ${first || "Sir"}! Stabilizer lene se pehle tasalli kar lein: hum aap ko live test ki video bhej sakte hain, ya aap Abid Market, Lahore showroom par chalta hua dekh lein. 1 saal warranty. Aap ka ${model} abhi bhi save hai.\n[Buttons: Live video bhejein · Order karein]`;
          await db.from("whatsapp_messages").insert({
            wa_id: c.phone, direction: "out", type: "human:text", body: text, sent_at: new Date().toISOString(),
            raw: { by: "cart-reminder", source: "cart-reminder", template: tpl, cart_id: c.id },
          }).then(() => undefined, () => undefined);
        }
      }
      // Mark the stage done even if nothing could be sent, so a missing key never spams later.
      await db.from("carts").update({ reminders: [...sent, { at: new Date().toISOString(), channel: actions.join(",") || "none", stage }] }).eq("id", c.id);
    }
    report.due.push({ id: c.id, phone: c.phone, stage, actions });
  }
  return report;
}

// Run at most every 10 minutes per server instance, from ordinary site traffic (see /api/track),
// so it works without a scheduler. /api/cron/cart-reminders runs it on demand.
let lastRun = 0;
export function maybeRunCartReminders(): Promise<void> | null {
  if ((process.env.CART_REMINDERS || "off") === "off") return null;
  if (Date.now() - lastRun < 10 * 60_000) return null;
  lastRun = Date.now();
  return runCartReminders().then(() => undefined).catch(() => undefined);
}
