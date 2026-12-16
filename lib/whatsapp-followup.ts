import "server-only";
import { getSupabaseAdmin } from "./supabase";
import { dueFollowups, dueReasonAsks, dueVisitReminders, upcomingVisits, FOLLOWUP_DEFAULT, REASON_TEMPLATE, type DueFollowup, type FollowupRow, type FollowupSettings, type VisitBooking } from "./whatsapp-followup-core";
import { SITE } from "./site";

// Runs the follow-up for buyers who went quiet (rules in lib/whatsapp-followup-core.ts).
// Off unless the whatsapp_ai_config row "followup" says {on: true}; its text can be changed there
// without a deploy. Rides on WhatsApp webhook traffic (at most every 15 minutes per server), and
// /api/cron/whatsapp-followups runs it on demand (?dry=1 lists who is due, sends nothing).

const TOKEN = process.env.WHATSAPP_TOKEN || "";
const PHONE_ID = process.env.WHATSAPP_PHONE_ID || "1288197314369130"; // +92 321 1644447
const GRAPH = "https://graph.facebook.com/v25.0";
const HOUR = 3_600_000;
// Riaz Sb's test number and our own UAE numbers never get one.
const SKIP_NUMBER = (waId: string) => waId.endsWith("5800") || waId.startsWith("971");
// What the quiet_reason template says (kept here so the inbox and the AI see the same words).
export const REASON_BODY =
  "Salam, Raheel here from Voltec. Aap ney stabilizer kay baaray main poocha tha - kuch finalize hua? Any question, do let me know.\n[Buttons: Price zyada laga · Abhi zaroorat nahi · Kahin aur se le liya · Kuch sawal hain]";

export interface FollowupReport {
  on: boolean;
  dryRun: boolean;
  due: Array<Pick<DueFollowup, "waId" | "product" | "text">>;
  sent: number;
  failed: number;
  /** Step 2, the reason ask. */
  reasonOn: boolean;
  reasonDue: Array<{ waId: string; product: string }>;
  reasonSent: number;
  /** Showroom visit reminders (always on: the AI only books a visit when asked to). */
  visitDue: Array<{ waId: string; text: string }>;
  visitSent: number;
}

export async function loadFollowupSettings(): Promise<FollowupSettings> {
  const db = getSupabaseAdmin();
  if (!db) return FOLLOWUP_DEFAULT;
  const { data } = await db.from("whatsapp_ai_config").select("value").eq("key", "followup").maybeSingle();
  const v = (data?.value ?? {}) as Partial<FollowupSettings>;
  const hours = (x: unknown, d: number) => (Number.isFinite(Number(x)) ? Math.max(1, Math.min(23.5, Number(x))) : d);
  return {
    on: v.on === true,
    text: typeof v.text === "string" && v.text.trim() ? v.text.trim() : FOLLOWUP_DEFAULT.text,
    textPlain: typeof v.textPlain === "string" && v.textPlain.trim() ? v.textPlain.trim() : FOLLOWUP_DEFAULT.textPlain,
    textCells: typeof v.textCells === "string" && v.textCells.trim() ? v.textCells.trim() : FOLLOWUP_DEFAULT.textCells,
    minHours: hours(v.minHours, FOLLOWUP_DEFAULT.minHours),
    maxHours: hours(v.maxHours, FOLLOWUP_DEFAULT.maxHours),
    reasonOn: v.reasonOn === true,
  };
}

