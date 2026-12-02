#!/usr/bin/env python3
"""SVC 10kVA trade push (wholesalers, solar installers, electrical services, importers) — AED 30/day, all click-to-WhatsApp.

Raheel, 2026-10-01: "boost 10kva svc + ideally we need to target wholesaler in
karachi/punjab (where massive servo motor market is....) - 30 aed".

Two ad sets with their OWN budgets (ABO), so Meta can't starve the precise one:
  wholesalers  AED 11.50  Places CAs + 2 LALs — 3,424 businesses from the Oct
                          Google-Places sweeps (13 cities) + 4 older Places lists: stabilizer shops, electrical
                          wholesale / services / contractors, solar installers,
                          traders, importers. No interests on top —
                          custom_audiences INTERSECTS flexible_spec.
  trade        AED 18.50  trader + importer + electrical + solar interests AND
                          "runs a business" behaviours (643-757K).
Why the harvest gets its own money: on cells, both ad-attributed sales came from a
Places-harvested business audience while CBO had starved it to ~AED 0.02/day.

Geo = Punjab + Sindh + KPK + Islamabad regions. Male, Facebook feed + reels only (Stories
returned almost nothing on SVC in Aug), Mon-Sat 07:00-24:00 viewer-local — the
same rules the 30kVA launch runs on. NO price in any creative.

  python3 scripts/meta-svc10-wholesale.py estimate
  python3 scripts/meta-svc10-wholesale.py build      # everything PAUSED
  python3 scripts/meta-svc10-wholesale.py activate   # ad -> adset -> campaign
  python3 scripts/meta-svc10-wholesale.py status
"""
import json, os, pathlib, subprocess, hmac, hashlib, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
for line in (ROOT / ".env.local").read_text().splitlines():
    line = line.strip()
    if line and "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1); os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
T = (os.environ.get("META_SYSTEM_TOKEN") or os.environ["META_ADS_TOKEN"]); SEC = os.environ["META_APP_SECRET"]
V = os.environ.get("META_GRAPH_VERSION", "v21.0")
PROOF = hmac.new(SEC.encode(), T.encode(), hashlib.sha256).hexdigest()

ACT = "act_643241794546739"
PAGE = "1879349048754625"
STATE = ROOT / ".data" / "svc10-wholesale.json"     # gitignored
VIDEO = ROOT / "creatives" / "video" / "svc10-ad-sweep-4x5.mp4"   # 26s, 109V→249V in
THUMB = ROOT / "creatives" / "video" / "thumb-svc10-sweep.jpg"    # 4.5s: 123V in / 221V out
IMAGE = ROOT / "public" / "assets" / "svc" / "svc10-feature.webp"  # the 10kVA campaign creative
# 2026-10-01 (later): Raheel narrowed to 7 cities and widened WHO — "solar
# installers, electric services providers, traders in karachi, even importers".
# The CA below is the second, wider Places sweep (1,909 businesses: electrical
# wholesale/services/contractors, solar installers, traders, importers, stabilizer
# shops).
WHOLESALE_CA = "120249769567530617"
WHOLESALE_CA_EXTRA = "120249769912090617"   # +1,109: Rawalpindi, Peshawar, Gujrat, Sargodha, Bahawalpur, RYK
# Geo was broadened first (Raheel: "instead of using looklikes, you can even broaden the
# locations"); real harvested business lists:
OLDER_PLACES_CAS = [
    "120249769466180617",   # stabilizer/electrical wholesalers, first sweep (542)
    "120248864622270617",   # Places prospects — battery/solar/UPS shops PJ+GB (516)
    "120248832291210617",   # Punjab lithium trade — Places sweep Aug (396)
    "120248990689140617",   # battery pack assemblers, Places (779)
]
# Lookalikes BACK ON alongside the real lists (Raheel, 2026-10-01 later: "can't we have
# lookalikes + additional audience? I want us to push on the pedal and find core
# suppliers"). Custom audiences are OR'd, so LALs add reach on top of the lists.
# Both seeded from Google-Places business lists; the Places-prospects one is the
# audience behind both ad-attributed cell sales.
LOOKALIKES = [
    "120248864622770617",   # LAL 1% Places prospects (585-688K)
    "120249033986980617",   # LAL 1% battery manufacturers (595-700K)
    # "120249769852370617", # LAL 1% SVC10 trade CA — still building at 2026-10-01; add when ready
]
SUPPLIER_CA = "120249769952650617"   # +406 supply-side: stabilizer manufacturers/distributors, electrical distributors (13 cities)
AUDIENCES = [WHOLESALE_CA, WHOLESALE_CA_EXTRA, SUPPLIER_CA] + OLDER_PLACES_CAS + LOOKALIKES

