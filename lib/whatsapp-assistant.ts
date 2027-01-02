import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getSupabaseAdmin } from "./supabase";
import { sendTeamPush } from "./team-push";
import { SITE } from "./site";
import { CATALOG, MEDIA } from "./whatsapp-catalog";
import type { WaWebhookBody } from "./whatsapp-leads";
import { awsClients, describePhoto, DEFAULT_VISION_MODEL, makeBedrockDecider, transcribeVoiceNote, toUrduScript, type AwsClients, type PhotoFormat } from "./whatsapp-assistant-aws";
import {
  handleMessage,
  makeClaudeDecider,
  normaliseWaId,
  readConfig,
  type AssistantRepo,
  type AssistantConfig,
  type AiSettings,
  type CatalogItem,
  type ChatRow,
  type Decision,
  type Decider,
  type InboundMessage,
  type OwnerAlert,
  type Recent,
  DEFAULT_MODEL,
  EMPTY_SETTINGS,
  NO_LEAD,
  applyReferral,
  BANK_TITLE,
  fillBank,
  formatPriceList,
  outgoingReply,
  quickReply,
  sendableFor,
  splitReply,
  systemPrompt,
} from "./whatsapp-assistant-core";
import { judgeChat, nextCustomerMessage, type SimTurn } from "./whatsapp-assistant-sim";

// Server wiring for the WhatsApp reply assistant: Supabase reads/writes, the
// Graph API sends (text and product photos), voice-note transcription, and env.
// The decision logic is in whatsapp-assistant-core.ts.
//
// Env (Vercel):
//   WHATSAPP_ASSISTANT            off (default) | shadow | test | on
//   WHATSAPP_ASSISTANT_TEST_NUMBERS  comma-separated numbers that get real replies in "test"
//   WHATSAPP_ASSISTANT_SKIP       comma-separated numbers the assistant never touches
//   WHATSAPP_ASSISTANT_PRICES     the private price list (plain text, one model per line)
//   WHATSAPP_ASSISTANT_PROVIDER   bedrock (default: Amazon Ergo) | anthropic (Claude)
//   WHATSAPP_ASSISTANT_MODEL      optional; default us.amazon.ergo-1.0 / claude-sonnet-5-5
//   VOLTEC_AWS_ACCESS_KEY_ID, VOLTEC_AWS_SECRET_ACCESS_KEY, VOLTEC_AWS_REGION
//                                 Bedrock + Transcribe (voice notes). Not AWS_*: Vercel reserves those.
//   WHATSAPP_TRANSCRIBE_LANGUAGE  optional; default hi-IN (Transcribe has no Urdu code)
//   ANTHROPIC_API_KEY             only for provider=anthropic
//   WHATSAPP_TOKEN                Cloud API token (already set for auto-replies)
//
// Everything the assistant decides is logged to whatsapp_messages as an outbound
// row with message_id "assistant:<inbound id>" and lead_id null (so leads'
// message_count stays inbound-only). Shadow drafts have sent_at null.

const TOKEN = process.env.WHATSAPP_TOKEN || "";
const PHONE_ID = process.env.WHATSAPP_PHONE_ID || "1288197314369130"; // +92 321 1644447
const GRAPH = "https://graph.facebook.com/v25.0";
const DAY = 24 * 3_600_000;

const FACTS = {
  address: SITE.addressDisplay,
  hours: "Mon–Sat 10:30am–8:30pm, Sunday band",
  landline: SITE.phoneStoreDisplay,
  website: "voltecappliances.com",
  mapsUrl: SITE.directionsUrl,
};

// ── WhatsApp sends ──────────────────────────────────────────────────────────