export async function runFollowups(opts: { dryRun?: boolean } = {}): Promise<FollowupReport> {
  const s = await loadFollowupSettings();
  const report: FollowupReport = { on: s.on, dryRun: Boolean(opts.dryRun), due: [], sent: 0, failed: 0, reasonOn: Boolean(s.reasonOn), reasonDue: [], reasonSent: 0, visitDue: [], visitSent: 0 };
  const db = getSupabaseAdmin();
  if (!db) return report;
  const now = Date.now();
  // Ten days back: enough to see each customer's last message, our answers, and any reason ask already sent.
  const since = new Date(now - 10 * 24 * HOUR).toISOString();
  const rows: FollowupRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("whatsapp_messages")
      .select("wa_id,direction,type,body,created_at,sent_at,message_id")
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as FollowupRow[]));
    if (!data || data.length < 1000) break;
  }
  const ids = [...new Set(rows.map((r) => r.wa_id))];
  const handlers: Record<string, string | null> = {};
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from("whatsapp_chats").select("wa_id,handler").in("wa_id", ids.slice(i, i + 200));
    for (const c of (data ?? []) as Array<{ wa_id: string; handler: string | null }>) handlers[c.wa_id] = c.handler;
  }
  // Visits the AI booked (decision.visit_at on its replies), for the reminder and to keep
  // the "kya socha phir?" follow-up away from someone who is coming over.
  const { data: booked } = await db
    .from("whatsapp_messages")
    .select("wa_id,created_at,visit_at:raw->decision->>visit_at")
    .eq("type", "assistant:reply")
    .gte("created_at", since)
    .not("raw->decision->>visit_at", "is", null)
    .neq("raw->decision->>visit_at", "");
  const bookings = ((booked ?? []) as VisitBooking[]).filter((b) => typeof b.visit_at === "string" && b.visit_at);
  const visiting = upcomingVisits(bookings, now);
  const visits = dueVisitReminders(bookings, rows, now, { address: SITE.addressDisplay, maps: SITE.directionsUrl }, { numbers: SKIP_NUMBER });
  report.visitDue = visits.map((v) => ({ waId: v.waId, text: v.text }));
  const recent = rows.filter((r) => Date.parse(r.created_at) >= now - (s.maxHours + 12) * HOUR);
  const due = (s.on || opts.dryRun ? dueFollowups(recent, now, s, { handlers, numbers: SKIP_NUMBER }) : []).filter((d) => !visiting.has(d.waId));
  report.due = due.map((d) => ({ waId: d.waId, product: d.product, text: d.text }));
  const asks = s.reasonOn || opts.dryRun ? dueReasonAsks(rows, now, { handlers, numbers: SKIP_NUMBER }) : [];
  report.reasonDue = asks.map((a) => ({ waId: a.waId, product: a.product }));
  if (opts.dryRun || !TOKEN) return report;

  for (const v of visits) {
    // Claim first (message_id is unique), so two servers can't both send it.
    const { error: claimErr } = await db.from("whatsapp_messages").insert({
      lead_id: null,
      wa_id: v.waId,
      message_id: v.key,
      direction: "out",
      type: "assistant:visit-reminder",
      body: v.text,
      raw: { by: "followup" },
    });
    if (claimErr) continue;
    const res = await fetch(`${GRAPH}/${PHONE_ID}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: v.waId, type: "text", text: { body: v.text } }),
    });
    const j = (await res.json().catch(() => null)) as { messages?: Array<{ id?: string }>; error?: { code?: number; message?: string } } | null;
    const wamid = res.ok ? j?.messages?.[0]?.id ?? null : null;
    await db
      .from("whatsapp_messages")
      .update(wamid ? { sent_at: new Date().toISOString(), raw: { by: "followup", wamid } } : { raw: { by: "followup", error: j?.error?.message ?? `HTTP ${res.status}` } })
      .eq("message_id", v.key);
    if (wamid) report.visitSent += 1;
    else console.error(`[whatsapp-followup] visit reminder failed ${res.status} ${j?.error?.code ?? ""}`);
  }

  for (const a of s.reasonOn ? asks : []) {
    const { error: claimErr } = await db.from("whatsapp_messages").insert({
      lead_id: null,
      wa_id: a.waId,
      message_id: `reason:${a.inboundId}`,
      direction: "out",
      type: "assistant:reason-ask",
      body: REASON_BODY,
      raw: { by: "followup", template: REASON_TEMPLATE, product: a.product || null },
    });
    if (claimErr) continue;
    const res = await fetch(`${GRAPH}/${PHONE_ID}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: a.waId, type: "template", template: { name: REASON_TEMPLATE, language: { code: "en" } } }),
    });
    const j = (await res.json().catch(() => null)) as { messages?: Array<{ id?: string }>; error?: { code?: number; message?: string } } | null;
    const wamid = res.ok ? j?.messages?.[0]?.id ?? null : null;
    await db
      .from("whatsapp_messages")
      .update(wamid ? { sent_at: new Date().toISOString(), raw: { by: "followup", template: REASON_TEMPLATE, wamid } } : { raw: { by: "followup", template: REASON_TEMPLATE, error: j?.error?.message ?? `HTTP ${res.status}` } })
      .eq("message_id", `reason:${a.inboundId}`);
    if (wamid) report.reasonSent += 1;
    else console.error(`[whatsapp-followup] reason ask failed ${res.status} ${j?.error?.code ?? ""}`);
  }

  for (const d of due) {
    // Claim it first, so two servers running at once can't both send (message_id is unique).
    const { error: claimErr } = await db.from("whatsapp_messages").insert({
      lead_id: null,
      wa_id: d.waId,
      message_id: `followup:${d.inboundId}`,
      direction: "out",
      type: "assistant:followup",
      body: d.text,
      raw: { by: "followup", product: d.product || null },
    });
    if (claimErr) continue; // already claimed or sent
    const res = await fetch(`${GRAPH}/${PHONE_ID}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: d.waId, type: "text", text: { body: d.text } }),
    });
    const j = (await res.json().catch(() => null)) as { messages?: Array<{ id?: string }>; error?: { code?: number; message?: string } } | null;
    const wamid = res.ok ? j?.messages?.[0]?.id ?? null : null;
    await db
      .from("whatsapp_messages")
      .update(wamid ? { sent_at: new Date().toISOString(), raw: { by: "followup", product: d.product || null, wamid } } : { raw: { by: "followup", error: j?.error?.message ?? `HTTP ${res.status}` } })
      .eq("message_id", `followup:${d.inboundId}`);
    if (wamid) report.sent += 1;
    else {
      report.failed += 1;
      console.error(`[whatsapp-followup] send failed ${res.status} ${j?.error?.code ?? ""}`);
    }
  }
  return report;
}

// At most every 15 minutes per server instance, from ordinary webhook traffic.
let lastRun = 0;
export function maybeRunFollowups(): Promise<void> | null {
  if (Date.now() - lastRun < 15 * 60_000) return null;
  lastRun = Date.now();
  return runFollowups()
    .then((r) => {
      if (r.sent || r.failed || r.reasonSent || r.visitSent) console.log(`[whatsapp-followup] sent ${r.sent}, failed ${r.failed}, reason asks ${r.reasonSent}, visit reminders ${r.visitSent}`);
    })
    .catch((e) => console.error(`[whatsapp-followup] ${e instanceof Error ? e.message : "error"}`));
}
