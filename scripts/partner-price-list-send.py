#!/usr/bin/env python3
"""Send two approved WhatsApp templates, `partner_catalogue` then `partner_dealer_prices` (Raheel's wording;
one PDF each) to chats labelled Installer / Dealer that don't have "Price list sent" yet.

  python3 -I scripts/partner-price-list-send.py            # dry run: who would get it
  python3 -I scripts/partner-price-list-send.py --send     # send (only after Raheel's OK)
  python3 -I scripts/partner-price-list-send.py --send --limit 10

The PDF comes from private storage (signed link, 1 hour). Each send is logged in whatsapp_messages
(type broadcast:template, so the AI is NOT silenced and sees the price list went), the chat gets the
"Price list sent" label and a partner event priceListAt. Cells-only partners are skipped.
"""
import json, pathlib, re, sys, time, urllib.request, urllib.error, datetime
ROOT = pathlib.Path(__file__).resolve().parent.parent
def env(k):
    for f in (ROOT / ".env.local", ROOT.parent / "ops" / ".env.local"):
        if f.exists():
            m = re.search(rf"^{k}=(.*)$", f.read_text(), re.M)
            if m: return m.group(1).strip().strip("\"'")
SB, KEY, TOKEN = env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), env("WHATSAPP_TOKEN")
PHONE_ID = env("WHATSAPP_PHONE_ID") or "1288197314369130"  # +92 321 1644447
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
WABA, V = "1051206810604714", "v21.0"
# Two messages per partner, in this order (Raheel, 2026-12-09: "send two messages… one catalogue and one prices").
MESSAGES = [
    ("partner_catalogue", "docs/voltec-catalogue.pdf", "Voltec Servo Stabilizers - Catalogue.pdf",
     "Salam bhai - Raheel from Voltec.\n\nHere's our product catalogue and dealer prices for solar installers & energy companies.\n[Product catalogue PDF sent with this message]"),
    ("partner_dealer_prices", "docs/voltec-installer-price-list.pdf", "Voltec Installer Price List.pdf",
     "Voltec dealer prices for solar installers & energy companies.\n[Installer / dealer price list PDF sent with this message]"),
]
def sb(path, data=None, method=None, extra=None):
    r = urllib.request.Request(f"{SB}{path}", data=json.dumps(data).encode() if data is not None else None, method=method or ("POST" if data is not None else "GET"), headers=H | (extra or {}))
    b = urllib.request.urlopen(r).read()
    return json.loads(b) if b else None
def graph(path, data=None):
    r = urllib.request.Request(f"https://graph.facebook.com/{V}/{path}", data=json.dumps(data).encode() if data else None, headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
    try: return json.loads(urllib.request.urlopen(r).read())
    except urllib.error.HTTPError as e: return {"error": json.loads(e.read()).get("error")}

chats = sb("/rest/v1/whatsapp_chats?select=wa_id,labels,profile_name,last_in_at&or=(labels.cs.{Installer},labels.cs.{Dealer})&limit=1000")
todo, skipped = [], {"already has price list": 0, "cells only": 0, "test number": 0}
for c in chats:
    L = c.get("labels") or []
    if "Price list sent" in L: skipped["already has price list"] += 1; continue
    if c["wa_id"].endswith("5800"): skipped["test number"] += 1; continue
    todo.append(c)
# Cells-only partners: the Cells label plus no stabilizer size on any AI lead card is hard to tell here,
# so use the reviewed list (line = Cells) from the partner CSV.
csvp = ROOT / ".data/sales-marketing/partners/partners-2026-12-09.csv"
cells_only = set()
if csvp.exists():
    import csv
    for row in csv.DictReader(csvp.open()):
        if (row.get("business") or "").strip().lower() == "cells": cells_only.add(re.sub(r"\D", "", row.get("phone") or ""))
keep = []
for c in todo:
    if c["wa_id"] in cells_only: skipped["cells only"] += 1
    else: keep.append(c)
keep.sort(key=lambda c: c.get("last_in_at") or "", reverse=True)
limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else len(keep)
tpls = {x["name"]: x["status"] for x in graph(f"{WABA}/message_templates?fields=name,status&limit=200").get("data", [])}
for m in MESSAGES: print(f"template {m[0]}: {tpls.get(m[0], 'MISSING')}")
print(f"labelled partners {len(chats)} · to send {len(keep)} · skipped {skipped}")
ins = sum("Installer" in (c['labels'] or []) for c in keep); print(f"  installers {ins} · dealers {len(keep)-ins}")
if "--send" not in sys.argv:
    for c in keep[:limit]: print(f"  +{c['wa_id']}  {(c.get('profile_name') or '')[:28]:28}  {'/'.join(x for x in c['labels'] if x in ('Installer','Dealer'))}  last wrote {(c.get('last_in_at') or '')[:10]}")
    sys.exit(0)
if any(tpls.get(m[0]) != "APPROVED" for m in MESSAGES): sys.exit("templates not all approved: nothing sent")
ok = fail = 0
today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5))).strftime("%Y-%m-%d")
for c in keep[:limit]:
    got = []
    for tpl, file, filename, body in MESSAGES:
        link = SB + "/storage/v1" + sb(f"/storage/v1/object/sign/whatsapp-media/{file}", {"expiresIn": 3600})["signedURL"]
        r = graph(f"{PHONE_ID}/messages", {"messaging_product": "whatsapp", "to": c["wa_id"], "type": "template", "template": {"name": tpl, "language": {"code": "en"},
            "components": [{"type": "header", "parameters": [{"type": "document", "document": {"link": link, "filename": filename}}]}]}})
        wamid = (r.get("messages") or [{}])[0].get("id")
        if not wamid:
            print(f"  ✗ {c['wa_id']} {tpl}: {json.dumps(r.get('error'))[:160]}"); break
        got.append(tpl); now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        sb("/rest/v1/whatsapp_messages", {"wa_id": c["wa_id"], "direction": "out", "type": "broadcast:template", "body": body, "sent_at": now, "message_id": wamid,
            "raw": {"by": "partner-price-list", "template": tpl, "wamid": wamid, "docs": filename}}, extra={"Prefer": "return=minimal"})
        time.sleep(2)
    if len(got) < len(MESSAGES): fail += 1
    if "partner_dealer_prices" in got:
        ok += 1
        labels = (c["labels"] or []) + ["Price list sent"]
        sb(f"/rest/v1/whatsapp_chats?wa_id=eq.{c['wa_id']}", {"labels": labels}, method="PATCH", extra={"Prefer": "return=minimal"})
        sb("/rest/v1/whatsapp_chat_events", [{"wa_id": c["wa_id"], "kind": "labels", "detail": {"from": c["labels"], "to": labels}, "by": "claude"},
            {"wa_id": c["wa_id"], "kind": "partner", "detail": {"field": "priceListAt", "from": "", "to": today}, "by": "claude"}], extra={"Prefer": "return=minimal"})
        print(f"  ✓ {c['wa_id']}")
    time.sleep(1.5)
print(f"sent {ok} · failed {fail}")
