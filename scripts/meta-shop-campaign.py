#!/usr/bin/env python3
"""Website-sales campaign for the SVC-10KVA (INV) (Raheel, 2026-12-05).

Raheel: "Build a campaign for this — reuse the reel + statics — create a new static: inverter trip ho
ya kharaab honey sey pehlay yeh lagwayain (fear based) — drive this campaign — optimize for KLI +
Punjab/KPK = critical. Keep broad so optimize accordingly."

Decisions:
- Destination = the product page (website shop), NOT click-to-WhatsApp: this campaign tests the
  website funnel (add to cart → checkout → bank transfer → receipt on WhatsApp). Deliberate exception
  to the "every paid placement is CTWA" rule, at Raheel's request.
- Objective Sales, optimised for the Pixel's AddToCart (new events, so Purchase has no volume yet;
  move up to AddPaymentInfo / Purchase once there are ~25+ a week).
- Where: Karachi + Islamabad + Punjab + KPK (covers "KHI" and "Karachi-Lahore-Islamabad"). Broad:
  no interests, Advantage+ audience, Advantage+ placements, 18–65.
- Budget AED 25/day (installer CTWA runs AED 11.10 → AED 36.10 total, under the AED 50 cap).
- No price in creative or text (ad rule). Every link carries utm_* so visits and orders tie back.

  python3 scripts/meta-shop-campaign.py upload   # the new fear static (others reuse installer media)
  python3 scripts/meta-shop-campaign.py build    # campaign, ad set, 7 ads — ALL PAUSED
  python3 scripts/meta-shop-campaign.py status
  python3 scripts/meta-shop-campaign.py activate
  python3 scripts/meta-shop-campaign.py pause
State: .data/shop-campaign.json (gitignored).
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
PIXEL = "1012908876950112"
BUDGET = 2890  # AED 28.90/day (2026-12-05 21:50: Raheel "increase spend tomorrow to 40 AED" = total with installers' 11.10)
STATE = ROOT / ".data" / "shop-campaign.json"
INSTALLER = ROOT / ".data" / "installer-ctwa.json"
CR = ROOT / "creatives"
URL = "https://voltecappliances.com/products/vt-svc-10k-inv"
HEADLINE = "Inverter ko high voltage se bachayein"
DESC = "SVC-10KVA (INV) · order online · delivery poore Pakistan"
END = ("✓ 6 kW tak ke hybrid aur on-grid inverters\n✓ 1 saal warranty · Trusted since 1995\n"
       "✓ Website par order karein, bank transfer, delivery poore Pakistan\nAbhi order karein 👇")

ADS = [
    {"key": "fear", "name": "#6 Fear: trip ya kharaab se pehlay", "img": CR / "out/solar/render6-fear.png",
     "msg": "Grid 280V gaya, inverter trip. Agli dafa board bhi jal sakta hai, aur naya inverter lakhon ka padta hai.\n"
            "Voltec SVC-10KVA (INV) grid aur inverter ke beech lagta hai aur 300V tak voltage ko 220V par rakhta hai.\n" + END},
    {"key": "reel", "name": "Reel: live test", "video": True,
     "msg": "Grid voltage high ho to hybrid inverter trip ho jata hai, aur bar bar trip inverter ko kharaab karta hai.\n"
            "Live test: input 109V se 282V tak, output 219V–228V. Lahore ka real install: grid 267V, inverter ko 223V.\n" + END},
    {"key": "r2", "name": "#2 Baghair / saath", "img": CR / "out/solar/render2-without-with.png",
     "msg": "Grid par 280V ho to inverter trip ho jata hai.\nVoltec stabilizer ke saath inverter ko 220V milta hai, aur woh chalta rehta hai.\n" + END},
    {"key": "r1", "name": "#1 Idhar lagta hai", "img": CR / "out/solar/render1-where.png",
     "msg": "Voltage high ya low ho to hybrid inverter trip ho jata hai.\nStabilizer grid aur inverter ke beech lagta hai. Inverter ko steady 220V milta hai.\n" + END},
    {"key": "r3", "name": "#3 Andar ka system", "img": CR / "out/solar/render3-inside.png",
     "msg": "Voltage upar neeche ho, output 220V rehta hai. Kaise? Andar: control board, servo motor aur carbon brush, booster transformer.\n" + END},
    {"key": "r4", "name": "#4 Har tarah ke inverter", "img": CR / "out/solar/render4-size.png",
     "msg": "Har tarah ke inverter ke liye Voltec stabilizer.\nInverter 6 kW tak: SVC-10KVA (INV). Bara inverter? Website par baqi models dekhein.\n" + END},
    {"key": "r5", "name": "#5 Real install", "img": CR / "out/solar/render5-real.png",
     "msg": "Lahore ka real install. Grid par 267V tha.\nVoltec SVC-10KVA ke baad hybrid inverter ko 223V mila.\n" + END},
]


def api(path, method="GET", files=None, **params):
    a = ["curl", "-s", "--max-time", "600"] + (["-X", "POST"] if method == "POST" else ["-G"])
    a += [f"https://graph.facebook.com/{V}/{path}"]
    params.update(access_token=T, appsecret_proof=PROOF)
    if files:
        for k, p in files.items(): a += ["-F", f"{k}=@{p}"]
        for k, v in params.items(): a += ["--form-string", f"{k}={v}"]
    else:
        for k, v in params.items(): a += ["--data-urlencode", f"{k}={v}"]
    out = subprocess.run(a, capture_output=True, text=True).stdout
    try: return json.loads(out or "{}")
    except Exception: return {"raw": out[:300]}


def die(m, o): raise SystemExit(f"✗ {m}: {json.dumps(o)[:700]}")
def load(): return json.loads(STATE.read_text()) if STATE.exists() else {}
def save(s): STATE.write_text(json.dumps(s, indent=1))
def link(key): return f"{URL}?utm_source=meta&utm_medium=paid&utm_campaign=svc10inv-shop&utm_content={key}"


def cmd_upload():
    st = load(); st.setdefault("media", {})
    inst = json.loads(INSTALLER.read_text())["media"]
    for k in ["r1", "r2", "r3", "r4", "r5"]: st["media"][k] = inst[k]
    st["media"]["reel"] = inst["reel"]
    if "fear" not in st["media"]:
        png = CR / "out/solar/render6-fear.png"
        jpg = png.with_suffix(".ad.jpg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(png), "-vf", "scale=1080:-1", "-q:v", "2", str(jpg)], check=True)
        r = api(f"{ACT}/adimages", "POST", files={"filename": jpg})
        imgs = r.get("images") or {}
        if not imgs: die("upload failed", r)
        st["media"]["fear"] = {"hash": next(iter(imgs.values()))["hash"]}
    save(st); print(json.dumps(st["media"], indent=1))


def story(a, m):
    cta = {"type": "SHOP_NOW", "value": {"link": link(a["key"])}}
    if a.get("video"):
        return {"page_id": PAGE, "video_data": {"video_id": m["video_id"], "image_hash": m["thumb"], "title": HEADLINE,
                "message": a["msg"], "link_description": DESC, "call_to_action": cta}}
    return {"page_id": PAGE, "link_data": {"image_hash": m["hash"], "name": HEADLINE, "description": DESC, "message": a["msg"],
            "link": link(a["key"]), "call_to_action": cta}}


def targeting():
    return {"geo_locations": {"regions": [{"key": "2939"}, {"key": "2938"}, {"key": "2943"}],   # Punjab · KPK · Islamabad
                              "cities": [{"key": "1800796", "radius": 40, "distance_unit": "kilometer"}],  # Karachi
                              "location_types": ["home", "recent"]},
            "age_min": 18, "age_max": 65,
            "targeting_automation": {"advantage_audience": 1},
            # 2026-12-05: Audience Network took 96% of spend (77 of 85 clicks, junk carts) → FB + IG only.
            "publisher_platforms": ["facebook", "instagram"],
            "facebook_positions": ["feed", "facebook_reels", "story"],
            "instagram_positions": ["stream", "story", "reels"]}


def cmd_build():
    st = load()
    if not st.get("media", {}).get("fear"): die("run upload first", st)
    if not st.get("campaign"):
        c = api(f"{ACT}/campaigns", "POST", name="Voltec - SVC-10KVA (INV) website sales · KHI/ISB + Punjab/KPK (Dec 2026)",
                objective="OUTCOME_SALES", status="PAUSED", special_ad_categories="[]", buying_type="AUCTION",
                is_adset_budget_sharing_enabled="false")
        if not c.get("id"): die("campaign failed", c)
        st["campaign"] = c["id"]; save(st); print("  campaign", c["id"])
    if not st.get("adset"):
        s = api(f"{ACT}/adsets", "POST", name="Broad · Karachi + ISB + Punjab + KPK · AddToCart", campaign_id=st["campaign"],
                status="PAUSED", daily_budget=BUDGET, bid_strategy="LOWEST_COST_WITHOUT_CAP",
                optimization_goal="OFFSITE_CONVERSIONS", billing_event="IMPRESSIONS",
                promoted_object=json.dumps({"pixel_id": PIXEL, "custom_event_type": "ADD_TO_CART"}),
                targeting=json.dumps(targeting()), dsa_beneficiary="Voltec Appliances", dsa_payor="Voltec Appliances")
        if not s.get("id"): die("ad set failed", s)
        st["adset"] = s["id"]; save(st); print("  ad set", s["id"])
    st.setdefault("ads", {})
    for a in ADS:
        if st["ads"].get(a["key"]): continue
        spec = dict(name=f"Shop · {a['name']}", object_story_spec=json.dumps(story(a, st["media"][a["key"]])),
                    degrees_of_freedom_spec=json.dumps({"creative_features_spec": {"standard_enhancements": {"enroll_status": "OPT_OUT"}}}))
        cr = api(f"{ACT}/adcreatives", "POST", **spec)
        if not cr.get("id"):
            spec.pop("degrees_of_freedom_spec"); cr = api(f"{ACT}/adcreatives", "POST", **spec)
        if not cr.get("id"): die(f"creative failed: {a['key']}", cr)
        ad = api(f"{ACT}/ads", "POST", name=f"Shop · {a['name']}", adset_id=st["adset"],
                 creative=json.dumps({"creative_id": cr["id"]}), status="PAUSED",
                 tracking_specs=json.dumps([{"action.type": ["offsite_conversion"], "fb_pixel": [PIXEL]}]))
        if not ad.get("id"): die(f"ad failed: {a['key']}", ad)
        st["ads"][a["key"]] = {"creative": cr["id"], "ad": ad["id"]}; save(st)
        print(f"  ad {a['key']}: {ad['id']} (creative {cr['id']})"); time.sleep(2)
    cmd_status()


def cmd_status():
    st = load()
    for k, i in [("campaign", st.get("campaign")), ("adset", st.get("adset"))]:
        if i: print(k, api(i, fields="name,status,effective_status,daily_budget"))
    for k, v in (st.get("ads") or {}).items():
        print(" ", k, api(v["ad"], fields="name,status,effective_status,issues_info,ad_review_feedback"))


def setall(status):
    st = load()
    for i in [st["campaign"], st["adset"]] + [v["ad"] for v in st["ads"].values()]:
        r = api(i, "POST", status=status)
        if not r.get("success"): die(f"{status} failed on {i}", r)
    print("  all", status); cmd_status()


if __name__ == "__main__":
    {"upload": cmd_upload, "build": cmd_build, "status": cmd_status,
     "activate": lambda: setall("ACTIVE"), "pause": lambda: setall("PAUSED")}[sys.argv[1] if len(sys.argv) > 1 else "status"]()
