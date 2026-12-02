#!/usr/bin/env python3
"""Fill, or check, the inbox summary on whatsapp_chats from the full history.

Run from web/ after scripts/whatsapp-chat-summary.sql:

  python3 scripts/whatsapp-chat-summary.py           write every chat's summary (safe to re-run)
  python3 scripts/whatsapp-chat-summary.py --check   recompute and compare; writes nothing
  python3 scripts/whatsapp-chat-summary.py --dry     recompute and print the counts only

From then on the database triggers keep each chat current as messages arrive;
--check confirms they have not drifted (run it now and then, or nightly).

The rules match the triggers and senderOf() in ops/lib/whatsapp.ts: which stored
rows are messages, who each is from, the list time of each, and where the chat
came from. Prints a short count of the inbox at the end.
"""
import json, pathlib, re, sys, urllib.error, urllib.request
from collections import Counter
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent
ENV = {}
for line in (ROOT / ".env.local").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1)
        ENV[k.strip()] = v.strip().strip('"').strip("'")
REST = ENV["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/") + "/rest/v1"
KEY = ENV["SUPABASE_SERVICE_ROLE_KEY"]
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}"}
ECHOES_SINCE = datetime.fromisoformat("2026-12-01T21:46:00+00:00")
CHECK = "--check" in sys.argv
DRY = "--dry" in sys.argv