# Geo widened 2026-10-01 from the 7 focus cities (Lahore, Karachi, Gujranwala,
# Faisalabad, Sialkot, Multan, Hyderabad) to the four regions that hold every big
# trade market: Punjab · Sindh · KPK · Islamabad (ICT is NOT inside Punjab).
# Nationwide adds only ~2% more (Balochistan/GB/AJK).
GEO = {
    "regions": [{"key": k} for k in ("2939", "2940", "2938", "2943")],
    "location_types": ["home", "recent"],
}
BASE = {
    "geo_locations": GEO,
    "genders": [1],
    "targeting_automation": {"advantage_audience": 0},
    "publisher_platforms": ["facebook"],
    "facebook_positions": ["feed", "facebook_reels"],
}
TARGET_WHOLESALERS = {**BASE, "age_min": 22, "age_max": 62,
                      "custom_audiences": [{"id": c} for c in AUDIENCES]}
# All topic-checked 2026-10-01 = "Business and industry". Deliberately NOT used,
# all filed under Hobbies and activities (the DIY pull that hurt cells):
# Wholesale 6003107626192, Photovoltaics 6003775814878, Photovoltaic system
# 6003180348302, Electrical wiring 6003186691855. Meta has no electrician /
# electrical-contractor interest — those come in via the Places CA instead.
TRADE = [
    # traders / wholesale
    ("6007434253032", "Wholesale and Retail (constituency)"),
    ("6004160504106", "Cash and carry (wholesale)"),
    ("6003227113338", "Hardware store"),
    # importers
    ("6004037870609", "Import"),
    ("6003325774888", "International trade"),
    # electrical services
    ("6003326561843", "Electrical engineering"),
    # solar installers
    ("6003437140731", "Solar energy"),
    ("6003359513787", "Solar panel"),
    ("6003254673882", "Renewable energy"),
]
OWNER = [
    ("6002714898572", "Small business owners"),
    ("6020530281783", "Business page admins"),
    ("6020530250383", "Retail page admins"),
    ("6377178995383", "Shops admins"),
]
TARGET_TRADE = {**BASE, "age_min": 22, "age_max": 60, "flexible_spec": [
    {"interests": [{"id": i, "name": n} for i, n in TRADE]},
    {"behaviors": [{"id": i, "name": n} for i, n in OWNER]},
]}

ADSETS = [
    {"key": "wholesalers", "name": "SVC10 · Places businesses + LALs · PJ+SD+KPK+ICT",
     "budget": "1150", "targeting": TARGET_WHOLESALERS},
    {"key": "trade", "name": "SVC10 · trade+solar+import interests AND owners · PJ+SD+KPK+ICT",
     "budget": "1850", "targeting": TARGET_TRADE},
]
SCHEDULE = [{"days": [1, 2, 3, 4, 5, 6], "start_minute": 420, "end_minute": 1440,
             "timezone_type": "USER"}]

PRIMARY = (
    "Voltec SVC-10KVA Servo Stabilizer — Single Phase\n"
    "Dealers, traders aur solar installers ke liye.\n\n"
    "✅ Input 100V – 280V (range order par choose karein)\n"
    "✅ Output 220V ±1%\n"
    "✅ 100% copper\n"
    "✅ Imported servo motor stabilizer\n"
    "✅ Stock ready — poore Pakistan delivery (charges alag)\n\n"
    "Dealer / bulk rate WhatsApp par. Quantity aur sheher likh kar bhejein 👇"
)
CREATIVES = [
    {"key": "video", "name": "SVC10 wholesale · input-sweep video",
     "headline": "SVC-10KVA — Dealer Rate WhatsApp Par", "desc": "Imported servo · Since 1995"},
    {"key": "image", "name": "SVC10 wholesale · campaign creative",
     "headline": "SVC-10KVA — Dealer Rate WhatsApp Par", "desc": "Imported servo · Since 1995"},
]
CTA = {"type": "WHATSAPP_MESSAGE",
       "value": {"app_destination": "WHATSAPP", "link": "https://api.whatsapp.com/send"}}


