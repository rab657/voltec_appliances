// AWS side of the WhatsApp reply assistant: Amazon Bedrock (Ergo) for the reply
// decision and Amazon Transcribe for voice notes. No Next.js imports, so the test
// script can use it too.
//
// Env: VOLTEC_AWS_REGION (default us-east-1), VOLTEC_AWS_ACCESS_KEY_ID,
// VOLTEC_AWS_SECRET_ACCESS_KEY. Not the standard AWS_* names: Vercel reserves those.
// The IAM user needs bedrock:InvokeModel and transcribe:StartStreamTranscription.

import { BedrockRuntimeClient, ConverseCommand, type ConverseCommandInput } from "@aws-sdk/client-bedrock-runtime";
import {
  StartStreamTranscriptionCommand,
  TranscribeStreamingClient,
  type AudioStream,
  type LanguageCode,
} from "@aws-sdk/client-transcribe-streaming";
import { z } from "zod";
import {
  DecisionSchema,
  LEAD_CUSTOMERS,
  LEAD_INTERESTS,
  NO_LEAD,
  systemPrompt,
  userTurn,
  type AssistantConfig,
  type CatalogItem,
  type Decider,
  type Decision,
  type ShopFacts,
} from "./whatsapp-assistant-core";

export interface AwsClients {
  bedrock: BedrockRuntimeClient;
  transcribe: TranscribeStreamingClient;
}

/** Clients from VOLTEC_AWS_* env, or null when the keys aren't set. */
export function awsClients(env: Record<string, string | undefined>): AwsClients | null {
  const accessKeyId = env.VOLTEC_AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.VOLTEC_AWS_SECRET_ACCESS_KEY?.trim();
  if (!accessKeyId || !secretAccessKey) return null;
  const region = env.VOLTEC_AWS_REGION?.trim() || "us-east-1";
  const credentials = { accessKeyId, secretAccessKey };
  return {
    bedrock: new BedrockRuntimeClient({ region, credentials }),
    transcribe: new TranscribeStreamingClient({ region, credentials }),
  };
}

// ── Reply decision on Bedrock (Converse API, forced "decide" tool = JSON out) ─

const DECISION_JSON_SCHEMA = (() => {
  const s = z.toJSONSchema(DecisionSchema) as Record<string, unknown>;
  delete s.$schema;
  return s;
})();

type ToolConfig = NonNullable<ConverseCommandInput["toolConfig"]>;
type InputSchemaJson = NonNullable<NonNullable<ToolConfig["tools"]>[number]["toolSpec"]>["inputSchema"];

const DECIDE_TOOL = {
  toolSpec: {
    name: "decide",
    description: "Record what Voltec should do about the customer's latest message(s). Always call this exactly once.",
    inputSchema: { json: DECISION_JSON_SCHEMA } as unknown as InputSchemaJson,
  },
};

/** Bedrock doesn't hold the model to the schema strictly: Ergo leaves out empty
 *  fields and writes "" for "none". Fill the gaps before validating; anything
 *  still wrong (e.g. an unknown action) fails validation and becomes a hand-over. */
