#!/usr/bin/env python3
"""Boost the 50 kVA 3-phase SJW servo post as a click-to-WhatsApp ad (2026-10-20).

Raheel: "boost this please" on Page post 1879349048754625_1627056076101208.
Built via the API instead of the Boost screen so the audience can be an AND
(industrial interests AND runs a business) — the Boost UI only ORs interests.

- The post is promoted as-is (object_story_id) so likes/comments accrue on it,
  inside a CONVERSATIONS + destination_type=WHATSAPP ad set (standing rule: no
  POST_ENGAGEMENT boosts). The post carries a WhatsApp button already.
- ⚠️ The post shows a price. That is a deliberate one-off exception Raheel chose
  on 2026-10-20 — the no-price rule for ad creative otherwise stands.
- AED 10/day, 7 days (end_time is set at activation), Mon-Sat 09:00-21:00
  viewer-local, men 28-60, Facebook only.

  python3 scripts/meta-svc50k-boost.py estimate   # read-only reach check
  python3 scripts/meta-svc50k-boost.py build      # campaign + ad set + ad, PAUSED
  python3 scripts/meta-svc50k-boost.py activate   # sets end_time = now + 7 days, goes live
  python3 scripts/meta-svc50k-boost.py status
"""
import json, os, pathlib, subprocess, hmac, hashlib, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
for line in (ROOT / ".env.local").read_text().splitlines():
    line = line.strip()
    if line and "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1); os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
T = (os.environ.get("META_SYSTEM_TOKEN") or os.environ["META_ADS_TOKEN"]); SEC = os.environ["META_APP_SECRET"]
V = "v25.0"
PROOF = hmac.new(SEC.encode(), T.encode(), hashlib.sha256).hexdigest()

ACT = "act_643241794546739"
PAGE = "1879349048754625"
POST = "1879349048754625_1627056076101208"
STATE = ROOT / ".data" / "svc50k-boost.json"
BUDGET = 1000          # minor units = AED 10.00/day
CREATE_BUDGET = 1150   # Meta's ad-set CREATE floor is > AED 11.07
DAYS = 7

# Lahore · Faisalabad · Karachi · Gujranwala · Sialkot — 50km, industrial estates
# sit outside the city lines.
# + Multan · Rawalpindi · Peshawar (Raheel, 2026-10-22)
CITIES = [1807162, 1784775, 1800796, 1792796, 1827865, 1814658, 1822222, 1818989]
RADIUS = 50

INTERESTS = [   # all topic "Business and industry" (checked for meta-svc60-ctwa.py)
    ("6003698591713", "Industrial engineering"),
    ("6003071898429", "Machining"),
    ("6003326561843", "Electrical engineering"),
    ("6003374398954", "Manufacturing"),
    ("6003012400881", "Factory"),
]
OWNER = [
    ("6002714898572", "Small business owners"),
    ("6020530281783", "Business page admins"),
    ("6020530250383", "Retail page admins"),
    ("6377178995383", "Shops admins"),
    ("6273196847983", "New Active Business <12mo"),
]

TARGETING = {
    "geo_locations": {
        "cities": [{"key": str(k), "radius": RADIUS, "distance_unit": "kilometer"} for k in CITIES],
        "location_types": ["home", "recent"],
    },
    "age_min": 28, "age_max": 60, "genders": [1],
    # Two flexible_spec blocks = AND between them (interest AND owner behaviour).
    # Owner AND-gate dropped 2026-10-22 (→ 4.3-5.1M), then RESTORED the same day:
    # Raheel's target was ~500K, and 8 cities AND owner = 446-524K. The gate keeps
    # out people who'd never buy a 3-phase unit.
    "flexible_spec": [
        {"interests": [{"id": i, "name": n} for i, n in INTERESTS]},
        {"behaviors": [{"id": i, "name": n} for i, n in OWNER]},
    ],
    "targeting_automation": {"advantage_audience": 0},
    "publisher_platforms": ["facebook"],
    "facebook_positions": ["feed", "facebook_reels"],
}
# Mon-Sat (0 = Sunday), 09:00-21:00 viewer-local.
SCHEDULE = [{"days": [1, 2, 3, 4, 5, 6], "start_minute": 540, "end_minute": 1260,
             "timezone_type": "USER"}]


def api(path, method="GET", **p):
    a = ["curl", "-s", "--max-time", "120"] + (["-X", "POST"] if method == "POST" else ["-G"])
    a += [f"https://graph.facebook.com/{V}/{path}"]
    p.update(access_token=T, appsecret_proof=PROOF)
    for k, v in p.items():
        a += ["--data-urlencode", f"{k}={v}"]
    out = subprocess.run(a, capture_output=True, text=True).stdout
    try: return json.loads(out or "{}")
    except Exception: return {"raw": out[:400]}