async function graphSend(payload: Record<string, unknown>): Promise<string | null> {
  const res = await fetch(`${GRAPH}/${PHONE_ID}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
  });
  const j = (await res.json().catch(() => null)) as
    | { messages?: Array<{ id?: string }>; error?: { code?: number; message?: string } }
    | null;
  if (!res.ok) {
    // Error code + message only — never the recipient or body (PII in logs).
    console.error(`[whatsapp-assistant] send failed ${res.status} ${j?.error?.code ?? ""} ${j?.error?.message ?? ""}`);
    return null;
  }
  return j?.messages?.[0]?.id ?? null;
}

const sendText = (to: string, body: string) => graphSend({ to, type: "text", text: { body } });
const sendImage = (to: string, link: string, caption: string) =>
  graphSend({ to, type: "image", image: caption ? { link, caption: caption.slice(0, 1024) } : { link } });
// WhatsApp takes MP4 with H.264 video and AAC audio, up to 16 MB.
// A PDF from private storage (bucket whatsapp-media): a link that works for an hour is enough,
// WhatsApp fetches the file as soon as the message is accepted. Kept out of public/ and of this
// public repo because the installer price list is not public.
async function sendDocument(to: string, file: string, filename: string): Promise<string | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const { data, error } = await admin.storage.from("whatsapp-media").createSignedUrl(file, 3600);
  if (error || !data?.signedUrl) {
    console.error(`[whatsapp-assistant] document link failed: ${error?.message ?? "no url"}`);
    return null;
  }
  return graphSend({ to, type: "document", document: { link: data.signedUrl, filename } });
}
const sendVideo = (to: string, link: string, caption: string) =>
  graphSend({ to, type: "video", video: caption ? { link, caption: caption.slice(0, 1024) } : { link } });

// ── Alerts to Raheel's own WhatsApp when the AI hands a chat over ─────────
// Settings row whatsapp_ai_config key "alerts" (set in the database, not in this
// public repo): { "to": "<his number, digits only>", "reasons": ["bargaining"] }.
// An alert is business-initiated, so it goes as the approved template
// "ai_handover_alert" (en): {{1}} what it is, {{2}} the customer, {{3}} the AI's
// note; its URL button opens the chat in the Ops inbox.

interface AlertSettings {
  to: string;
  reasons: string[];
}
let alertSettings: AlertSettings | null = null;

const ALERT_LABEL: Record<string, string> = {
  bargaining: "discount request",
  ready_to_buy: "ready to buy",
  dealer_or_quote: "dealer or big order",
  price_missing: "price not in the list",
  sizing: "needs sizing",
  refer_riaz: "size we don't list",
  refer_shop: "sent to the shop",
  service: "service or repair",
  media: "sent a photo or file",
  unclear: "message unclear",
  cells: "cells order",
  other: "needs a person",
  visit: "showroom visit booked",
};

// Template parameters can't hold line breaks, tabs or long runs of spaces.
const oneLine = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max) || "-";

// Push to the Ops app (lib/team-push.ts). Same reasons-in-words as the +971
// alert; every live hand-over goes, not only the ones in alerts.reasons.
async function notifyTeam(a: OwnerAlert & { receipt: boolean }): Promise<void> {
  const name = a.customerName ? oneLine(a.customerName, 40) : `+${a.waId}`;
  const why = a.receipt ? "payment receipt" : ALERT_LABEL[a.reason] ?? a.reason.replace(/_/g, " ");
  await sendTeamPush(a.receipt ? "receipt" : "handoff", {
    title: a.receipt ? `Payment receipt · ${name}` : `${name}: ${why}`,
    body: oneLine(a.summary, 180),
    url: `/inbox/${a.waId}`,
    tag: `chat-${a.waId}`,
  });
}

async function alertOwner(a: OwnerAlert): Promise<string | null> {
  const s = alertSettings;
  // A booked visit always goes (Raheel, 2026-12-16: "just inform me").
  if (!s?.to || (a.reason !== "visit" && !s.reasons.includes(a.reason))) return null;
  const who = `${a.customerName ? `${oneLine(a.customerName, 60)}, ` : ""}+${a.waId}`;
  const id = await graphSend({
    to: s.to,
    type: "template",
    template: {
      name: "ai_handover_alert",
      language: { code: "en" },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: ALERT_LABEL[a.reason] ?? a.reason.replace(/_/g, " ") },
            { type: "text", text: who },
            { type: "text", text: oneLine(a.summary, 600) },
          ],
        },
        { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: a.waId }] },
      ],
    },
  });
  console.log(`[whatsapp-assistant] alert ${a.reason} sent=${Boolean(id)}`);
  return id;
}

// ── Voice notes → text (Amazon Transcribe; see whatsapp-assistant-aws.ts) ──

const STT_LANGUAGE = process.env.WHATSAPP_TRANSCRIBE_LANGUAGE || "hi-IN";
// Streaming transcription runs at about real time: the first installer-ad lead's
// 52s voice note (125 KB, ~2.4 KB a second) took 48s on 2026-12-04, and the old
// 90 KB cap + 60s route sent it to Raheel unanswered. The webhook now has 300s,
// so ~2 minutes of voice (~110s to transcribe, the burst wait overlapping it, then
// ~20s to decide) fits with room. Longer notes go to Raheel with no message.
const MAX_VOICE_BYTES = 300_000;

async function transcribeWithAws(aws: AwsClients, m: InboundMessage): Promise<string | null> {
  const mediaId = m.audio?.id;
  if (!TOKEN || !mediaId) return null;
  // WhatsApp gives a short-lived download URL for the media id.
  const metaRes = await fetch(`${GRAPH}/${mediaId}`, { headers: { authorization: `Bearer ${TOKEN}` } });
  const meta = (await metaRes.json().catch(() => null)) as { url?: string; mime_type?: string; file_size?: number } | null;
  if (!metaRes.ok || !meta?.url || (meta.file_size ?? 0) > MAX_VOICE_BYTES) return null;
  const audioRes = await fetch(meta.url, { headers: { authorization: `Bearer ${TOKEN}` } });
  if (!audioRes.ok) return null;
  const audio = new Uint8Array(await audioRes.arrayBuffer());
  if (audio.length > MAX_VOICE_BYTES) return null;
  // ElevenLabs Scribe first (Urdu model), Amazon Transcribe as the fallback.
  let said = await transcribeWithScribe(audio, meta.mime_type ?? m.audio?.mime_type);
  if (!said) {
    try {
      said = await transcribeVoiceNote(aws.transcribe, audio, { languageCode: STT_LANGUAGE });
    } catch (e) {
      console.error(`[whatsapp-assistant] transcription failed: ${e instanceof Error ? e.name : "error"}`);
      return null;
    }
  }
  // Both write much Urdu speech in Hindi script; store it in Urdu script. Claude Haiku
  // keeps the words as spoken (English stays English); Nova Lite, the old default,
  // rewrote them ("concern" → "مسئلہ", "pakdata" → "کھینچاتا"), so it is only the fallback.
  if (!said) return null;
  const urdu = await toUrduScript(aws.bedrock, said, SCRIPT_MODEL);
  return /[ऀ-ॿ]/.test(urdu) ? await toUrduScript(aws.bedrock, said, VISION_MODEL) : urdu;
}

const SCRIPT_MODEL = process.env.WHATSAPP_SCRIPT_MODEL?.trim() || "us.anthropic.claude-haiku-4-5-20251001-v1:0";

// ElevenLabs Scribe, language Urdu (Raheel, 2027-01-02: "all we care about is transcription
// (urdu voice notes) = that needs to be accurate"). On 10 real notes it kept the numbers and
// details Amazon Transcribe lost ("10 kVA… 85 rate… 75–80" vs "10 KB… ₹50… 70"). Batch, not
// streaming, so it is also faster than real time. Off without ELEVENLABS_API_KEY.
async function transcribeWithScribe(audio: Uint8Array, mime: string | undefined): Promise<string | null> {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) return null;
  try {
    const form = new FormData();
    form.append("model_id", process.env.WHATSAPP_SCRIBE_MODEL?.trim() || "scribe_v1");
    form.append("language_code", "urd");
    form.append("tag_audio_events", "false");
    form.append("file", new Blob([new Uint8Array(audio)], { type: (mime || "audio/ogg").split(";")[0] }), "voice.ogg");
    const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: { "xi-api-key": key },
      body: form,
      signal: AbortSignal.timeout(90_000),
    });
    const j = (await res.json().catch(() => null)) as { text?: string } | null;
    const text = j?.text?.replace(/\s+/g, " ").trim();
    if (!res.ok || !text) {
      console.error(`[whatsapp-assistant] scribe failed: ${res.status}`);
      return null;
    }
    return text;
  } catch (e) {
    console.error(`[whatsapp-assistant] scribe failed: ${e instanceof Error ? e.name : "error"}`);
    return null;
  }
}

// A photo is read by a small vision model (Ergo takes no images). WhatsApp
// photos arrive compressed, ~50–400 KB; Bedrock takes up to 3.75 MB a photo.
const VISION_MODEL = process.env.WHATSAPP_VISION_MODEL?.trim() || DEFAULT_VISION_MODEL;
const MAX_PHOTO_BYTES = 3_500_000;
const PHOTO_FORMAT: Record<string, PhotoFormat> = { "image/jpeg": "jpeg", "image/jpg": "jpeg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

async function describeWithAws(aws: AwsClients, m: InboundMessage): Promise<string | null> {
  const mediaId = m.image?.id;
  if (!TOKEN || !mediaId) return null;
  const metaRes = await fetch(`${GRAPH}/${mediaId}`, { headers: { authorization: `Bearer ${TOKEN}` } });
  const meta = (await metaRes.json().catch(() => null)) as { url?: string; mime_type?: string; file_size?: number } | null;
  const format = PHOTO_FORMAT[(meta?.mime_type ?? m.image?.mime_type ?? "").split(";")[0].trim().toLowerCase()];
  if (!metaRes.ok || !meta?.url || !format || (meta.file_size ?? 0) > MAX_PHOTO_BYTES) return null;
  const res = await fetch(meta.url, { headers: { authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_PHOTO_BYTES) return null;
  try {
    return await describePhoto(aws.bedrock, bytes, format, VISION_MODEL);
  } catch (e) {
    console.error(`[whatsapp-assistant] photo description failed: ${e instanceof Error ? e.name : "error"}`);
    return null;
  }
}

// ── Database ────────────────────────────────────────────────────────────────

function supabaseRepo(): AssistantRepo | null {
  const db = getSupabaseAdmin();
  if (!db) return null;
  return {
    async recent(waId, inboundId): Promise<Recent> {
      const since = new Date(Date.now() - 2 * DAY).toISOString();
      const [latest, outs, chat] = await Promise.all([
        db
          .from("whatsapp_messages")
          .select("message_id")
          .eq("wa_id", waId)
          .eq("direction", "in")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        db
          .from("whatsapp_messages")
          .select("message_id,type,created_at")
          .eq("wa_id", waId)
          .eq("direction", "out")
          .gte("created_at", since),
        // Hand-over and instructions set in the Ops inbox. A missing table or row = "auto".
        db.from("whatsapp_chats").select("handler,ai_instructions").eq("wa_id", waId).maybeSingle(),
      ]);
      if (latest.error || outs.error) throw new Error(latest.error?.message || outs.error?.message);
      const handler = chat.data?.handler === "ai" || chat.data?.handler === "human" ? chat.data.handler : "auto";
      const rows = (outs.data ?? []) as Array<{ message_id: string; type: string | null; created_at: string }>;
      const t = (r: { created_at: string }) => Date.parse(r.created_at);
      const newest = (pred: (type: string) => boolean) =>
        rows.filter((r) => pred(r.type || "")).reduce<number | null>((m, r) => Math.max(m ?? 0, t(r)), null);
      return {
        latestInboundId: (latest.data?.message_id as string | undefined) ?? null,
        lastHandoffAt: newest((x) => x === "assistant:handoff" || x === "assistant:shadow-handoff"),
        lastHumanAt: newest((x) => x.startsWith("human:")),
        botMessages24h: rows.filter(
          (r) => /^assistant:(shadow-)?(reply|handoff)$/.test(r.type || "") && Date.now() - t(r) < DAY,
        ).length,
        alreadyHandled: rows.some((r) => r.message_id === `auto:${inboundId}` || r.message_id === `assistant:${inboundId}`),
        handler,
        instructions: (chat.data?.ai_instructions as string | null | undefined) ?? null,
      };
    },

    async history(waId): Promise<ChatRow[]> {
      const since = new Date(Date.now() - 14 * DAY).toISOString();
      const { data, error } = await db
        .from("whatsapp_messages")
        .select("direction,type,body,created_at,sent_at,photo:raw->>photo,video:raw->>video,docs:raw->>docs,img:raw->decision->>image")
        .eq("wa_id", waId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) throw new Error(error.message);
      type Row = { direction: string; type: string | null; body: string | null; created_at: string; sent_at: string | null; photo: string | null; video: string | null; docs: string | null; img: string | null };
      return ((data ?? []) as unknown as Row[])
        .reverse()
        .map((r) => ({
          direction: r.direction === "in" ? "in" : "out",
          type: r.type,
          body: r.body,
          at: r.sent_at || r.created_at,
          sent: r.direction === "in" || Boolean(r.sent_at),
          // Which product or picture went out with it, so the AI doesn't send it twice.
          media: r.direction === "out" && (r.photo || r.video || r.docs) ? r.img : null,
        }));
    },

    async claim(waId, inboundId) {
      const { error } = await db.from("whatsapp_messages").insert({
        lead_id: null,
        wa_id: waId,
        message_id: `assistant:${inboundId}`,
        direction: "out",
        type: "assistant:pending",
        body: null,
        sent_at: null,
      });
      return !error;
    },

    async finish(inboundId, row) {
      const { error } = await db
        .from("whatsapp_messages")
        .update({ type: row.type, body: row.body, raw: row.raw, sent_at: row.sentAt })
        .eq("message_id", `assistant:${inboundId}`);
      if (error) console.error(`[whatsapp-assistant] log write failed: ${error.message}`);
    },

    async handOver(waId, reason, summary) {
      const { data } = await db.from("whatsapp_chats").select("handler").eq("wa_id", waId).maybeSingle();
      const from = (data?.handler as string | undefined) ?? "auto";
      if (from === "human") return;
      await db.from("whatsapp_chats").upsert({ wa_id: waId, handler: "human", updated_by: "assistant", updated_at: new Date().toISOString() }, { onConflict: "wa_id" });
      await db.from("whatsapp_chat_events").insert({ wa_id: waId, kind: "handler", detail: { from, to: "human", reason, summary }, by: "assistant" });
    },

    async addLabel(waId, label) {
      const { data } = await db.from("whatsapp_chats").select("labels").eq("wa_id", waId).maybeSingle();
      const from = ((data?.labels as string[] | null) ?? []) as string[];
      if (from.includes(label)) return;
      const to = [...from, label];
      await db.from("whatsapp_chats").upsert({ wa_id: waId, labels: to, updated_by: "assistant", updated_at: new Date().toISOString() }, { onConflict: "wa_id" });
      await db.from("whatsapp_chat_events").insert({ wa_id: waId, kind: "labels", detail: { from, to }, by: "assistant" });
      // The Ops Installers & dealers page shows when the price list went.
      if (label === "Price list sent") {
        const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
        await db.from("whatsapp_chat_events").insert({ wa_id: waId, kind: "partner", detail: { field: "priceListAt", from: "", to: today }, by: "assistant" });
      }
    },

    async saveTranscript(inboundId, text, label = "voice note") {
      const { error } = await db
        .from("whatsapp_messages")
        .update({ body: `[${label}] ${text}` })
        .eq("message_id", inboundId)
        .eq("direction", "in");
      if (error) console.error(`[whatsapp-assistant] transcript write failed: ${error.message}`);
    },
  };
}

// ── Settings from the Ops "WhatsApp AI" page (table whatsapp_ai_config) ────

let settingsCache: { value: AiSettings; at: number } | null = null;

/** Prices, standing instructions, knowledge and reply wording, cached for a
 *  minute so a save in Ops reaches the assistant within 60 seconds. */
export async function loadAiSettings(): Promise<AiSettings> {
  if (settingsCache && Date.now() - settingsCache.at < 60_000) return settingsCache.value;
  const db = getSupabaseAdmin();
  const value: AiSettings = { ...EMPTY_SETTINGS, prices: [], knowledge: [], replies: {}, quickReplies: [] };
  if (db) {
    const { data, error } = await db.from("whatsapp_ai_config").select("key,value");
    if (!error) {
      alertSettings = null; // no "alerts" row = no alerts
      for (const row of (data ?? []) as Array<{ key: string; value: unknown }>) {
        const v = row.value as Record<string, unknown> | null;
        if (!v) continue;
        if (row.key === "prices") {
          value.prices = Array.isArray(v.rows) ? (v.rows as AiSettings["prices"]) : [];
          value.dealerQuotes = Boolean(v.dealerQuotes);
          value.bargain = Number.isFinite(Number(v.bargain)) ? Math.max(0, Math.min(50_000, Math.round(Number(v.bargain)))) : 0;
        } else if (row.key === "instructions" && typeof v.text === "string") value.instructions = v.text;
        else if (row.key === "knowledge" && Array.isArray(v.items)) value.knowledge = v.items as AiSettings["knowledge"];
        else if (row.key === "replies" && v.texts && typeof v.texts === "object") value.replies = v.texts as AiSettings["replies"];
        else if (row.key === "quick_replies" && Array.isArray(v.items)) {
          const items = (v.items as Array<{ title?: unknown; text?: unknown; ai?: unknown }>).filter(
            (q) => typeof q.title === "string" && typeof q.text === "string",
          );
          // The "Bank details" saved reply: sent as written, never shown to the model.
          const bank = items.find((q) => BANK_TITLE.test(String(q.title)) && String(q.text).trim());
          value.bankDetails = bank ? String(bank.text).trim() : "";
          value.quickReplies = items
            .filter((q) => q !== bank && q.ai !== false)
            .map((q) => ({ title: String(q.title), text: String(q.text) }));
        }
        else if (row.key === "alerts")
          alertSettings = {
            to: String(v.to ?? "").replace(/\D/g, ""),
            reasons: Array.isArray(v.reasons) ? v.reasons.map(String) : [],
          };
        else if (row.key === "style") {
          value.style = typeof v.text === "string" ? v.text : "";
          value.split = Boolean(v.split);
        }
      }
    }
  }
  settingsCache = { value, at: Date.now() };
  return value;
}

/** Ops prices win; the Vercel WHATSAPP_ASSISTANT_PRICES text is the fallback. */
function withSettings(cfg: AssistantConfig, ai: AiSettings): AssistantConfig {
  const fromOps = formatPriceList(ai);
  return fromOps ? { ...cfg, priceList: fromOps } : cfg;
}

function makeDecider(cfg: AssistantConfig, ai: AiSettings, aws: AwsClients | null): Decider | string {
  const extras = { instructions: ai.instructions, knowledge: ai.knowledge, style: ai.style, split: ai.split, quickReplies: ai.quickReplies, media: MEDIA, bank: Boolean(ai.bankDetails?.trim()) };
  if (cfg.provider === "bedrock") {
    if (!aws) return "VOLTEC_AWS_* keys missing";
    return makeBedrockDecider(aws.bedrock, cfg, FACTS, CATALOG, extras);
  }
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return "ANTHROPIC_API_KEY missing";
  return makeClaudeDecider(new Anthropic(), cfg, FACTS, CATALOG, extras);
}

/** Run after the webhook has stored the inbound messages. Never throws. */
/** Everything handleMessage needs, or why the assistant can't run. */
async function assistantDeps(): Promise<Parameters<typeof handleMessage>[0] | string> {
  const base = readConfig(process.env);
  if (base.mode === "off") return "off";
  const repo = supabaseRepo();
  if (!repo) return "no database";
  if (base.mode !== "shadow" && !TOKEN) return "WHATSAPP_TOKEN missing; nothing can be sent";
  const ai = await loadAiSettings();
  const cfg = withSettings(base, ai);
  const aws = awsClients(process.env);
  const decide = makeDecider(cfg, ai, aws);
  if (typeof decide === "string") return decide;
  return {
    cfg,
    repo,
    decide,
    facts: FACTS,
    catalog: CATALOG,
    media: MEDIA,
    replies: ai.replies,
    split: ai.split,
    bankDetails: ai.bankDetails ?? "",
    send: sendText,
    sendImage,
    sendVideo,
    sendDocument,
    alertOwner,
    notifyTeam,
    transcribe: aws ? (m: InboundMessage) => transcribeWithAws(aws, m) : null,
    describe: aws ? (m: InboundMessage) => describeWithAws(aws, m) : null,
    sleep: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
    now: () => Date.now(),
  };
}

export async function runAssistant(body: WaWebhookBody): Promise<void> {
  const deps = await assistantDeps();
  if (typeof deps === "string") {
    if (deps !== "off" && deps !== "no database") console.error(`[whatsapp-assistant] ${deps}; assistant idle`);
    return;
  }

  const jobs: Promise<void>[] = [];
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const v = change.value;
      const names = new Map<string, string>();
      for (const c of v?.contacts ?? []) if (c.wa_id && c.profile?.name) names.set(c.wa_id, c.profile.name);
      for (const raw of v?.messages ?? []) {
        const m = raw as InboundMessage;
        if (!m.id || !m.from) continue;
        jobs.push(
          handleMessage(deps, m, names.get(m.from) ?? null)
            .then((o) => {
              // Outcome only — never the number or the text (PII in logs).
              if (o.status === "done") {
                console.log(`[whatsapp-assistant] ${o.source}:${o.action}${o.reason ? `/${o.reason}` : ""} sent=${o.sent} shadow=${o.shadow}`);
              } else if (o.why !== "newer-message") {
                console.log(`[whatsapp-assistant] skipped: ${o.why}`);
              }
            })
            .catch((e) => console.error(`[whatsapp-assistant] ${e instanceof Error ? e.message : "threw"}`)),
        );
      }
    }
  }
  await Promise.all(jobs);
}

// ── Raheel hands a chat to the AI in Ops: answer the customer if they're waiting ──

export type WaitingOutcome = { status: "answered" | "skipped"; why?: string; action?: string };

/** The customer's latest message, if nobody has answered it yet, goes through
 *  the normal flow now (no burst wait). The AI may still decide no reply is
 *  needed ("ok", "thanks"); the usual 24-hour window and caps apply. */
export async function answerWaiting(waIdRaw: string): Promise<WaitingOutcome> {
  const waId = normaliseWaId(waIdRaw);
  const db = getSupabaseAdmin();
  if (!waId || !db) return { status: "skipped", why: "no-chat" };
  const { data, error } = await db
    .from("whatsapp_messages")
    .select("direction,type,raw,created_at")
    .eq("wa_id", waId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Array<{ direction: string; type: string | null; raw: Record<string, unknown> | null; created_at: string }>;
  const lastIn = rows.find((r) => r.direction === "in");
  if (!lastIn?.raw) return { status: "skipped", why: "no-customer-message" };
  // Raheel already answered it himself (Ops or the phone): nobody is waiting.
  if (rows.some((r) => r.direction === "out" && (r.type ?? "").startsWith("human:") && r.created_at > lastIn.created_at))
    return { status: "skipped", why: "you-replied" };
  const deps = await assistantDeps();
  if (typeof deps === "string") return { status: "skipped", why: deps };
  const o = await handleMessage({ ...deps, sleep: async () => {} }, lastIn.raw as unknown as InboundMessage);
  return o.status === "done" ? { status: "answered", action: o.action } : { status: "skipped", why: o.why };
}

// ── "Try it" on the Ops page: what would the assistant say? Sends nothing ──

export interface Preview {
  source: "template" | "ai";
  template?: string;
  model?: string;
  decision: Decision;
  photo: string | null;
  /** Further pages after the photo (the brochure's back page). */
  moreImages: string[];
  /** A video after the photo, or on its own. */
  video: string | null;
  /** Further videos after the first (the cells answer). */
  moreVideos?: string[];
  /** The WhatsApp messages it would send: one, or up to three with "separate messages" on. */
  parts: string[];
}

/**
 * Run a made-up customer message through exactly what a real one goes
 * through (fixed replies, then the AI, with the current Ops settings), and
 * return the decision. No database writes, nothing sent. Settings are read
 * fresh, so a save shows up here at once.
 */
export async function previewReply(input: {
  message: string;
  history?: Array<{ from: "customer" | "voltec"; text: string }>;
  adHeadline?: string | null;
  instructions?: string | null;
  /** Unsaved settings from the Ops page; the saved ones when absent. */
  settings?: AiSettings | null;
}): Promise<Preview> {
  settingsCache = null;
  const ai = input.settings ?? (await loadAiSettings());
  const cfg = withSettings(readConfig(process.env), ai);
  const t0 = Date.now() - ((input.history?.length ?? 0) + 1) * 60_000;
  const history: ChatRow[] = [
    ...(input.history ?? []).map((h, i) => ({
      direction: (h.from === "customer" ? "in" : "out") as "in" | "out",
      type: h.from === "customer" ? "text" : "human:text",
      body: h.text,
      at: new Date(t0 + i * 60_000).toISOString(),
      sent: true,
    })),
    { direction: "in", type: "text", body: input.message, at: new Date().toISOString(), sent: true },
  ];
  const mediaOf = (key: string | null | undefined) => {
    const m = sendableFor(key, CATALOG, MEDIA);
    return { photo: m?.image ?? null, moreImages: m?.image ? m.moreImages ?? [] : [], video: m?.video ?? null, moreVideos: m?.moreVideos ?? [] };
  };

  if (!input.instructions?.trim()) {
    const quick = quickReply(input.message, { adHeadline: input.adHeadline, history, facts: FACTS, catalog: CATALOG, replies: ai.replies });
    if (quick) {
      return {
        source: "template",
        template: quick.intent,
        ...mediaOf(quick.image),
        parts: splitReply(quick.reply, ai.split),
        decision: {
          action: "reply",
          reply: quick.reply,
          image: quick.image ?? "none",
          heard: "",
          handoff_reason: "none",
          summary: `Fixed reply: ${quick.intent}.`,
          lead: NO_LEAD,
        },
      };
    }
  }
  const decide = makeDecider(cfg, ai, awsClients(process.env));
  if (typeof decide === "string") throw new Error(decide);
  const decision = fillBank(
    applyReferral(
      (await decide({ history, adHeadline: input.adHeadline ?? null, instructions: input.instructions ?? null })).decision,
      ai.replies,
      FACTS,
    ),
    ai.bankDetails ?? "",
  );
  const reply = outgoingReply(decision);
  return {
    source: "ai",
    model: cfg.model,
    decision,
    ...(reply ? mediaOf(decision.image) : { photo: null, moreImages: [], video: null }),
    parts: splitReply(reply, ai.split),
  };
}

// ── Raheel's own replies from the phone app (coexistence "message echoes") ──
// Needs the app subscribed to the `smb_message_echoes` webhook field. Stored as
// outbound rows typed "human:<type>" so the assistant stays out of a chat Raheel
// is handling. lead_id stays null so leads' message_count is unchanged.

interface WaEcho {
  id?: string;
  to?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
}

export function hasEchoes(body: WaWebhookBody): boolean {
  return (body.entry ?? []).some((e) =>
    (e.changes ?? []).some((c) => ((c.value as { message_echoes?: WaEcho[] } | undefined)?.message_echoes ?? []).length > 0),
  );
}

/** Texts the phone app sends by itself (Meta's automated answers set on the ads), lower case. */
export const AUTO_ECHO_TEXTS = new Set(["ji zaroor, main abhi jawab deta hoon."]);

/** Someone replied from the phone app in a chat switched to "AI on" in Ops. That setting skips the
 *  12-hour quiet period, so the AI kept answering over Saleem's voice notes (Raheel, 2027-01-03).
 *  Replying now takes the chat, as it does from Ops. Chats on "auto" keep the quiet period. */
async function stepBack(db: NonNullable<ReturnType<typeof getSupabaseAdmin>>, waId: string): Promise<void> {
  const { data, error } = await db
    .from("whatsapp_chats")
    .update({ handler: "human", updated_by: "phone", updated_at: new Date().toISOString() })
    .eq("wa_id", waId)
    .eq("handler", "ai")
    .select("wa_id");
  if (error) console.error(`[whatsapp] could not switch the AI off after a phone reply: ${error.message}`);
  if (!data?.length) return;
  await db.from("whatsapp_chat_events").insert({ wa_id: waId, kind: "handler", detail: { from: "ai", to: "human", via: "reply" }, by: "phone" });
}

export async function recordEchoes(body: WaWebhookBody): Promise<number> {
  const db = getSupabaseAdmin();
  if (!db) return 0;
  let n = 0;
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const echoes = (change.value as { message_echoes?: WaEcho[] } | undefined)?.message_echoes ?? [];
      for (const e of echoes) {
        try {
          if (!e.id || !e.to) continue;
          // A message the assistant itself sent is not Raheel typing.
          const { count } = await db
            .from("whatsapp_messages")
            .select("id", { count: "exact", head: true })
            .eq("raw->>wamid", e.id);
          if ((count ?? 0) > 0) continue;
          // The phone app's own automation (an ad's ready-made answer to a button like "Price chahiye")
          // also comes back as an echo. It is not Raheel typing, so it is saved as "auto:" and doesn't
          // silence the assistant for 12 hours. Found 10 Dec 2026: 6 leads got only this line, then nothing.
          const automated = e.type === "text" && AUTO_ECHO_TEXTS.has((e.text?.body ?? "").trim().toLowerCase());
          const waId = normaliseWaId(e.to);
          const { data: added, error } = await db.from("whatsapp_messages").upsert(
            {
              lead_id: null,
              wa_id: waId,
              message_id: e.id,
              direction: "out",
              type: `${automated ? "auto" : "human"}:${e.type ?? "text"}`,
              body: e.type === "text" ? e.text?.body ?? null : `[${e.type ?? "message"}]`,
              raw: e as unknown as Record<string, unknown>,
              sent_at: e.timestamp ? new Date(Number(e.timestamp) * 1000).toISOString() : new Date().toISOString(),
            },
            { onConflict: "message_id", ignoreDuplicates: true },
          ).select("message_id");
          if (!error) n += 1;
          // Only for a row that is new: Meta resending an old echo must not undo a later "AI on".
          if (!automated && added?.length) await stepBack(db, waId);
        } catch {
          // Never break the webhook over an echo.
        }
      }
    }
  }
  return n;
}

// ── Playground: an AI customer and an AI judge (Ops "WhatsApp AI" page) ─────

function simClient() {
  const aws = awsClients(process.env);
  if (!aws) throw new Error("VOLTEC_AWS_* keys missing");
  const cfg = readConfig(process.env);
  // The playground always runs on Bedrock; the judge uses the same model as the assistant.
  const model = cfg.provider === "bedrock" ? cfg.model : DEFAULT_MODEL.bedrock;
  return { bedrock: aws.bedrock, model };
}

export async function simCustomer(input: { persona: string; history: SimTurn[]; adHeadline?: string | null }) {
  const { bedrock, model } = simClient();
  return nextCustomerMessage(bedrock, model, input);
}

/** Judge a chat against exactly the rules the assistant had (saved or unsaved settings). */
export async function simJudge(input: { history: SimTurn[]; persona?: string | null; expect?: string | null; settings?: AiSettings | null }) {
  const { bedrock, model } = simClient();
  const ai = input.settings ?? (await loadAiSettings());
  const cfg = withSettings(readConfig(process.env), ai);
  const rules = systemPrompt(FACTS, cfg.priceList, CATALOG, { instructions: ai.instructions, knowledge: ai.knowledge, style: ai.style, split: ai.split, quickReplies: ai.quickReplies, media: MEDIA, bank: Boolean(ai.bankDetails?.trim()) });
  return judgeChat(bedrock, model, { history: input.history, persona: input.persona, expect: input.expect, rules });
}
