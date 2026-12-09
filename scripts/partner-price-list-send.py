#!/usr/bin/env python3
"""Send the approved WhatsApp template `partner_price_list` (installer price list PDF + two reply
buttons) to chats labelled Installer / Dealer that don't have "Price list sent" yet.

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
WABA, TPL, V = "1051206810604714", "partner_price_list", "v21.0"
FILE, FILENAME = "docs/voltec-installer-price-list.pdf", "Voltec Installer Price List.pdf"
BODY = ("Assalam o Alaikum! Voltec Appliances se Raheel.\n\nHum solar installers aur dealers ke sath apna network bana rahe hain, aur aap ke sath mil kar kaam karna chahte hain.\n\n"
        "Servo motor stabilizers ki installer price list is message ke sath hai: 5 kVA se 60 kVA tak, 1 piece par bhi yahi rate.\n\nCatalogue chahiye ya kisi size ka poochna ho to yahin reply kar dein.\n"
        "[Installer price list PDF sent with this message]\n[Buttons: Catalogue bhej dein · Rate ki baat karni hai]")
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
st = next((t for t in graph(f"{WABA}/message_templates?fields=name,status&limit=200").get("data", []) if t["name"] == TPL), None)
print(f"template {TPL}: {st['status'] if st else 'MISSING'}")
print(f"labelled partners {len(chats)} · to send {len(keep)} · skipped {skipped}")
ins = sum("Installer" in (c['labels'] or []) for c in keep); print(f"  installers {ins} · dealers {len(keep)-ins}")
if "--send" not in sys.argv:
    for c in keep[:limit]: print(f"  +{c['wa_id']}  {(c.get('profile_name') or '')[:28]:28}  {'/'.join(x for x in c['labels'] if x in ('Installer','Dealer'))}  last wrote {(c.get('last_in_at') or '')[:10]}")
    sys.exit(0)
if not st or st["status"] != "APPROVED": sys.exit("template not approved: nothing sent")
if not PHONE_ID: sys.exit("WHATSAPP_PHONE_NUMBER_ID missing")
ok = fail = 0
today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5))).strftime("%Y-%m-%d")
for c in keep[:limit]:
    link = SB + "/storage/v1" + sb(f"/storage/v1/object/sign/whatsapp-media/{FILE}", {"expiresIn": 3600})["signedURL"]
    r = graph(f"{PHONE_ID}/messages", {"messaging_product": "whatsapp", "to": c["wa_id"], "type": "template", "template": {"name": TPL, "language": {"code": "en"},
        "components": [{"type": "header", "parameters": [{"type": "document", "document": {"link": link, "filename": FILENAME}}]}]}})
    wamid = (r.get("messages") or [{}])[0].get("id")
    if not wamid:
        fail += 1; print(f"  ✗ {c['wa_id']}: {json.dumps(r.get('error'))[:160]}"); continue
    ok += 1; now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    sb("/rest/v1/whatsapp_messages", {"wa_id": c["wa_id"], "direction": "out", "type": "broadcast:template", "body": BODY, "sent_at": now, "message_id": wamid,
        "raw": {"by": "partner-price-list", "template": TPL, "wamid": wamid, "docs": FILENAME}}, extra={"Prefer": "return=minimal"})
    labels = (c["labels"] or []) + ["Price list sent"]
    sb(f"/rest/v1/whatsapp_chats?wa_id=eq.{c['wa_id']}", {"labels": labels}, method="PATCH", extra={"Prefer": "return=minimal"})
    sb("/rest/v1/whatsapp_chat_events", [{"wa_id": c["wa_id"], "kind": "labels", "detail": {"from": c["labels"], "to": labels}, "by": "claude"},
        {"wa_id": c["wa_id"], "kind": "partner", "detail": {"field": "priceListAt", "from": "", "to": today}, "by": "claude"}], extra={"Prefer": "return=minimal"})
    print(f"  ✓ {c['wa_id']}"); time.sleep(1.5)
print(f"sent {ok} · failed {fail}")
