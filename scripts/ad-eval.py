#!/usr/bin/env python3
"""Per-ad performance read for the live click-to-WhatsApp ads (2026-11-18).

Raheel: "evaluate performance too". Meta's own "conversations" count every tap on
the WhatsApp button, including people who only send the automatic
"Hello! Can I get more info on this?". This joins Meta spend with OUR WhatsApp
capture (whatsapp_leads.source_id = ad id, whatsapp_messages by wa_id) and scores
each ad on what a sale actually needs:

  people      new WhatsApp contacts from the ad
  real        wrote anything besides the automatic prefill (text, voice, image)
  voice       sent at least one voice note (content not visible — a blind spot)
  spec        named a size / quantity / machine (kVA, kW, cells, ton, model …)
  AED/real    spend ÷ real
  AED/spec    spend ÷ spec   ← the number to judge on (then: sales)

Usage:  python3 scripts/ad-eval.py [since YYYY-MM-DD]   (default: last 7 days)
Never judge same-day; read after 3–4 full days per ad.
"""
import collections, datetime as dt, json, pathlib, re, sys, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
ENV = dict(l.split("=", 1) for l in (ROOT / ".env.local").read_text().splitlines() if "=" in l and not l.startswith("#"))
TOKEN = ENV["META_SYSTEM_TOKEN"].strip("\"'")
SB, KEY = ENV["NEXT_PUBLIC_SUPABASE_URL"].strip('"'), ENV["SUPABASE_SERVICE_ROLE_KEY"].strip('"')

# ad id -> label. Add new ads here.
ADS = {
    "120250446036580617": "CNC servo",
    "120250446037810617": "Medical servo",
    "120250358367700617": "Cells (B)",
    "120249769502830617": "Servo 10 (paused)",
    "120250419840450617": "Laser (paused)",
}
PREFILL = "hello! can i get more info on this?"
SPEC = re.compile(r"\b\d+(\.\d+)?\s*(kva|kv|kw|k\.?w|ton|cells?|pcs|pieces?|carton|amp|hp|phase)\b|\b(single|three|3)[\s-]*(phase|fase)\b|\bmodel\b|\bcnc\b|\blathe\b|\blaser\b|\bx-?ray\b|\bultrasound\b", re.I)


def meta(ad: str, since: str, until: str) -> dict:
    q = urllib.parse.urlencode({"time_range": json.dumps({"since": since, "until": until}),
                                "fields": "spend,impressions,actions", "access_token": TOKEN})
    d = json.loads(urllib.request.urlopen(f"https://graph.facebook.com/v25.0/{ad}/insights?{q}").read()).get("data", [])
    if not d:
        return {"spend": 0.0, "convos": 0, "d3": 0}
    acts = {a["action_type"]: int(float(a["value"])) for a in d[0].get("actions", [])}
    return {"spend": float(d[0]["spend"]), "convos": acts.get("onsite_conversion.messaging_conversation_started_7d", 0),
            "d3": acts.get("onsite_conversion.messaging_user_depth_3_message_send", 0)}


def sb(path: str) -> list:
    # Supabase caps every response at 1,000 rows whatever `limit` says — page through,
    # or a longer window silently drops the newest messages (bit us 2026-11-21).
    out, start = [], 0
    while True:
        req = urllib.request.Request(f"{SB}/rest/v1/{path}", headers={"apikey": KEY, "Authorization": f"Bearer {KEY}",
                                                                     "Range": f"{start}-{start + 999}"})
        page = json.loads(urllib.request.urlopen(req).read())
        out += page
        if len(page) < 1000:
            return out
        start += 1000


def main() -> None:
    since = sys.argv[1] if len(sys.argv) > 1 else (dt.date.today() - dt.timedelta(days=7)).isoformat()
    until = dt.date.today().isoformat()
    ids = ",".join(ADS)
    leads = sb(f"whatsapp_leads?select=wa_id,source_id&source_id=in.({ids})&first_seen_at=gte.{since}T00:00:00Z&order=first_seen_at")
    msgs = sb(f"whatsapp_messages?select=wa_id,type,body&direction=eq.in&sent_at=gte.{since}T00:00:00Z&order=sent_at")
    by = collections.defaultdict(list)
    for m in msgs:
        by[m["wa_id"]].append(m)

    print(f"Ads since {since} (Meta spend + our WhatsApp capture)\n")
    print(f"{'ad':16} {'AED':>7} {'convos':>6} {'d3':>4} {'people':>6} {'real':>5} {'voice':>5} {'spec':>5} {'AED/real':>9} {'AED/spec':>9}")
    for ad, label in ADS.items():
        m = meta(ad, since, until)
        ppl = [l["wa_id"] for l in leads if l["source_id"] == ad]
        real = [w for w in ppl if any((x["body"] or "").strip().lower() != PREFILL or x["type"] != "text" for x in by[w])]
        voice = [w for w in ppl if any(x["type"] == "audio" for x in by[w])]
        spec = [w for w in ppl if any(SPEC.search(x["body"] or "") for x in by[w])]
        per = lambda n: f"{m['spend'] / n:9.2f}" if n else f"{'—':>9}"
        print(f"{label:16} {m['spend']:7.2f} {m['convos']:6} {m['d3']:4} {len(ppl):6} {len(real):5} {len(voice):5} {len(spec):5} {per(len(real))} {per(len(spec))}")
    print("\nJudge on AED/spec after 3–4 full days, then on sales (mark buyers 'bought' in whatsapp_leads).")


if __name__ == "__main__":
    main()
