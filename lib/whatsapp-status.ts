import "server-only";
import { getSupabaseAdmin } from "./supabase";
import type { WaWebhookBody } from "./whatsapp-leads";

// Delivery receipts for messages Voltec sends (from the Ops inbox, the reply
// assistant or the phone app). WhatsApp posts sent → delivered → read, or
// failed, for each one; the latest is kept on the message row's `raw` so the
// Ops inbox can show ticks. Statuses for messages we never stored are ignored.

interface WaStatus {
  id?: string;
  status?: string;
  timestamp?: string;
  errors?: Array<{ code?: number; title?: string; message?: string }>;
}

const RANK: Record<string, number> = { sent: 1, delivered: 2, read: 3, failed: 9 };

export function hasStatuses(body: WaWebhookBody): boolean {
  return (body.entry ?? []).some((e) => (e.changes ?? []).some((c) => (c.value?.statuses ?? []).length > 0));
}

export async function recordStatuses(body: WaWebhookBody): Promise<number> {
  const db = getSupabaseAdmin();
  if (!db) return 0;
  let n = 0;
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const s of (change.value?.statuses ?? []) as WaStatus[]) {
        try {
          if (!s.id || !s.status || !(s.status in RANK)) continue;
          // Ops sends and phone-app echoes are stored under the wamid itself;
          // the assistant's rows keep it in raw.wamid.
          let { data: row } = await db.from("whatsapp_messages").select("id,raw").eq("message_id", s.id).maybeSingle();
          if (!row) ({ data: row } = await db.from("whatsapp_messages").select("id,raw").eq("raw->>wamid", s.id).limit(1).maybeSingle());
          if (!row) continue;
          const raw = (row.raw ?? {}) as Record<string, unknown>;
          const have = RANK[String(raw.status ?? "")] ?? 0;
          if (RANK[s.status] <= have && s.status !== "failed") continue; // never step backwards
          const err = s.errors?.[0];
          const { error } = await db
            .from("whatsapp_messages")
            .update({
              raw: {
                ...raw,
                status: s.status,
                status_at: s.timestamp ? new Date(Number(s.timestamp) * 1000).toISOString() : new Date().toISOString(),
                ...(err ? { status_error: [err.code, err.title || err.message].filter(Boolean).join(" ") } : {}),
              },
            })
            .eq("id", row.id);
          if (!error) n += 1;
        } catch {
          // Never break the webhook over a receipt.
        }
      }
    }
  }
  return n;
}
