import { NextResponse, after } from "next/server";
import { maybeRunCartReminders } from "@/lib/shop-reminders";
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
    if (traffic === "visitor" && !body.server_capi) await sendCapiEvent(req, body);
    // Abandoned-cart reminders ride on ordinary traffic (throttled; off unless CART_REMINDERS is set).
    const job = maybeRunCartReminders();
    if (job) after(() => job);
  } catch {
    // Never surface collector errors to the client beacon.
  }
  return new NextResponse(null, { status: 204 });
}
