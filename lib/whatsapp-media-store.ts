// Keep our own copy of WhatsApp media. WhatsApp deletes customer photos,
// videos, voice notes and documents after about 30 days, so the Ops inbox
// would lose them; this saves each one in a private Supabase Storage bucket as
// it arrives and notes the path on the message row (raw.stored). Ops reads it
// back through its /api/whatsapp-file route. Covers customer messages and the
// owner's own sends from the phone app (message echoes).

import { getSupabaseAdmin } from "./supabase";
import type { WaWebhookBody } from "./whatsapp-leads";

export const MEDIA_BUCKET = "whatsapp-media";
const GRAPH = "https://graph.facebook.com/v25.0";
const KINDS = ["image", "video", "audio", "voice", "document", "sticker"] as const;
const MAX_BYTES = 25 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/3gpp": "3gp",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/amr": "amr",
  "application/pdf": "pdf",
};

type Media = { id?: string; mime_type?: string; filename?: string };
type Item = { waId: string; messageId: string; media: Media };

function itemsOf(body: WaWebhookBody): Item[] {
  const out: Item[] = [];
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const v = (change.value ?? {}) as {
        messages?: Array<Record<string, unknown>>;
        message_echoes?: Array<Record<string, unknown>>;
      };
      for (const [list, who] of [
        [v.messages ?? [], "from"],
        [v.message_echoes ?? [], "to"],
      ] as const) {
        for (const m of list) {
          const type = String(m.type ?? "");
          if (!(KINDS as readonly string[]).includes(type)) continue;
          const media = m[type] as Media | undefined;
          const waId = String(m[who] ?? "").replace(/\D/g, "");
          if (media?.id && waId && m.id) out.push({ waId, messageId: String(m.id), media });
        }
      }
    }
  }
  return out;
}

export function hasMedia(body: WaWebhookBody): boolean {
  return itemsOf(body).length > 0;
}

export function storedPath(waId: string, messageId: string, mime: string, filename?: string): string {
  const ext = EXT[mime] ?? filename?.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) ?? "bin";
  return `${waId}/${messageId.replace(/[^A-Za-z0-9._=-]/g, "").slice(0, 120)}.${ext || "bin"}`;
}

/** Download one media id from WhatsApp and put it in the bucket. Null when it can't. */
export async function copyMedia(
  token: string,
  item: Item,
): Promise<{ path: string; mime: string; size: number } | null> {
  const db = getSupabaseAdmin();
  if (!db || !token) return null;
  const meta = await fetch(`${GRAPH}/${item.media.id}`, { headers: { authorization: `Bearer ${token}` } });
  const j = (await meta.json().catch(() => null)) as { url?: string; mime_type?: string; file_size?: number } | null;
  if (!meta.ok || !j?.url || (j.file_size ?? 0) > MAX_BYTES) return null;
  const file = await fetch(j.url, { headers: { authorization: `Bearer ${token}` } });
  if (!file.ok) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = (j.mime_type || item.media.mime_type || "application/octet-stream").split(";")[0];
  const path = storedPath(item.waId, item.messageId, mime, item.media.filename);
  const st = db.storage.from(MEDIA_BUCKET);
  let { error } = await st.upload(path, bytes, { contentType: mime, upsert: true });
  if (error && /not found/i.test(error.message)) {
    await db.storage.createBucket(MEDIA_BUCKET, { public: false });
    ({ error } = await st.upload(path, bytes, { contentType: mime, upsert: true }));
  }
  return error ? null : { path, mime, size: bytes.byteLength };
}

/** Note the copy on the message row. The row may land a moment after us, so retry briefly. */
async function markStored(messageId: string, stored: { path: string; mime: string; size: number }): Promise<boolean> {
  const db = getSupabaseAdmin();
  if (!db) return false;
  for (let i = 0; i < 4; i++) {
    const { data } = await db.from("whatsapp_messages").select("id,raw").eq("message_id", messageId).maybeSingle();
    if (data) {
      const raw = { ...((data.raw as Record<string, unknown>) ?? {}), stored };
      const { error } = await db.from("whatsapp_messages").update({ raw }).eq("id", data.id);
      return !error;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

/** Run after the webhook answers. Never throws; returns how many were kept. */
export async function persistMedia(body: WaWebhookBody): Promise<number> {
  const token = process.env.WHATSAPP_TOKEN || "";
  let n = 0;
  for (const item of itemsOf(body).slice(0, 10)) {
    try {
      const stored = await copyMedia(token, item);
      if (stored && (await markStored(item.messageId, stored))) n++;
    } catch {
      /* one bad file never stops the rest */
    }
  }
  return n;
}