def api(path, method="GET", **p):
    a = ["curl", "-s", "--max-time", "120"] + (["-X", "POST"] if method == "POST" else ["-G"])
    a += [f"https://graph.facebook.com/{V}/{path}"]
    p.update(access_token=T, appsecret_proof=PROOF)
    for k, v in p.items():
        a += ["--data-urlencode", f"{k}={v}"]
    out = subprocess.run(a, capture_output=True, text=True).stdout
    try: return json.loads(out or "{}")
    except Exception: return {"raw": out[:400]}


def multipart(path, fields, timeout="600"):
    a = ["curl", "-s", "--max-time", timeout, "-X", "POST", f"https://graph.facebook.com/{V}/{path}"]
    for k, v in {**fields, "access_token": T, "appsecret_proof": PROOF}.items():
        a += ["-F", f"{k}={v}"]
    out = subprocess.run(a, capture_output=True, text=True).stdout
    try: return json.loads(out or "{}")
    except Exception: return {"raw": out[:400]}


def die(msg, obj=None): raise SystemExit(f"✗ {msg}" + (f": {json.dumps(obj)[:500]}" if obj else ""))
def load(): return json.loads(STATE.read_text()) if STATE.exists() else {}
def save(s): STATE.parent.mkdir(parents=True, exist_ok=True); STATE.write_text(json.dumps(s, indent=1))


def image_hash(path):
    if path.suffix == ".webp":     # adimages wants jpg/png
        jpg = ROOT / ".data" / (path.stem + ".jpg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-q:v", "2", str(jpg)], check=True)
        path = jpg
    r = multipart(f"{ACT}/adimages", {"filename": f"@{path}"}, "180")
    imgs = r.get("images") or {}
    if not imgs: die(f"adimage upload failed for {path.name}", r)
    return list(imgs.values())[0]["hash"]


def estimate():
    for s in ADSETS:
        d = {}
        for _ in range(4):
            r = api(f"{ACT}/delivery_estimate", optimization_goal="CONVERSATIONS",
                    targeting_spec=json.dumps(s["targeting"]))
            d = (r.get("data") or [{}])[0]
            # delivery_estimate intermittently returns a bogus 1,000-1,000 — retry it.
            if d.get("estimate_mau_lower_bound", 0) > 1000 or not r.get("data"): break
            time.sleep(4)
        print(f"  {s['key']:12} AED {int(s['budget'])/100:5.2f}/day  MAU "
              f"{d.get('estimate_mau_lower_bound', 0):,} - {d.get('estimate_mau_upper_bound', 0):,}"
              + ("" if d else f"  ({json.dumps(r)[:160]})"))
    print(f"  total AED {sum(int(s['budget']) for s in ADSETS)/100:.2f}/day")


