#!/usr/bin/env python3
"""Click-to-WhatsApp campaign for EVE LF100LA cells (Raheel, 2026-12-14: "let's create an ad for EVE cells…
Plan a campaign → 20 AED per day").

Audience = what worked before (Nov 2026 cells ad set: AED 1.99 per 3+ message chat, best of all cells ad sets
since July): Punjab lithium-trade Places sweep + battery-pack-assembler Places list + LAL 1% PK battery
manufacturers, plus the 878 Lahore solar-installer list. Punjab + KPK + Islamabad (Karachi left out: Raheel,
Aug 2026, "several companies importing cells there"). DIY / sub-carton exclusion kept. FB feed + reels.
Every ad opens WhatsApp 0321 1644447, where the AI answers as Raheel. NO PRICE in any ad (standing rule).

  python3 scripts/meta-cells-dec14.py upload    # video + image to the ad account
  python3 scripts/meta-cells-dec14.py build     # campaign, ad set (AED 20.00), creatives, ads: ALL PAUSED
  python3 scripts/meta-cells-dec14.py status
  python3 scripts/meta-cells-dec14.py activate  # ONLY on Raheel's explicit go: campaign + ad set + ads ACTIVE
  python3 scripts/meta-cells-dec14.py pause
State: .data/cells-dec14.json (gitignored).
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
BUDGET = 2000          # AED 20.00/day (minor units)
STATE = ROOT / ".data" / "cells-dec14.json"
CR = ROOT / "creatives" / "cells-dec14"

HEADLINE = "EVE LF100LA Original Cell: har cell ki testing report"
# Raheel, 2026-12-14: "Send pre-built EVE cell message. End with kitnay cells chahiay?" No price (standing rule).
GREETING = ("Assalam o Alaikum! Main Raheel, Voltec.\n"           # Meta limit: 300 characters
            "Original EVE LF100LA 3.2V 100Ah, direct EVE factory se. Hum EVE ke authorized seller hain.\n"
            "✅ Har cell ki testing report\n"
            "✅ IR 0.3 mΩ se kam: Grade A+\n"
            "✅ Busbar + nut bolts saath\n"
            "✅ Bilty poore Pakistan mein\n"
            "Grade B ka kaam nahi karte.\n\n"
            "Kitnay cells chahiye?")
# Not "bhej…": it fires the fixed payment/delivery reply (INTENTS in lib/whatsapp-assistant-core.ts).
# "cell" / "chahiye" keep every tap with the AI.
OPTS = ["8 cells (1 carton)", "16 cells", "32 se zyada cells"]   # quantity taps → the AI quotes that tier at once
AUTO_ANSWER = "Ji zaroor, main abhi jawab deta hoon."   # must stay in AUTO_ECHO_TEXTS (lib/whatsapp-assistant.ts)

MSG = ("Original EVE LF100LA lithium cell, 3.2V 100Ah, Grade A.\n"
       "Direct EVE factory se. Hum EVE ke authorized seller hain.\n\n"
       "✅ Har cell ki apni testing report\n"
       "✅ IR 0.3 mΩ se kam: Grade A+ ki nishaani\n"
       "✅ QR scan karein: EVE Power, 100Ah\n"
       "✅ Pakistan ki garmi mein bhi takreeban 5,000 cycles\n"
       "✅ Copper busbar + nut bolts saath\n"
       "✅ Bilty poore Pakistan mein\n\n"
       "Is baar market mein bohut fake cells aaye hain, be careful. Hum Grade B ka kaam nahi karte.\n"
       "Hum sirf cells dete hain, tayyar battery pack nahi.\n\n"
       "Battery pack assemblers, dealers, battery factories aur solar installers: "
       "rate ke liye apni quantity aur sheher WhatsApp karein. 0321 1644447")

ADS = [
    {"key": "video", "name": "Cells · QR + report video", "video": CR / "video/eve-cells-ad-v2-9x16.mp4", "thumb": CR / "out/video-cover.jpg"},
    {"key": "static", "name": "Cells · report static", "img": CR / "out/static-v3.png"},
]

AUDIENCES = ["120248832291210617",   # Punjab lithium trade — Places sweep Aug 2026
             "120248990689140617",   # Battery pack assemblers ONLY (Places, no solar)
             "120249033986980617",   # LAL 1% battery manufacturers (PK)
             "120250692835440617"]   # 878 Lahore solar installers (hashed phones)
EXCLUDE = ["120248989052070617"]     # DIY & sub-carton buyers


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


def die(m, o): raise SystemExit(f"✗ {m}: {json.dumps(o)[:600]}")
def load(): return json.loads(STATE.read_text()) if STATE.exists() else {}
def save(s): STATE.write_text(json.dumps(s, indent=1))


def jpeg(png):
    out = png.with_suffix(".ad.jpg")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(png), "-q:v", "2", str(out)], check=True)
    return out


def img_hash(path):
    r = api(f"{ACT}/adimages", "POST", files={"filename": path})
    imgs = r.get("images") or {}
    if not imgs: die(f"image upload failed: {path.name}", r)
    return next(iter(imgs.values()))["hash"]


def cmd_upload():
    st = load(); st.setdefault("media", {})
    for a in ADS:
        m = st["media"].setdefault(a["key"], {})
        if "img" in a and not m.get("hash"):
            m["hash"] = img_hash(jpeg(a["img"])); print(f"  image {a['key']}: {m['hash']}")
        if "video" in a:
            if not m.get("thumb"): m["thumb"] = img_hash(a["thumb"]); print(f"  thumb: {m['thumb']}")
            if not m.get("video_id"):
                r = api(f"{ACT}/advideos", "POST", files={"source": a["video"]}, name="Voltec EVE cells ad v1 (Dec 2026)")
                if not r.get("id"): die("video upload failed", r)
                m["video_id"] = r["id"]; print(f"  video: {r['id']}")
        save(st)
    vid = st["media"]["video"]["video_id"]
    for _ in range(40):
        s = api(vid, fields="status").get("status", {}).get("video_status")
        print(f"  video {vid}: {s}")
        if s == "ready": break
        time.sleep(15)


def welcome():
    return {"type": "VISUAL_EDITOR", "version": 2, "landing_screen_type": "welcome_message", "media_type": "text",
            "user_edit": False, "surface": "visual_editor_new",
            "text_format": {"customer_action_type": "ice_breakers", "message": {
                "text": GREETING, "ice_breakers": [{"title": o, "response": AUTO_ANSWER} for o in OPTS], "quick_replies": []}}}


def story(a, m):
    cta = {"type": "WHATSAPP_MESSAGE", "value": {"app_destination": "WHATSAPP", "link": "https://api.whatsapp.com/send"}}
    if "video" in a:
        return {"page_id": PAGE, "video_data": {"video_id": m["video_id"], "image_hash": m["thumb"], "title": HEADLINE,
                "message": MSG, "call_to_action": cta, "page_welcome_message": json.dumps(welcome())}}
    return {"page_id": PAGE, "link_data": {"image_hash": m["hash"], "name": HEADLINE, "message": MSG,
            "link": "https://api.whatsapp.com/send", "call_to_action": cta, "page_welcome_message": json.dumps(welcome())}}


def targeting():
    return {"custom_audiences": [{"id": i} for i in AUDIENCES],
            "excluded_custom_audiences": [{"id": i} for i in EXCLUDE],
            "geo_locations": {"regions": [{"key": "2939"}, {"key": "2938"}, {"key": "2943"}],   # Punjab, KPK, Islamabad
                              "location_types": ["home", "recent"]},
            "age_min": 22, "age_max": 60,
            "targeting_automation": {"advantage_audience": 0},
            "publisher_platforms": ["facebook"], "facebook_positions": ["feed", "facebook_reels"]}


def cmd_build():
    st = load()
    if not st.get("media"): die("run upload first", st)
    if not st.get("campaign"):
        c = api(f"{ACT}/campaigns", "POST", name="Voltec - EVE LF100LA cells · testing report (CTWA, Dec 2026)",
                objective="OUTCOME_ENGAGEMENT", status="PAUSED", special_ad_categories="[]", buying_type="AUCTION",
                is_adset_budget_sharing_enabled="false")
        if not c.get("id"): die("campaign failed", c)
        st["campaign"] = c["id"]; save(st); print("  campaign", c["id"])
    if not st.get("adset"):
        s = api(f"{ACT}/adsets", "POST", name="Cells · trade lists + LAL + installers · PJ+KPK+ISB · CTWA", campaign_id=st["campaign"],
                status="PAUSED", daily_budget=BUDGET, bid_strategy="LOWEST_COST_WITHOUT_CAP",
                optimization_goal="CONVERSATIONS", billing_event="IMPRESSIONS", destination_type="WHATSAPP",
                promoted_object=json.dumps({"page_id": PAGE}), targeting=json.dumps(targeting()),
                dsa_beneficiary="Voltec Appliances", dsa_payor="Voltec Appliances")
        if not s.get("id"): die("ad set failed", s)
        st["adset"] = s["id"]; save(st); print("  ad set", s["id"])
    st.setdefault("ads", {})
    for a in ADS:
        if st["ads"].get(a["key"]): continue
        cr = api(f"{ACT}/adcreatives", "POST", name=a["name"], object_story_spec=json.dumps(story(a, st["media"][a["key"]])))
        if not cr.get("id"): die(f"creative failed: {a['key']}", cr)
        ad = api(f"{ACT}/ads", "POST", name=a["name"], adset_id=st["adset"], creative=json.dumps({"creative_id": cr["id"]}), status="PAUSED")
        if not ad.get("id"): die(f"ad failed: {a['key']}", ad)
        st["ads"][a["key"]] = {"creative": cr["id"], "ad": ad["id"]}; save(st)
        print(f"  ad {a['key']}: {ad['id']} (creative {cr['id']})"); time.sleep(2)
    cmd_status()


def cmd_recreative():
    """New media + creatives (copy, welcome message, video/image) swapped onto the existing PAUSED ads."""
    st = load()
    for a in ADS:
        m = st["media"][a["key"]]
        if "img" in a: m["hash"] = img_hash(jpeg(a["img"]))
        else:
            m["thumb"] = img_hash(a["thumb"])
            r = api(f"{ACT}/advideos", "POST", files={"source": a["video"]}, name=f"Voltec EVE cells ad {a['video'].stem}")
            if not r.get("id"): die("video upload failed", r)
            m["video_id"] = r["id"]
            for _ in range(40):
                if api(r["id"], fields="status").get("status", {}).get("video_status") == "ready": break
                time.sleep(15)
        save(st)
        cr = api(f"{ACT}/adcreatives", "POST", name=a["name"], object_story_spec=json.dumps(story(a, m)))
        if not cr.get("id"): die(f"creative failed: {a['key']}", cr)
        ad = st["ads"][a["key"]]
        r = api(ad["ad"], "POST", creative=json.dumps({"creative_id": cr["id"]}))
        if not r.get("success"): die(f"swap failed: {a['key']}", r)
        ad.setdefault("creative_prev", []).append(ad["creative"]); ad["creative"] = cr["id"]; save(st)
        print(f"  ad {a['key']}: creative {cr['id']}")
    cmd_status()


def cmd_status():
    st = load()
    for k in ["campaign", "adset"]:
        if st.get(k): print(f"  {k} {st[k]}", api(st[k], fields="name,status,effective_status,daily_budget"))
    for k, a in st.get("ads", {}).items():
        print(f"  ad {k}", api(a["ad"], fields="status,effective_status"))


def set_status(s):
    st = load()
    for i in [st["campaign"], st["adset"]] + [a["ad"] for a in st.get("ads", {}).values()]:
        print(" ", i, s, api(i, "POST", status=s))


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
    {"upload": cmd_upload, "build": cmd_build, "status": cmd_status, "recreative": cmd_recreative,
     "activate": lambda: set_status("ACTIVE"), "pause": lambda: set_status("PAUSED")}[cmd]()
