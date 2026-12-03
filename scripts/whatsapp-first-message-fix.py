#!/usr/bin/env python3
"""Restore whatsapp_leads.first_message to each lead's real first inbound message.

Until 2026-12-04 the webhook overwrote first_message on every new message, so most chats
that opened from the website ("Hi Voltec! ...") lost that text and were tagged "direct".
The whatsapp_chats trigger recomputes a chat's source whenever its lead row changes, so
fixing first_message also fixes the inbox's source labels.

  python3 scripts/whatsapp-first-message-fix.py            # dry run: counts + samples
  python3 scripts/whatsapp-first-message-fix.py --apply    # write, after saving a backup

Run from web/. Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local.
"""
import json, sys, time, urllib.request, urllib.parse
from pathlib import Path

ENV = {}
for line in Path(".env.local").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1)
        ENV[k.strip()] = v.strip().strip('"')
BASE = ENV["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/") + "/rest/v1/"
KEY = ENV["SUPABASE_SERVICE_ROLE_KEY"]
H = {"apikey": KEY, "Authorization": "Bearer " + KEY}


def get_all(q):
    """Supabase REST caps a response at 1,000 rows: page with Range headers."""
    out, start = [], 0
    while True:
        req = urllib.request.Request(BASE + q, headers={**H, "Range": f"{start}-{start + 999}"})
        batch = json.load(urllib.request.urlopen(req))
        out += batch
        if len(batch) < 1000:
            return out
        start += 1000


def patch(lead_id, first):
    body = json.dumps({"first_message": first}).encode()
    req = urllib.request.Request(
        BASE + "whatsapp_leads?id=eq." + urllib.parse.quote(lead_id),
        data=body, method="PATCH",
        headers={**H, "Content-Type": "application/json", "Prefer": "return=minimal"},
    )
    urllib.request.urlopen(req).read()


def main():
    apply = "--apply" in sys.argv
    leads = get_all("whatsapp_leads?select=id,wa_id,first_message,first_seen_at&order=first_seen_at.asc")
    msgs = get_all("whatsapp_messages?select=lead_id,body,created_at&direction=eq.in&lead_id=not.is.null&order=created_at.asc")
    first_by_lead = {}
    for m in msgs:
        first_by_lead.setdefault(m["lead_id"], m["body"])

    changes = []
    for l in leads:
        real = first_by_lead.get(l["id"])
        if real is not None and real != l["first_message"]:
            changes.append({"id": l["id"], "wa_id": l["wa_id"], "old": l["first_message"], "new": real})

    to_web = [c for c in changes if (c["new"] or "").lower().startswith("hi voltec!")
              and not (c["old"] or "").lower().startswith("hi voltec!")]
    print(f"{len(leads)} leads, {len(msgs)} inbound messages")
    print(f"{len(changes)} leads have the wrong first_message; {len(to_web)} of them really opened with a website button")
    for c in to_web[:8]:
        print(f"  …{c['wa_id'][-4:]}: {(c['old'] or '')[:30]!r} -> {(c['new'] or '')[:50]!r}")

    if not apply:
        print("\nDry run. Nothing written. Re-run with --apply to fix.")
        return
    backup = Path(".data") / f"whatsapp-first-message-backup-{time.strftime('%Y%m%d-%H%M%S')}.json"
    backup.parent.mkdir(exist_ok=True)
    backup.write_text(json.dumps(changes, ensure_ascii=False, indent=1))
    print(f"Backup of old values: {backup}")
    for i, c in enumerate(changes, 1):
        patch(c["id"], c["new"])
        if i % 100 == 0:
            print(f"  {i}/{len(changes)}")
    print(f"Fixed {len(changes)} leads. Then run: python3 scripts/whatsapp-chat-summary.py --check")


if __name__ == "__main__":
    main()
