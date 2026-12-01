import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, authEnabled, isValidSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// What the WhatsApp reply assistant decided in the last 7 days: drafts (shadow
// mode), sent replies and hand-overs, each next to the customer message it
// answered. Customer data, so this FAILS CLOSED like the orders admin.
async function authed(): Promise<boolean> {
  if (!authEnabled()) return false;
  const c = await cookies();
  return isValidSession(c.get(ADMIN_COOKIE)?.value);
}

type Row = { message_id: string; wa_id: string; type: string; body: string | null; raw: Record<string, unknown> | null; created_at: string; sent_at: string | null };

export async function GET() {
  if (!(await authed())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "unavailable" }, { status: 503 });

  const since = new Date(Date.now() - 7 * 24 * 3_600_000).toISOString();
  const { data, error } = await db
    .from("whatsapp_messages")
    .select("message_id,wa_id,type,body,raw,created_at,sent_at")
    .like("type", "assistant:%")
    .neq("type", "assistant:pending")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) return NextResponse.json({ error: "query_failed" }, { status: 500 });
  const rows = (data ?? []) as Row[];

  // The customer message each decision answered, and the person's WhatsApp name.
  const inboundIds = rows.map((r) => r.message_id.replace(/^assistant:/, ""));
  const waIds = [...new Set(rows.map((r) => r.wa_id))];
  const [ins, leads] = await Promise.all([
    inboundIds.length
      ? db.from("whatsapp_messages").select("message_id,body,type").in("message_id", inboundIds)
      : Promise.resolve({ data: [] as Array<{ message_id: string; body: string | null; type: string | null }> }),
    waIds.length
      ? db.from("whatsapp_leads").select("wa_id,profile_name").in("wa_id", waIds)
      : Promise.resolve({ data: [] as Array<{ wa_id: string; profile_name: string | null }> }),
  ]);
  const said = new Map((ins.data ?? []).map((m) => [m.message_id, m.body || `[${m.type}]`]));
  const name = new Map((leads.data ?? []).filter((l) => l.profile_name).map((l) => [l.wa_id, l.profile_name]));

  return NextResponse.json({
    items: rows.map((r) => {
      const d = (r.raw?.decision ?? {}) as { handoff_reason?: string; summary?: string };
      const source = typeof r.raw?.source === "string" ? r.raw.source : null;
      return {
        at: r.created_at,
        wa_id: r.wa_id,
        name: name.get(r.wa_id) ?? null,
        customer_said: said.get(r.message_id.replace(/^assistant:/, "")) ?? null,
        kind: r.type.replace(/^assistant:/, ""),
        reply: r.body,
        reason: d.handoff_reason && d.handoff_reason !== "none" ? d.handoff_reason : null,
        summary: d.summary ?? (typeof r.raw?.error === "string" ? `Error: ${r.raw.error}` : null),
        sent: Boolean(r.sent_at),
        source:
          source === "template"
            ? `fixed reply (${String(r.raw?.template ?? "")})`
            : source === "ai" || source === "claude"
              ? `AI (${String(r.raw?.model ?? "")})`
              : source,
        photo: typeof r.raw?.photo === "string" ? r.raw.photo : null,
        voice: r.raw?.voice === true,
      };
    }),
  });
}