export function normaliseDecision(x: unknown): unknown {
  if (!x || typeof x !== "object") return x;
  const o = x as Record<string, unknown>;
  const lead = (o.lead && typeof o.lead === "object" ? o.lead : {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  // An option from the list, matched loosely ("shop/dealer", "solar installer"); anything else → null.
  const key = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  const pick = <T extends string>(v: unknown, opts: readonly T[]): T | null => {
    const s = str(v);
    return s ? (opts.find((o) => key(o) === key(s)) ?? null) : null;
  };
  return {
    action: o.action,
    reply: typeof o.reply === "string" ? o.reply : "",
    image: str(o.image) ?? "none",
    heard: typeof o.heard === "string" ? o.heard : "",
    handoff_reason: str(o.handoff_reason) ?? "none",
    summary: typeof o.summary === "string" ? o.summary : "",
    visit_at: str(o.visit_at) ?? "",
    lead: {
      size_kva: num(lead.size_kva),
      phase: lead.phase === "single" || lead.phase === "three" ? lead.phase : "unknown",
      quantity: num(lead.quantity),
      city: str(lead.city),
      use: str(lead.use),
      interest: pick(lead.interest, LEAD_INTERESTS),
      customer: pick(lead.customer, LEAD_CUSTOMERS),
    },
  };
}

function fallbackHandoff(why: string): Decision {
  return {
    action: "handoff",
    reply: "",
    image: "none",
    heard: "",
    handoff_reason: "unclear",
    summary: `Assistant could not answer (${why}); please read this chat.`,
    lead: NO_LEAD,
  };
}

export function makeBedrockDecider(
  client: BedrockRuntimeClient,
  cfg: AssistantConfig,
  facts: ShopFacts,
  catalog: CatalogItem[],
  extras: Parameters<typeof systemPrompt>[3] = {},
): Decider {
  const system = systemPrompt(facts, cfg.priceList, catalog, extras);
  return async (input) => {
    const text = userTurn(input);
    // Ergo always reasons before it answers (it can't be turned down), and the
    // reasoning alone can use 2,000–7,000 tokens; AWS asks for a cap of at least
    // 8,192. When it runs out it never writes the decision, so: that cap (billed
    // only when used) and one retry with double if it still runs out, so a
    // clear chat isn't dropped as "unclear".
    const run = (forced: boolean, maxTokens = 8192) =>
      client.send(
        new ConverseCommand({
          modelId: cfg.model,
          // The fixed rules + catalogue come first and are cached between calls.
          system: [{ text: system }, { cachePoint: { type: "default" } }],
          messages: [{ role: "user", content: [{ text }] }],
          inferenceConfig: { maxTokens },
          toolConfig: { tools: [DECIDE_TOOL], toolChoice: forced ? { tool: { name: "decide" } } : { auto: {} } },
        }),
      );
    let res;
    let forced = true;
    try {
      res = await run(true);
    } catch (e) {
      // Some models refuse a forced tool choice; ask again with "auto".
      if (e instanceof Error && /toolChoice|tool choice|ValidationException/i.test(`${e.name} ${e.message}`)) {
        forced = false;
        res = await run(false);
      } else throw e;
    }
    if (res.stopReason === "max_tokens") res = await run(forced, 16384);
    const blocks = res.output?.message?.content ?? [];
    const toolInput = blocks.find((b) => b.toolUse?.name === "decide")?.toolUse?.input;
    let parsed = DecisionSchema.safeParse(normaliseDecision(toolInput));
    if (!parsed.success) {
      // Last resort: JSON written as plain text.
      const raw = blocks.map((b) => b.text ?? "").join("").match(/\{[\s\S]*\}/)?.[0];
      try {
        parsed = DecisionSchema.safeParse(normaliseDecision(raw ? JSON.parse(raw) : null));
      } catch {
        /* falls through */
      }
    }
    const usage = res.usage ?? null;
    if (!parsed.success) return { decision: fallbackHandoff(`no valid decision, stop ${res.stopReason}`), usage };
    return { decision: parsed.data, usage };
  };
}

// ── Photos → words (Amazon Nova on Bedrock) ─────────────────────────────────
// Ergo, the reply model, refuses image input ("doesn't support the image content
// block", checked 2026-12-04), so a small vision model writes what the photo
// shows and Ergo answers from that, as it does from a voice-note transcript.
// Nova 2 Lite read our ad screenshot, an inside-the-unit photo and a cells web
// page right in ~3s each (~420 input tokens a photo).

export const DEFAULT_VISION_MODEL = "us.amazon.nova-2-lite-v1:0";

export const PHOTO_PROMPT = `A customer sent this photo on WhatsApp to Voltec, a Pakistani company that sells servo voltage stabilizers and lithium cells. Describe it for a salesperson who cannot see it, in at most 3 short lines of plain English, no formatting.
Start with what kind of picture it is: screenshot of a Voltec ad, photo of a stabilizer (outside or inside), inverter or meter screen, payment receipt or bank transfer, error message, document or web page, chat screenshot, or other.
Then copy exactly the text that matters: voltages, error or fault codes, model names, sizes (kVA, kW, Ah), brands, amounts, dates, bank names and transaction references.
Say plainly if a unit looks damaged or burnt. Name a brand only if you can read it. Do not guess what you cannot read.`;

export type PhotoFormat = "jpeg" | "png" | "webp" | "gif";

export async function describePhoto(
  client: BedrockRuntimeClient,
  bytes: Uint8Array,
  format: PhotoFormat,
  model = DEFAULT_VISION_MODEL,
): Promise<string | null> {
  const res = await client.send(
    new ConverseCommand({
      modelId: model,
      messages: [{ role: "user", content: [{ image: { format, source: { bytes } } }, { text: PHOTO_PROMPT }] }],
      inferenceConfig: { maxTokens: 300, temperature: 0 },
    }),
  );
  const text = (res.output?.message?.content ?? []).map((b) => b.text ?? "").join("").replace(/\*\*/g, "").trim();
  return text ? text.slice(0, 800) : null;
}

// ── Voice notes → text (Amazon Transcribe streaming) ────────────────────────
// Transcribe has no Urdu language code; spoken Urdu is transcribed with the
// Hindi model (hi-IN), which writes it in Devanagari. toUrduScript() then
// rewrites it in Urdu (Nastaliq) script before it is stored, so the inbox and
// the reply model never see Hindi script (Raheel, 2026-12-15: "no hindi").

const DEVANAGARI = /[ऀ-ॿ]/;

export const URDU_SCRIPT_PROMPT = `This is an automatic transcript of a Pakistani customer's WhatsApp voice note. The speech was Urdu, but the transcriber wrote it in Hindi (Devanagari) script.
Rewrite it in Urdu script, with normal Urdu spelling (e.g. "ज़रूरत" → "ضرورت", "स्क्रीन" → "اسکرین"). Keep English words, brand names, model names and numbers as they are, in Latin letters and digits. Drop filler sounds such as "अ" (uh). Do not translate, summarise, correct or add anything: every other word stays the word that was spoken.
Reply with the Urdu text only.

`;

/** Devanagari transcript → Urdu script. Returns the input unchanged when it has
 *  no Devanagari, or when the model fails (a Hindi-script transcript beats none). */
export async function toUrduScript(
  client: BedrockRuntimeClient,
  text: string,
  model = DEFAULT_VISION_MODEL,
): Promise<string> {
  if (!DEVANAGARI.test(text)) return text;
  try {
    const res = await client.send(
      new ConverseCommand({
        modelId: model,
        messages: [{ role: "user", content: [{ text: URDU_SCRIPT_PROMPT + text }] }],
        inferenceConfig: { maxTokens: 1500, temperature: 0 },
      }),
    );
    const out = (res.output?.message?.content ?? []).map((b) => b.text ?? "").join("").trim().replace(/^["“]|["”]$/g, "");
    // A reply still mostly in Devanagari, or empty, is not a rewrite.
    const deva = (out.match(/[ऀ-ॿ]/g) ?? []).length;
    return out && deva < out.length * 0.1 ? out : text;
  } catch (e) {
    console.error(`[whatsapp-assistant] urdu script failed: ${e instanceof Error ? e.name : "error"}`);
    return text;
  }
}

/** WhatsApp voice notes are Ogg Opus. The OpusHead packet carries the input
 *  sample rate (bytes 12–15 after the "OpusHead" magic). */
export function opusSampleRate(buf: Uint8Array): number {
  const magic = [0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64]; // "OpusHead"
  for (let i = 0; i + 16 <= buf.length && i < 4096; i++) {
    if (magic.every((b, k) => buf[i + k] === b)) {
      const rate = buf[i + 12] | (buf[i + 13] << 8) | (buf[i + 14] << 16) | (buf[i + 15] << 24);
      return rate >= 8000 && rate <= 48000 ? rate : 48000;
    }
  }
  return 48000;
}

async function* audioChunks(buf: Uint8Array, size = 8192): AsyncIterable<AudioStream> {
  for (let i = 0; i < buf.length; i += size) yield { AudioEvent: { AudioChunk: buf.subarray(i, i + size) } };
}

export async function transcribeVoiceNote(
  client: TranscribeStreamingClient,
  audio: Uint8Array,
  opts: { languageCode?: string; encoding?: "ogg-opus" | "pcm" | "flac"; sampleRate?: number } = {},
): Promise<string | null> {
  const encoding = opts.encoding ?? "ogg-opus";
  const rates = [opts.sampleRate ?? (encoding === "ogg-opus" ? opusSampleRate(audio) : 16000)];
  if (encoding === "ogg-opus") for (const r of [48000, 16000]) if (!rates.includes(r)) rates.push(r);
  let lastErr: unknown = null;
  for (const rate of rates) {
    try {
      const res = await client.send(
        new StartStreamTranscriptionCommand({
          LanguageCode: (opts.languageCode ?? "hi-IN") as LanguageCode,
          MediaEncoding: encoding,
          MediaSampleRateHertz: rate,
          AudioStream: audioChunks(audio),
        }),
      );
      const parts: string[] = [];
      for await (const ev of res.TranscriptResultStream ?? []) {
        for (const r of ev.TranscriptEvent?.Transcript?.Results ?? []) {
          if (!r.IsPartial) parts.push(r.Alternatives?.[0]?.Transcript ?? "");
        }
      }
      const text = parts.join(" ").replace(/\s+/g, " ").trim();
      return text || null;
    } catch (e) {
      lastErr = e;
      // Only a sample-rate complaint is worth another try with a different rate.
      if (!(e instanceof Error && /sample rate|samplerate|MediaSampleRateHertz/i.test(e.message))) break;
    }
  }
  if (lastErr) throw lastErr;
  return null;
}
