import { opsAuthorised } from "@/lib/ops-bearer";
import { simCustomer, simJudge } from "@/lib/whatsapp-assistant";
import { coerceSettings, type SimTurn } from "@/lib/whatsapp-assistant-sim";

// Playground for the Ops "WhatsApp AI" page.
//   {op:"customer", persona, history, adHeadline?} → the persona's next message
//   {op:"judge", history, persona?, expect?, settings?} → score, criteria, suggestions
// The assistant's own turns go through /api/whatsapp/assistant/try, so the
// playground runs exactly what customers get. Sends nothing, writes nothing.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 45;

function turns(x: unknown): SimTurn[] {
  if (!Array.isArray(x)) return [];
  return (x as Array<{ from?: unknown; text?: unknown; meta?: unknown; photo?: unknown }>)
    .filter((t) => (t.from === "customer" || t.from === "voltec") && typeof t.text === "string")
    .slice(-30)
    .map((t) => ({
      from: t.from as SimTurn["from"],
      text: String(t.text).slice(0, 2000),
      meta: typeof t.meta === "string" ? t.meta.slice(0, 80) : undefined,
      photo: Boolean(t.photo),
    }));
}

export async function POST(req: Request) {
  if (!opsAuthorised(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const persona = typeof body.persona === "string" ? body.persona.trim().slice(0, 2000) : "";
  try {
    if (body.op === "customer") {
      if (!persona) return Response.json({ error: "Describe the customer first." }, { status: 400 });
      const out = await simCustomer({ persona, history: turns(body.history), adHeadline: typeof body.adHeadline === "string" ? body.adHeadline.slice(0, 200) : null });
      return Response.json(out);
    }
    if (body.op === "judge") {
      const history = turns(body.history);
      if (!history.some((t) => t.from === "voltec")) return Response.json({ error: "There is no reply from the assistant to judge yet." }, { status: 400 });
      const out = await simJudge({
        history,
        persona: persona || null,
        expect: typeof body.expect === "string" ? body.expect.slice(0, 1500) : null,
        settings: coerceSettings(body.settings),
      });
      return Response.json(out);
    }
    return Response.json({ error: "unknown op" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "The playground could not answer." }, { status: 502 });
  }
}
