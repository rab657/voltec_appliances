import { NextResponse } from "next/server";
import { runCartReminders } from "@/lib/shop-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Abandoned-cart reminders on demand (any scheduler: Vercel cron, Supabase pg_cron, Ops).
// Authorization: Bearer $CRON_SECRET. ?dry=1 lists who is due without sending anything.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  return NextResponse.json(await runCartReminders({ dryRun: dry }));
}
