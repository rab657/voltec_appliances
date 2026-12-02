import { opsAuthorised } from "@/lib/ops-bearer";
import { answerWaiting } from "@/lib/whatsapp-assistant";

// Called by Ops when Raheel hands a chat to the AI: if the customer's latest
// message is still unanswered, the assistant answers it now instead of waiting
// for the customer to write again. Private: see lib/ops-bearer.ts.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!opsAuthorised(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  let body: { waId?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const waId = typeof body.waId === "string" ? body.waId.replace(/\D/g, "").slice(0, 20) : "";
  if (!waId) return Response.json({ error: "Which chat?" }, { status: 400 });
  try {
    return Response.json(await answerWaiting(waId));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "The assistant could not answer." }, { status: 502 });
  }
}