def build():
    st = load()
    if st.get("campaign"): die(f"already built ({st['campaign']}) — use status/activate")
    print("-- reach --"); estimate()

    if not st.get("video"):
        print(f"  uploading {VIDEO.name} ({VIDEO.stat().st_size/1048576:.1f} MB)…")
        r = multipart(f"{ACT}/advideos", {"source": f"@{VIDEO}", "name": "SVC10 input sweep 4x5"})
        if not r.get("id"): die("video upload failed", r)
        st["video"] = r["id"]; save(st)
    for _ in range(40):
        s = api(st["video"], fields="status").get("status", {})
        if s.get("video_status") == "ready": break
        print(f"  video: {s.get('video_status')} …"); time.sleep(15)
    else: die("video still processing — re-run build")
    st.setdefault("thumb", image_hash(THUMB)); st.setdefault("image", image_hash(IMAGE)); save(st)

    camp = api(f"{ACT}/campaigns", "POST", name="Voltec - SVC 10kVA trade CTWA (7 cities, 30/day)",
               objective="OUTCOME_ENGAGEMENT", status="PAUSED", special_ad_categories="[]",
               buying_type="AUCTION", is_adset_budget_sharing_enabled="false")
    if not camp.get("id"): die("campaign create failed", camp)
    st["campaign"] = camp["id"]; st["adsets"] = {}; st["ads"] = {}; save(st)
    print(f"  campaign {camp['id']}")

    creatives = {}
    for c in CREATIVES:
        if c["key"] == "video":
            spec = {"page_id": PAGE, "video_data": {
                "video_id": st["video"], "image_hash": st["thumb"], "message": PRIMARY,
                "title": c["headline"], "link_description": c["desc"], "call_to_action": CTA}}
        else:
            spec = {"page_id": PAGE, "link_data": {
                "image_hash": st["image"], "message": PRIMARY, "name": c["headline"],
                "description": c["desc"], "link": "https://api.whatsapp.com/send",
                "call_to_action": CTA}}
        r = api(f"{ACT}/adcreatives", "POST", name=c["name"], object_story_spec=json.dumps(spec))
        if not r.get("id"): die(f"creative failed: {c['key']}", r)
        creatives[c["key"]] = r["id"]
    st["creatives"] = creatives; save(st)

    for s in ADSETS:
        r = api(f"{ACT}/adsets", "POST", name=s["name"], campaign_id=st["campaign"], status="PAUSED",
                daily_budget=s["budget"], bid_strategy="LOWEST_COST_WITHOUT_CAP",
                optimization_goal="CONVERSATIONS", billing_event="IMPRESSIONS",
                destination_type="WHATSAPP", promoted_object=json.dumps({"page_id": PAGE}),
                adset_schedule=json.dumps(SCHEDULE), targeting=json.dumps(s["targeting"]),
                dsa_beneficiary="Voltec Appliances", dsa_payor="Voltec Appliances")
        if not r.get("id"): die(f"ad set failed: {s['key']} (campaign left PAUSED)", r)
        st["adsets"][s["key"]] = r["id"]; save(st)
        print(f"  ad set {r['id']}  {s['name']}")
        for c in CREATIVES:
            ad = api(f"{ACT}/ads", "POST", name=f"{c['name']} · {s['key']}", adset_id=r["id"],
                     creative=json.dumps({"creative_id": creatives[c["key"]]}), status="PAUSED")
            if not ad.get("id"): die(f"ad failed: {s['key']}/{c['key']}", ad)
            st["ads"][f"{s['key']}/{c['key']}"] = ad["id"]; save(st)
            print(f"    ad {ad['id']}  {c['name']}")
    print("\nPREPARED + PAUSED. Nothing is spending yet.")


def update():
    """Push TARGETING + names + copy-independent settings onto the built ad sets.
    Restarts learning — cheap only while the ads are new."""
    st = load()
    for s_ in ADSETS:
        sid = st["adsets"][s_["key"]]
        r = api(sid, "POST", name=s_["name"], targeting=json.dumps(s_["targeting"]),
                dsa_beneficiary="Voltec Appliances", dsa_payor="Voltec Appliances")
        print(f"  {s_['key']:12} {sid} {'ok' if r.get('success') or r.get('id') else json.dumps(r)[:300]}")
    r = api(st["campaign"], "POST", name="Voltec - SVC 10kVA trade CTWA (PJ+SD+KPK+ICT, 30/day)")
    print(f"  campaign     {st['campaign']} {'ok' if r.get('success') else r}")


def activate():
    st = load()
    if not st.get("campaign"): die("nothing built yet")
    ids = [("ad", a) for a in st["ads"].values()] + [("adset", a) for a in st["adsets"].values()]
    ids += [("campaign", st["campaign"])]
    for lvl, oid in ids:
        r = api(oid, "POST", status="ACTIVE")
        print(f"  {lvl:9} {oid} {'ok' if r.get('success') or r.get('id') else r}")
    status()


def status():
    st = load()
    if not st.get("campaign"): print("nothing built"); return
    rows = [("campaign", st["campaign"])] + [(f"adset:{k}", v) for k, v in st["adsets"].items()]
    rows += [(f"ad:{k}", v) for k, v in st["ads"].items()]
    for lvl, oid in rows:
        f = "name,status,effective_status" + ("" if lvl.startswith("ad:") else ",daily_budget")
        v = api(oid, fields=f); b = int(v.get("daily_budget") or 0)
        print(f"  {lvl:22} {str(v.get('status')):<7} eff={str(v.get('effective_status')):<16}"
              f"{('AED %.2f/day' % (b/100)) if b else '':<15} {str(v.get('name'))[:50]}")


cmd = sys.argv[1] if len(sys.argv) > 1 else "estimate"
{"estimate": estimate, "build": build, "update": update, "activate": activate, "status": status}.get(cmd, lambda: print(__doc__))()
