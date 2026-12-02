import { opsAuthorised } from "@/lib/ops-bearer";
import { previewReply } from "@/lib/whatsapp-assistant";
import { coerceSettings } from "@/lib/whatsapp-assistant-sim";

// "Try it" and the typed playground on the Ops "WhatsApp AI" page: run a
// made-up customer message (with the chat so far) through the reply assistant
// and return what it would do. Uses the unsaved settings when Ops sends them.
// Sends nothing, writes nothing. Private: see lib/ops-bearer.ts.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!opsAuthorised(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  let body: { message?: unknown; history?: unknown; adHeadline?: unknown; instructions?: unknown; settings?: unknown };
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
        .slice(-20)
        .map((h) => ({ from: h.from as "customer" | "voltec", text: String(h.text).slice(0, 2000) }))
    : [];
  try {
    const out = await previewReply({
      message,
      history,
      adHeadline: typeof body.adHeadline === "string" ? body.adHeadline.slice(0, 200) : null,
      instructions: typeof body.instructions === "string" ? body.instructions.slice(0, 2000) : null,
      settings: coerceSettings(body.settings),
    });
    return Response.json(out);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "The assistant could not answer." }, { status: 502 });
  }
}
