import { NextResponse } from "next/server";
import { recordEvent } from "@/lib/analytics-server";
import { sendCapiEvent } from "@/lib/meta-capi";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    // First-party collector labels the event (visitor / bot / crawler / dev). Only events
    // from what looks like a person's browser go on to Meta's Conversions API: bots and
    // our own dev traffic would teach Meta's ad delivery the wrong audience.
    const traffic = await recordEvent(req, body);
    if (traffic === "visitor") await sendCapiEvent(req, body);
  } catch {
    // Never surface collector errors to the client beacon.
  }
  return new NextResponse(null, { status: 204 });
}
