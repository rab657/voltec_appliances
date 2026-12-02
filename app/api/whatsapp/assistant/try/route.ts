import { timingSafeEqual } from "node:crypto";
import { previewReply } from "@/lib/whatsapp-assistant";

// "Try it" for the Ops "WhatsApp AI" page: run a made-up customer message
// through the reply assistant with the current settings and return what it
// would do. Sends nothing, writes nothing.
//
// Private: the caller must present this site's Supabase service-role key as a
// bearer token. Ops already holds it (WHATSAPP_DB_SERVICE_KEY), so no new
// secret is needed, and anyone without it gets a 401.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function authorised(req: Request): boolean {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!key || !got) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!authorised(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  let body: { message?: unknown; history?: unknown; adHeadline?: unknown; instructions?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
  if (!message) return Response.json({ error: "Type a customer message to try." }, { status: 400 });
  const history = Array.isArray(body.history)
    ? (body.history as Array<{ from?: unknown; text?: unknown }>)
        .filter((h) => (h.from === "customer" || h.from === "voltec") && typeof h.text === "string")
        .slice(-10)
        .map((h) => ({ from: h.from as "customer" | "voltec", text: String(h.text).slice(0, 2000) }))
    : [];
  try {
    const out = await previewReply({
      message,
      history,
      adHeadline: typeof body.adHeadline === "string" ? body.adHeadline.slice(0, 200) : null,
      instructions: typeof body.instructions === "string" ? body.instructions.slice(0, 2000) : null,
    });
    return Response.json(out);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "The assistant could not answer." }, { status: 502 });
  }
}
