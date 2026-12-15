// Push notifications to the Ops app (ops.voltecappliances.com), sent from the
// WhatsApp webhook when the AI hands a chat to a person.
//
// The list of phones lives in whatsapp_ai_config, row "push", written by Ops
// when someone taps "Turn on notifications" (ops/lib/push.ts — same keys,
// same format). Each phone says which events it takes: "handoff", "receipt".
// Keys: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY, the same pair as Ops.

import webpush from "web-push";
import { getSupabaseAdmin } from "./supabase";

type Sub = { endpoint: string; keys: { p256dh: string; auth: string }; handle: string; events: string[] };

export type TeamEvent = "handoff" | "receipt";

export interface TeamPush {
  title: string;
  body: string;
  /** A path on Ops, opened when the notification is tapped. */
  url: string;
  tag?: string;
}

export function teamPushConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim());
}

/** Never throws: a failed notification must not break the reply to the customer. */
export async function sendTeamPush(event: TeamEvent, msg: TeamPush): Promise<number> {
  if (!teamPushConfigured()) return 0;
  const db = getSupabaseAdmin();
  if (!db) return 0;
  try {
    webpush.setVapidDetails("https://ops.voltecappliances.com", process.env.VAPID_PUBLIC_KEY!.trim(), process.env.VAPID_PRIVATE_KEY!.trim());
    const { data } = await db.from("whatsapp_ai_config").select("value").eq("key", "push").maybeSingle();
    const subs = ((data?.value as { subs?: Sub[] } | null)?.subs ?? []).filter((s) => s.events?.includes(event));
    const payload = JSON.stringify({ ...msg, tag: msg.tag ?? event });
    let sent = 0;
    await Promise.all(
      subs.map((s) =>
        webpush
          .sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 60 * 60 * 24, urgency: "high" })
          .then(() => void sent++)
          .catch((e: { statusCode?: number }) => console.error(`[team-push] ${event} to ${s.handle}: ${e?.statusCode ?? "error"}`)),
      ),
    );
    console.log(`[team-push] ${event} sent=${sent}/${subs.length}`);
    return sent;
  } catch (e) {
    console.error(`[team-push] ${event} failed: ${e instanceof Error ? e.message : "error"}`);
    return 0;
  }
}