def die(msg, obj=None): raise SystemExit(f"✗ {msg}" + (f": {json.dumps(obj)[:500]}" if obj else ""))
def load(): return json.loads(STATE.read_text()) if STATE.exists() else {}
def save(s): STATE.parent.mkdir(exist_ok=True); STATE.write_text(json.dumps(s, indent=2))


def estimate():
    # delivery_estimate intermittently returns a bogus 1,000-1,000 — retry past it.
    for _ in range(4):
        r = api(f"{ACT}/delivery_estimate", optimization_goal="CONVERSATIONS",
                targeting_spec=json.dumps(TARGETING))
        d = (r.get("data") or [{}])[0]
        lo, hi = d.get("estimate_mau_lower_bound"), d.get("estimate_mau_upper_bound")
        if lo and lo > 1000:
            print(f"  reach {lo:,}-{hi:,} MAU"); return
        time.sleep(3)
    print(f"  reach estimate unavailable: {json.dumps(r)[:300]}")


def build():
    st = load()
    if st.get("ad"): die(f"already built ({st['campaign']}) — use status/activate")
    estimate()
    camp = {"id": st["campaign"]} if st.get("campaign") else api(f"{ACT}/campaigns", "POST",
               name="Voltec - SVC 50kVA 3-Phase post boost (CTWA, 7d)",
               objective="OUTCOME_ENGAGEMENT", status="PAUSED",
               special_ad_categories="[]", buying_type="AUCTION",
               is_adset_budget_sharing_enabled="false")
    if not camp.get("id"): die("campaign create failed", camp)
    st["campaign"] = camp["id"]; save(st)
    s = api(f"{ACT}/adsets", "POST", name="SVC50k post · industrial AND owner · 5 cities",
            campaign_id=camp["id"], status="PAUSED", daily_budget=CREATE_BUDGET,
            bid_strategy="LOWEST_COST_WITHOUT_CAP", optimization_goal="CONVERSATIONS",
            billing_event="IMPRESSIONS", destination_type="WHATSAPP",
            promoted_object=json.dumps({"page_id": PAGE}),
            adset_schedule=json.dumps(SCHEDULE), targeting=json.dumps(TARGETING),
            dsa_beneficiary="Voltec Appliances", dsa_payor="Voltec Appliances")
    if not s.get("id"): die(f"ad set failed (campaign {camp['id']} left PAUSED)", s)
    st["adset"] = s["id"]; save(st)
    # Create floor is > AED 11.07, but an existing ad set can be edited down to 9.23.
    r = api(s["id"], "POST", daily_budget=BUDGET,
            dsa_beneficiary="Voltec Appliances", dsa_payor="Voltec Appliances")
    if not r.get("success"): print(f"  ⚠ budget trim to {BUDGET/100:.2f} failed, left at {CREATE_BUDGET/100:.2f}: {r}")
    cre = api(f"{ACT}/adcreatives", "POST", name="SVC50k post boost creative",
              object_story_id=POST)
    if not cre.get("id"): die("post creative failed", cre)
    ad = api(f"{ACT}/ads", "POST", name="SVC50k post boost (CTWA)", adset_id=s["id"],
             creative=json.dumps({"creative_id": cre["id"]}), status="PAUSED")
    if not ad.get("id"): die("ad failed", ad)
    st.update(creative=cre["id"], ad=ad["id"]); save(st)
    print(f"  campaign {camp['id']}\n  ad set   {s['id']}\n  creative {cre['id']}\n  ad       {ad['id']}")
    print("PREPARED + PAUSED. Nothing is spending.")


def activate():
    st = load()
    if not st.get("ad"): die("nothing built yet — run `build`")
    end = int(time.time()) + DAYS * 86400
    r = api(st["adset"], "POST", end_time=str(end),
            dsa_beneficiary="Voltec Appliances", dsa_payor="Voltec Appliances")
    print(f"  end_time {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime(end))} {'ok' if r.get('success') else r}")
    for lvl, oid in (("ad", st["ad"]), ("adset", st["adset"]), ("campaign", st["campaign"])):
        r = api(oid, "POST", status="ACTIVE")
        print(f"  {lvl:9} {oid} {'ok' if r.get('success') else r}")
    status()


def update():
    st = load()
    estimate()
    r = api(st["adset"], "POST", targeting=json.dumps(TARGETING),
            dsa_beneficiary="Voltec Appliances", dsa_payor="Voltec Appliances")
    print(f"  targeting update {'ok' if r.get('success') else r}")


