import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getSupabaseAdmin } from "./supabase";
import { SITE } from "./site";
import { PRODUCTS } from "./products";
import type { WaWebhookBody } from "./whatsapp-leads";
import { awsClients, makeBedrockDecider, transcribeVoiceNote, type AwsClients } from "./whatsapp-assistant-aws";
import {
  handleMessage,
  makeClaudeDecider,
  normaliseWaId,
  readConfig,
  type AssistantRepo,
  type CatalogItem,
  type ChatRow,
  type InboundMessage,
  type Recent,
} from "./whatsapp-assistant-core";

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
const SITE_URL = "https://voltecappliances.com";

const FACTS = {
  address: SITE.addressDisplay,
  hours: "Mon–Sat 10:30am–8:30pm, Sunday band",
  landline: SITE.phoneStoreDisplay,
  website: "voltecappliances.com",
  mapsUrl: SITE.directionsUrl,
};

// ── Catalogue: stabilizers on sale now, with a WhatsApp-sendable photo ──────
// WhatsApp sends only JPEG/PNG images, so public/assets/wa/ holds JPEG copies
// of the product photos (white background, ≤1200px). Add a file there when a
// product gets a new photo.
const WA_PHOTOS = new Set([
  "svc-stabilizer", "svc10-hero", "svc60-hero", "avr-a25", "avr-a50",
  "r2_voltec", "r3_voltec", "r4_voltec", "sjw50k-1", "industrial-sjw",
]);

function waPhoto(image: string | undefined): string | null {
  const base = (image || "").split("/").pop()?.replace(/\.\w+$/, "") ?? "";
  return WA_PHOTOS.has(base) ? `${SITE_URL}/assets/wa/${base}.jpg` : null;
}

const CATALOG: CatalogItem[] = PRODUCTS.filter(
  (p) => !p.hidden && (p.tech === "SVC" || p.tech === "AVR") && (p.categoryId === "stabilizers" || p.categoryId === "industrial"),
).map((p) => {
  const spec = (label: string) => p.specs.find(([k]) => k === label)?.[1];
  const kva = Number(p.name.match(/(\d+(?:\.\d+)?)\s*kVA/i)?.[1] ?? NaN);
  return {
    key: p.id,
    name: p.name,
    kva: Number.isFinite(kva) ? kva : null,
    kind: p.categoryId === "industrial" ? "industrial" : p.tech === "AVR" ? "avr" : "servo",
    phase: p.categoryId === "industrial" ? "three" : "single",
    facts: [p.tagline, spec("Capacity"), spec("Input range") && `Input: ${spec("Input range")}`].filter(Boolean).join(" · "),
    image: waPhoto(p.image),
    lowVoltage: /60v/i.test(p.id),
  };
});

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
  graphSend({ to, type: "image", image: { link, caption: caption.slice(0, 1024) } });

// ── Voice notes → text (Amazon Transcribe; see whatsapp-assistant-aws.ts) ──

const STT_LANGUAGE = process.env.WHATSAPP_TRANSCRIBE_LANGUAGE || "hi-IN";
// Streaming transcription runs at roughly 2x real time, and the whole reply must
// finish inside the route's 60s. A ~45s voice note is ~50 KB of Opus; anything
// over ~75s goes straight to Raheel instead.
const MAX_VOICE_BYTES = 90_000;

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
  try {
    return await transcribeVoiceNote(aws.transcribe, audio, { languageCode: STT_LANGUAGE });
  } catch (e) {
    console.error(`[whatsapp-assistant] transcription failed: ${e instanceof Error ? e.name : "error"}`);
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
      const [latest, outs] = await Promise.all([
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
      ]);
      if (latest.error || outs.error) throw new Error(latest.error?.message || outs.error?.message);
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
      };
    },

    async history(waId): Promise<ChatRow[]> {
      const since = new Date(Date.now() - 14 * DAY).toISOString();
      const { data, error } = await db
        .from("whatsapp_messages")
        .select("direction,type,body,created_at,sent_at")
        .eq("wa_id", waId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) throw new Error(error.message);
      return ((data ?? []) as Array<{ direction: string; type: string | null; body: string | null; created_at: string; sent_at: string | null }>)
        .reverse()
        .map((r) => ({
          direction: r.direction === "in" ? "in" : "out",
          type: r.type,
          body: r.body,
          at: r.sent_at || r.created_at,
          sent: r.direction === "in" || Boolean(r.sent_at),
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

    async saveTranscript(inboundId, text) {
      const { error } = await db
        .from("whatsapp_messages")
        .update({ body: `[voice note] ${text}` })
        .eq("message_id", inboundId)
        .eq("direction", "in");
      if (error) console.error(`[whatsapp-assistant] transcript write failed: ${error.message}`);
    },
  };
}

/** Run after the webhook has stored the inbound messages. Never throws. */
export async function runAssistant(body: WaWebhookBody): Promise<void> {
  const cfg = readConfig(process.env);
  if (cfg.mode === "off") return;
  const repo = supabaseRepo();
  if (!repo) return;
  if (cfg.mode !== "shadow" && !TOKEN) {
    console.error("[whatsapp-assistant] WHATSAPP_TOKEN missing; nothing can be sent");
    return;
  }
  const aws = awsClients(process.env);
  let decide;
  if (cfg.provider === "bedrock") {
    if (!aws) {
      console.error("[whatsapp-assistant] VOLTEC_AWS_* keys missing; assistant idle");
      return;
    }
    decide = makeBedrockDecider(aws.bedrock, cfg, FACTS, CATALOG);
  } else {
    if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
      console.error("[whatsapp-assistant] ANTHROPIC_API_KEY missing; assistant idle");
      return;
    }
    decide = makeClaudeDecider(new Anthropic(), cfg, FACTS, CATALOG);
  }
  const deps = {
    cfg,
    repo,
    decide,
    facts: FACTS,
    catalog: CATALOG,
    send: sendText,
    sendImage,
    transcribe: aws ? (m: InboundMessage) => transcribeWithAws(aws, m) : null,
    sleep: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
    now: () => Date.now(),
  };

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
          const { error } = await db.from("whatsapp_messages").upsert(
            {
              lead_id: null,
              wa_id: normaliseWaId(e.to),
              message_id: e.id,
              direction: "out",
              type: `human:${e.type ?? "text"}`,
              body: e.type === "text" ? e.text?.body ?? null : `[${e.type ?? "message"}]`,
              raw: e as unknown as Record<string, unknown>,
              sent_at: e.timestamp ? new Date(Number(e.timestamp) * 1000).toISOString() : new Date().toISOString(),
            },
            { onConflict: "message_id", ignoreDuplicates: true },
          );
          if (!error) n += 1;
        } catch {
          // Never break the webhook over an echo.
        }
      }
    }
  }
  return n;
}
