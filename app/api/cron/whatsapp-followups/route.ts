import { NextResponse } from "next/server";
import { runFollowups } from "@/lib/whatsapp-followup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Follow-ups for buyers who went quiet (lib/whatsapp-followup.ts), on demand.
// Authorization: Bearer $CRON_SECRET. ?dry=1 lists who is due without sending anything.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  return NextResponse.json(await runFollowups({ dryRun: dry }));
}