def ts(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00")) if s else None


def get_all(table, select, order):
    """Every row: the REST API returns at most 1,000 a request, so page with Range."""
    out, start = [], 0
    while True:
        req = urllib.request.Request(
            f"{REST}/{table}?select={select}&order={order}",
            headers={**H, "Range-Unit": "items", "Range": f"{start}-{start + 999}"},
        )
        rows = json.load(urllib.request.urlopen(req, timeout=60))
        out += rows
        if len(rows) < 1000:
            return out
        start += 1000


def sender(direction, type_, sent_at):
    t = type_ or ""
    if direction == "in":
        return "customer"
    if t.startswith("human:"):
        return "you"
    if t.startswith("auto:"):
        return "auto" if sent_at else None
    if t in ("assistant:pending", "assistant:superseded") or t.endswith("ignore"):
        return None
    if t.startswith("assistant:"):
        return "bot" if sent_at else "draft"
    return "you" if sent_at else None


def platform(url):
    u = url or ""
    if re.search(r"instagram|ig\.me", u, re.I):
        return "Instagram ad"
    if re.search(r"fb\.me|facebook", u, re.I):
        return "Facebook ad"
    return "Meta ad"


msgs = get_all("whatsapp_messages", "wa_id,direction,type,body,created_at,sent_at", "created_at.asc")
leads = get_all("whatsapp_leads", "wa_id,profile_name,headline,ctwa_clid,source_id,source_url,first_message,first_seen_at,last_seen_at", "first_seen_at.asc")
events = get_all("whatsapp_chat_events", "wa_id,kind,detail,at", "at.asc")
try:
    states = {r["wa_id"]: r for r in get_all(
        "whatsapp_chats",
        "wa_id,stage,handler,starred,last_at,last_from,needs_reply,last_in_at,src_channel,src_label,src_manual",
        "wa_id.asc",
    )}
    has_columns = True
except urllib.error.HTTPError:
    # The summary columns are not there yet: run scripts/whatsapp-chat-summary.sql first.
    states = {r["wa_id"]: r for r in get_all("whatsapp_chats", "wa_id,stage,handler,starred", "wa_id.asc")}
    has_columns = False
    if not DRY:
        sys.exit("The summary columns are missing. Run scripts/whatsapp-chat-summary.sql in the Supabase SQL editor first (or use --dry).")

summary = {}


def row(wa):
    return summary.setdefault(wa, {
        "wa_id": wa, "last_at": None, "last_from": None, "last_type": None, "last_body": None,
        "needs_reply": False, "last_in_at": None, "first_seen_at": None, "profile_name": None,
        "src_channel": "direct", "src_label": "Wrote in directly", "src_detail": None, "ad_id": None,
        "src_manual": None,
    })


# Latest message per chat (oldest first, so a later message at the same time wins, as in the trigger).
best = {}
for m in msgs:
    who = sender(m["direction"], m["type"], m["sent_at"])
    if who is None or who == "draft":
        continue
    r = row(m["wa_id"])
    t = m["sent_at"] if who != "customer" and m["sent_at"] else m["created_at"]
    if m["wa_id"] not in best or ts(t) >= best[m["wa_id"]]:
        best[m["wa_id"]] = ts(t)
        r.update(last_at=t, last_from=who, last_type=m["type"], last_body=(m["body"] or "")[:400] or None,
                 needs_reply=who == "customer" and ts(m["created_at"]) >= ECHOES_SINCE)
    if who == "customer" and (r["last_in_at"] is None or ts(m["created_at"]) > ts(r["last_in_at"])):
        r["last_in_at"] = m["created_at"]

# Where they came from: the first ad click, else a website button, else they wrote in.
by_wa = {}
for l in leads:
    by_wa.setdefault(l["wa_id"], []).append(l)
for wa, rows in by_wa.items():
    r = row(wa)
    ad = next((l for l in rows if l["ctwa_clid"]), None)  # rows are oldest first
    web = any(re.match(r"^\s*hi voltec!", l["first_message"] or "", re.I) for l in rows)
    if ad:
        r.update(src_channel="ad", src_label=platform(ad["source_url"]), src_detail=ad["headline"], ad_id=ad["source_id"])
    elif web:
        r.update(src_channel="website", src_label="Website")
    r["first_seen_at"] = min(rows, key=lambda l: ts(l["first_seen_at"]))["first_seen_at"]
    named = [l for l in rows if l["profile_name"]]
    if named:
        r["profile_name"] = max(named, key=lambda l: ts(l["last_seen_at"]))["profile_name"]

# A source set by hand (latest wins; cleared = back to detected).
for e in events:
    d = e.get("detail") or {}
    if e["kind"] == "lead" and d.get("field") == "source" and e["wa_id"] in summary:
        summary[e["wa_id"]]["src_manual"] = (d.get("to") or None)

chats = list(summary.values())

drift = []
if DRY:
    print(f"computed the summary for {len(chats)} chats (nothing written)")
elif CHECK:
    for r in chats:
        s = states.get(r["wa_id"]) or {}
        same_time = lambda a, b: (a is None and b is None) or (a and b and abs((ts(a) - ts(b)).total_seconds()) < 1)
        bad = [k for k in ("last_from", "needs_reply", "src_channel", "src_label", "src_manual") if s.get(k) != r[k]]
        bad += [k for k in ("last_at", "last_in_at") if not same_time(s.get(k), r[k])]
        if bad:
            drift.append((r["wa_id"], bad))
    print(f"checked {len(chats)} chats: {len(drift)} differ from a full recompute")
    for wa, bad in drift[:15]:
        print(f"  …{wa[-4:]}: {', '.join(bad)}")
else:
    for i in range(0, len(chats), 400):
        batch = chats[i:i + 400]
        req = urllib.request.Request(
            f"{REST}/whatsapp_chats?on_conflict=wa_id",
            data=json.dumps(batch).encode(),
            method="POST",
            headers={**H, "Content-Type": "application/json", "Prefer": "resolution=merge-duplicates,return=minimal"},
        )
        urllib.request.urlopen(req, timeout=120)
    print(f"wrote the summary for {len(chats)} chats ({len(msgs)} messages, {len(leads)} lead rows read)")

# The inbox at a glance.
label = lambda r: r["src_manual"] or r["src_label"]
print(f"\nchats {len(chats)} · needs reply {sum(r['needs_reply'] for r in chats)} · "
      f"AI off {sum(1 for r in chats if (states.get(r['wa_id']) or {}).get('handler') == 'human')} · "
      f"starred {sum(1 for r in chats if (states.get(r['wa_id']) or {}).get('starred'))}")
print("by source:", ", ".join(f"{k} {v}" for k, v in Counter(label(r) for r in chats).most_common()))
print("by stage: ", ", ".join(f"{k} {v}" for k, v in Counter((states.get(r['wa_id']) or {}).get("stage") or "new" for r in chats).most_common()))
if CHECK and drift:
    sys.exit(1)