# Pain-first ads (Raheel, 2026-10-22: "target pain through our facebook ads").
# Buyers here already know what a stabilizer is — the hook is the moment of pain
# (machine burnt, low-voltage trips) or protecting new equipment, then the product.
# NO price in these (standing rule; the organic post's price is a one-off exception).
SPECS = (
    "✅ Per phase 150V–260V input → 220V stable output\n"
    "✅ 3-phase 260V–450V input → 385V output\n"
    "✅ Over/under voltage + phase failure protection\n"
    "✅ Digital volt/amp meter · bypass\n"
    "✅ 1 saal coil warranty\n\n"
    "Factory, cold storage, hospital aur plaza ke liye.\n"
    "Rate aur stock ke liye WhatsApp karein 👇"
)
PAIN = [
    {"key": "burnt", "img": "svc50k-1.jpg",
     "name": "Voltage se machine jal gayi?",
     "desc": "Voltec 50kVA 3-Phase Servo Stabilizer",
     "msg": "Voltage ki wajah se motor ya machine jal gayi?\n"
            "Repair ka kharcha aur band production — dono ka nuqsaan.\n\n"
            "Voltec SJW 50kVA 3-Phase Servo Stabilizer:\n" + SPECS},
    {"key": "trips", "img": "svc50k-2.jpg",
     "name": "Low voltage? Machine band nahi hogi",
     "desc": "Voltec 50kVA 3-Phase Servo Stabilizer",
     "msg": "Low voltage par machine band ho jati hai? Inverter baar baar trip?\n"
            "Voltage 150V tak gire, phir bhi har phase par 220V stable.\n\n"
            "Voltec SJW 50kVA 3-Phase Servo Stabilizer:\n" + SPECS},
    {"key": "newmachine", "img": "svc50k-1.jpg",
     "name": "Nayi machine ko pehle din se bachayein",
     "desc": "Voltec 50kVA 3-Phase Servo Stabilizer",
     "msg": "Nayi machine li hai? Lakhon ki investment ko voltage se mehfooz karein.\n"
            "Ek jhatka hi kaafi hai — pehle din se protection lagayein.\n\n"
            "Voltec SJW 50kVA 3-Phase Servo Stabilizer:\n" + SPECS},
]
ASSETS = ROOT / "creatives" / "assets" / "svc50k"


def upload_image(path):
    a = ["curl", "-s", "-X", "POST", f"https://graph.facebook.com/{V}/{ACT}/adimages",
         "-F", f"filename=@{path}", "-F", f"access_token={T}", "-F", f"appsecret_proof={PROOF}"]
    r = json.loads(subprocess.run(a, capture_output=True, text=True).stdout or "{}")
    imgs = r.get("images") or {}
    if not imgs: die(f"image upload failed for {path.name}", r)
    return next(iter(imgs.values()))["hash"]


def pain():
    """Add the 3 pain-first image ads to the live ad set (same budget, Meta splits it)."""
    st = load()
    if not st.get("adset"): die("build first")
    st.setdefault("pain", {})
    hashes = {}
    for v in PAIN:
        if v["key"] in st["pain"]: print(f"  skip {v['key']} (exists)"); continue
        if v["img"] not in hashes: hashes[v["img"]] = upload_image(ASSETS / v["img"])
        story = {"page_id": PAGE, "link_data": {
            "image_hash": hashes[v["img"]], "message": v["msg"], "name": v["name"],
            "description": v["desc"], "link": "https://api.whatsapp.com/send",
            "call_to_action": {"type": "WHATSAPP_MESSAGE", "value": {"app_destination": "WHATSAPP"}}}}
        cre = api(f"{ACT}/adcreatives", "POST", name=f"SVC50k pain · {v['key']}",
                  object_story_spec=json.dumps(story))
        if not cre.get("id"): die(f"creative failed for {v['key']}", cre)
        ad = api(f"{ACT}/ads", "POST", name=f"SVC50k pain · {v['key']}", adset_id=st["adset"],
                 creative=json.dumps({"creative_id": cre["id"]}), status="ACTIVE")
        if not ad.get("id"): die(f"ad failed for {v['key']}", ad)
        st["pain"][v["key"]] = {"ad": ad["id"], "creative": cre["id"]}; save(st)
        c = api(cre["id"], fields="call_to_action_type,object_story_spec")
        cta = (((c.get("object_story_spec") or {}).get("link_data") or {}).get("call_to_action") or {})
        print(f"  ad {ad['id']}  {v['key']}  cta={cta.get('type')}/{(cta.get('value') or {}).get('app_destination')}")


def status():
    st = load()
    if not st.get("campaign"): print("nothing built"); return
    for lvl in ("campaign", "adset", "ad"):
        r = api(st[lvl], fields="name,status,effective_status")
        print(f"  {lvl:9} {st[lvl]} {r.get('status')} / {r.get('effective_status')}")
    c = api(st["creative"], fields="object_story_spec,call_to_action_type,effective_object_story_id")
    print(f"  creative cta={c.get('call_to_action_type')} story={c.get('effective_object_story_id')}")


if __name__ == "__main__":
    {"estimate": estimate, "build": build, "activate": activate, "update": update, "pain": pain, "status": status}.get(
        (sys.argv[1:] or ["status"])[0], status)()
