#!/usr/bin/env python3
"""Tap-to-qualify test on click-to-WhatsApp ads (Raheel, 2026-11-11).

"We do qualify them somehow, but once done we want them to message us on WhatsApp
= super important." Every Voltec ad opened WhatsApp with Meta's default prefill
("Hello! Can I get more info on this?"), which tells us nothing: 40% of clickers
typed nothing more and 376 people sent a bare "price?".

THE TEST: same ad, same audience, same budget — only the WhatsApp opening screen
changes. The customer taps WHO THEY ARE (Raheel's question 1); that tap is sent as
their first WhatsApp message, and an automatic reply asks his remaining questions.

  arm A  "original"  the existing ad, default prefill
  arm B  "tap"       a copy of the ad set + ad with tappable first messages

Two products, so four ad sets at the AED 11.10 floor = AED 44.40/day.

  SVC 10kVA   ad set 120249769502250617 (Places businesses + LALs, Punjab + Peshawar)
              ad 120249769502830617 — input-sweep video
  EVE cells   ad set 120249209819640617 (Punjab battery assemblers, LAL + Places)
              ad 120249209820800617 — "Battery pack assemblers kay liay"

The questions are Raheel's own wording (2026-11-11). No price anywhere (standing rule).

  python3 scripts/meta-qualify-test.py plan       # print what would be built
  python3 scripts/meta-qualify-test.py validate   # ask Meta to validate; creates nothing
  python3 scripts/meta-qualify-test.py build      # creatives + ad set copies + ads, ALL PAUSED
  python3 scripts/meta-qualify-test.py recreative # after editing the questions: new creatives onto the B ads
  python3 scripts/meta-qualify-test.py status     # read back statuses and budgets
  python3 scripts/meta-qualify-test.py activate   # ONLY on Raheel's explicit go — starts spend
  python3 scripts/meta-qualify-test.py pause      # stop the test (campaign level)
  python3 scripts/meta-qualify-test.py report     # which arm is working (Meta + WhatsApp capture)

State: .data/qualify-test.json (gitignored). Report history: .data/qualify-test-history.csv.
"""
import csv, hashlib, hmac, json, os, pathlib, re, subprocess, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
for line in (ROOT / ".env.local").read_text().splitlines():
    line = line.strip()
    if line and "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1); os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
T = (os.environ.get("META_SYSTEM_TOKEN") or os.environ["META_ADS_TOKEN"]); SEC = os.environ["META_APP_SECRET"]
V = os.environ.get("META_GRAPH_VERSION", "v21.0")
PROOF = hmac.new(SEC.encode(), T.encode(), hashlib.sha256).hexdigest()
SB_URL = os.environ["NEXT_PUBLIC_SUPABASE_URL"]; SB_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]

ACT = "act_643241794546739"
PAGE = "1879349048754625"
STATE = ROOT / ".data" / "qualify-test.json"
HISTORY = ROOT / ".data" / "qualify-test-history.csv"
DEFAULT_PREFILL = "can i get more info on this"

GREET_Q = "Aap kaun hain? Neeche se chunein 👇"

TESTS = {
    "svc10": {
        "label": "SVC 10kVA",
        "campaign": "120249769501260617",
        "adset": "120249769502250617",
        "ad": "120249769502830617",
        "greeting": "Assalam o Alaikum! Voltec Appliances — servo motor stabilizer 10kVA. " + GREET_Q,
        # Raheel's Q1: dealer? shop? personal use?  -> the tap
        "options": ["Dealer hoon — dealer rate chahiye", "Dukaan / shop ke liye chahiye", "Apne istemal ke liye chahiye"],
        # Raheel's remaining questions -> one automatic reply (revised by him the same day:
        # capacities 10/15/30, plus "kitnay volt aa rahay hain? 100? 120? 140?")
        "reply": ("Shukriya! Sahi rate dene ke liye yeh likh dein:\n"
                  "1) Quantity?\n"
                  "2) Kis ko lagana hai — ghar, AC, machine ya hybrid inverter?\n"
                  "3) Capacity — 10, 15 ya 30 kVA? Single phase ya 3 phase?\n"
                  "4) Kitne volt aa rahe hain — 100, 120 ya 140?\n"
                  "5) Sheher?"),
    },
    "cells": {
        "label": "EVE cells",
        "campaign": "120249209819320617",
        "adset": "120249209819640617",
        "ad": "120249209820800617",
        "greeting": "Assalam o Alaikum! Voltec Appliances — EVE lithium cells. " + GREET_Q,
        # Raheel's Q1: assembler? factory? dukaan reseller?
        "options": ["Battery assembler hoon", "Factory / company ke liye chahiye", "Dukaan / reseller hoon"],
        # Raheel's remaining questions (grade wording is his: "Grade A/B")
        "reply": ("Shukriya! Sahi rate dene ke liye yeh likh dein:\n"
                  "1) Quantity — 8, 16, 32, 64, 100+ ya 200+?\n"
                  "2) Kaun sa cell — Grade A ya Grade B?\n"
                  "3) Sheher?"),
    },
}


def call(method, path, **p):
    a = ["curl", "-s", "--max-time", "120"] + (["-X", method] if method != "GET" else ["-G"])
    a += [f"https://graph.facebook.com/{V}/{path}"]
    p.update(access_token=T, appsecret_proof=PROOF)
    for k, v in p.items():
        a += ["--data-urlencode", f"{k}={v}"]
    out = subprocess.run(a, capture_output=True, text=True).stdout
    try: return json.loads(out or "{}")
    except Exception: return {"raw": out[:400]}

def get(path, **p): return call("GET", path, **p)
def post(path, **p): return call("POST", path, **p)
def die(msg, obj=None): raise SystemExit(f"✗ {msg}" + (f": {json.dumps(obj)[:700]}" if obj else ""))
def load(): return json.loads(STATE.read_text()) if STATE.exists() else {}
def save(s): STATE.parent.mkdir(parents=True, exist_ok=True); STATE.write_text(json.dumps(s, indent=1))


# Ad wording, finalised with Raheel 2026-11-12. Applied to BOTH arms so the test stays fair.
#  - "no one knows SVC → write servo motor stabilizer full 10kva"; the ad stays addressed to
#    dealers, traders and solar installers; titles lead with the plain product name.
#  - cells: "it's not battery pack assemblers → we're just selling lithium cells" — say it is
#    a CELL, not a battery pack. No price in either (standing rule).
COPY = {
    "svc10": {
        "source_creative": "4505874226353573",
        "title": "Servo Motor Stabilizer 10kVA — Dealer Rate WhatsApp Par",
        "link_description": "Imported servo motor stabilizer · Since 1995",
        "message": ("Voltec Servo Motor Stabilizer 10kVA — Single Phase\n"
                    "Dealers, traders aur solar installers ke liye.\n\n"
                    "✅ Input 100V – 280V (range order par choose karein)\n"
                    "✅ Output 220V ±1%\n"
                    "✅ 100% copper\n"
                    "✅ Imported servo motor stabilizer\n"
                    "✅ 1 saal warranty\n"
                    "✅ Stock ready — poore Pakistan delivery (charges alag)\n\n"
                    "Dealer / bulk rate WhatsApp par. Quantity aur sheher likh kar bhejein 👇"),
    },
    "cells": {
        "source_creative": "1068648888838164",
        "title": "EVE Lithium Cell LF100LA — Original, Grade A",
        "message": ("EVE Lithium Cell LF100LA — ORIGINAL.\n"
                    "Yeh sirf CELL hai, tayyar battery pack nahi.\n\n"
                    "3.2V 100Ah Grade A · 5,000+ cycles · QR-traceable · test report ke saath.\n"
                    "Sirf BULK: minimum 1 carton = 8 cells. Single cell available nahi.\n"
                    "Rate ke liye apni QUANTITY aur sheher WhatsApp karein 👇"),
    },
}


def copy_spec(key, with_taps):
    """Story spec built from the ORIGINAL creative (same video, thumbnail and button) with the
    finalised wording; arm B also gets the tappable opening screen."""
    c = COPY[key]
    spec = get(c["source_creative"], fields="object_story_spec").get("object_story_spec")
    if not spec: die(f"{key}: could not read source creative {c['source_creative']}")
    data = dict(spec["video_data"])
    if data.get("image_hash"): data.pop("image_url", None)
    data["title"] = c["title"]; data["message"] = c["message"]
    if "link_description" in c: data["link_description"] = c["link_description"]
    if with_taps: data["page_welcome_message"] = json.dumps(welcome(TESTS[key]))
    return {"page_id": spec.get("page_id", PAGE), "video_data": data}


def cmd_recopy():
    """Put the finalised wording on both arms of both products. Statuses and budgets untouched."""
    st = load()
    for key, t in TESTS.items():
        s = st.get(key, {})
        if not s.get("ad"): die("run build first")
        for arm, ad, taps in (("A", t["ad"], False), ("B", s["ad"], True)):
            r = post(f"{ACT}/adcreatives", name=f"{t['label']} · final wording 2026-11-12 · arm {arm}",
                     object_story_spec=json.dumps(copy_spec(key, taps)))
            if not r.get("id"): die(f"{key} {arm}: creative failed", r)
            u = post(ad, creative=json.dumps({"creative_id": r["id"]}))
            if not u.get("success"): die(f"{key} {arm}: could not swap creative on ad {ad}", u)
            s.setdefault("copy_creatives", {})[arm] = r["id"]
            if arm == "B": s.setdefault("creative_old", []).append(s["creative"]); s["creative"] = r["id"]
            save(st); print(f"  {key} arm {arm}: ad {ad} → creative {r['id']}")
    st["copy_changed_at"] = datetime.now(timezone.utc).isoformat(); save(st)
    cmd_status()


def welcome(t):
    """The WhatsApp opening screen: a greeting plus tappable first messages."""
    return {"type": "VISUAL_EDITOR", "version": 2, "landing_screen_type": "welcome_message", "media_type": "text",
            "user_edit": False, "surface": "visual_editor_new",
            "text_format": {"customer_action_type": "ice_breakers", "message": {
                "text": t["greeting"],
                "ice_breakers": [{"title": o, "response": t["reply"]} for o in t["options"]],
                "quick_replies": []}}}


def variant_spec(t):
    """The original creative's story spec, plus the opening screen. Nothing else changes."""
    ad = get(t["ad"], fields="name,creative{id,object_story_spec}")
    spec = (ad.get("creative") or {}).get("object_story_spec")
    if not spec: die("could not read the source creative", ad)
    data_key = "video_data" if "video_data" in spec else "link_data"
    data = dict(spec[data_key])
    # Meta returns the thumbnail both ways on read-back but accepts only one on create.
    if data.get("image_hash"): data.pop("image_url", None)
    data["page_welcome_message"] = json.dumps(welcome(t))
    return {"page_id": spec.get("page_id", PAGE), data_key: data}, ad.get("name", "")


def cmd_plan():
    for key, t in TESTS.items():
        print(f"\n=== {t['label']} — copy of ad {t['ad']} in ad set {t['adset']}")
        print("  Opening screen:", t["greeting"])
        for i, o in enumerate(t["options"], 1): print(f"   tap {i}: {o}")
        print("  Automatic reply after a tap:"); print("   " + t["reply"].replace("\n", "\n   "))
    print("\nArms per product: A = original ad (default prefill) · B = copy with the taps. 4 ad sets × AED 11.10 = AED 44.40/day.")


def cmd_validate():
    for key, t in TESTS.items():
        spec, _ = variant_spec(t)
        r = post(f"{ACT}/ads", name=f"VALIDATE ONLY {key}", adset_id=t["adset"], status="PAUSED",
                 creative=json.dumps({"object_story_spec": spec}), execution_options=json.dumps(["validate_only"]))
        e = r.get("error")
        print(f"{t['label']}: " + ("ACCEPTED" if not e else f"REJECTED code={e.get('code')} sub={e.get('error_subcode')} | {e.get('message')} | {e.get('error_user_msg')}"))


def cmd_build():
    st = load()
    for key, t in TESTS.items():
        s = st.setdefault(key, {})
        if not s.get("creative"):
            spec, _ = variant_spec(t)
            r = post(f"{ACT}/adcreatives", name=f"{t['label']} · tap-to-qualify (test B)", object_story_spec=json.dumps(spec))
            if not r.get("id"): die(f"{key}: creative failed", r)
            s["creative"] = r["id"]; save(st); print(f"  {key}: creative {r['id']}")
        if not s.get("adset"):
            r = post(f"{t['adset']}/copies", deep_copy="false", status_option="PAUSED")
            new = r.get("copied_adset_id") or (r.get("ad_object_ids") or [{}])[0].get("copied_id")
            if not new: die(f"{key}: ad set copy failed", r)
            src = get(t["adset"], fields="name")
            post(new, name=(src.get("name", key)[:150] + " · TEST B tap-to-qualify"), status="PAUSED")
            s["adset"] = new; save(st); print(f"  {key}: ad set {new} (copy of {t['adset']}, PAUSED)")
        if not s.get("ad"):
            r = post(f"{ACT}/ads", name=f"{t['label']} · tap-to-qualify (test B)", adset_id=s["adset"],
                     creative=json.dumps({"creative_id": s["creative"]}), status="PAUSED")
            if not r.get("id"): die(f"{key}: ad failed", r)
            s["ad"] = r["id"]; save(st); print(f"  {key}: ad {r['id']} (PAUSED)")
    st.setdefault("built_at", datetime.now(timezone.utc).isoformat()); save(st)
    print("Built. Everything new is PAUSED; nothing spends until `activate`.")
    cmd_status()


def cmd_recreative():
    """Re-create the B creatives from TESTS and point the B ads at them. Statuses are untouched."""
    st = load()
    for key, t in TESTS.items():
        s = st.get(key, {})
        if not s.get("ad"): die("run build first")
        spec = copy_spec(key, True) if key in COPY else variant_spec(t)[0]
        r = post(f"{ACT}/adcreatives", name=f"{t['label']} · tap-to-qualify (test B) v{len(s.get('creative_old', [])) + 2}",
                 object_story_spec=json.dumps(spec))
        if not r.get("id"): die(f"{key}: creative failed", r)
        u = post(s["ad"], creative=json.dumps({"creative_id": r["id"]}))
        if not u.get("success"): die(f"{key}: could not swap creative on ad {s['ad']}", u)
        s.setdefault("creative_old", []).append(s["creative"]); s["creative"] = r["id"]; save(st)
        print(f"  {key}: ad {s['ad']} now uses creative {r['id']}")
    cmd_status()


def cmd_status():
    st = load()
    for key, t in TESTS.items():
        s = st.get(key, {})
        c = get(t["campaign"], fields="name,status")
        print(f"\n=== {t['label']} | campaign {c.get('status')} | {c.get('name')}")
        for arm, adset, ad in (("A original", t["adset"], t["ad"]), ("B tap", s.get("adset"), s.get("ad"))):
            if not adset: print(f"  {arm}: not built"); continue
            a = get(adset, fields="name,status,effective_status,daily_budget")
            d = get(ad, fields="name,status,effective_status,creative{id,object_story_spec}")
            oss = (d.get("creative") or {}).get("object_story_spec", {})
            data = oss.get("video_data") or oss.get("link_data") or {}
            others = [x for x in get(f"{adset}/ads", fields="status", limit="50").get("data", []) if x["id"] != ad and x["status"] == "ACTIVE"]
            print(f"  {arm}: ad set {adset} {a.get('status')}/{a.get('effective_status')} AED {int(a.get('daily_budget', 0))/100:.2f}"
                  f" | ad {ad} {d.get('status')}/{d.get('effective_status')} | taps={'page_welcome_message' in data}"
                  f" | other ACTIVE ads in set: {len(others)}")


def cmd_activate():
    """Starts spend. Run only on Raheel's explicit go."""
    st = load()
    if not all(st.get(k, {}).get("ad") for k in TESTS): die("run build first")
    for key, t in TESTS.items():
        s = st[key]
        for obj in (t["ad"], s["ad"], t["adset"], s["adset"], t["campaign"]):   # ad -> ad set -> campaign
            r = post(obj, status="ACTIVE")
            if not r.get("success"): die(f"{key}: could not activate {obj}", r)
    st["started_at"] = datetime.now(timezone.utc).isoformat(); save(st)
    print("ACTIVE. Test started", st["started_at"]); cmd_status()


def cmd_pause():
    for key, t in TESTS.items():
        r = post(t["campaign"], status="PAUSED"); print(t["label"], "campaign paused:", r.get("success", r))


# ───────────────────────────── report ─────────────────────────────
def sb(path):
    r = urllib.request.Request(f"{SB_URL}/rest/v1/{path}", headers={"apikey": SB_KEY, "Authorization": f"Bearer {SB_KEY}"})
    with urllib.request.urlopen(r) as f: return json.load(f)

CITIES = ("lahore karachi islamabad rawalpindi pindi faisalabad multan peshawar quetta sialkot gujranwala gujrat sargodha bahawalpur "
          "hyderabad sukkur mardan swat abbottabad gilgit skardu sahiwal okara kasur sheikhupura jhelum mianwali dikhan bannu kohat "
          "muzaffarabad mirpur rahim larkana nawabshah chakwal attock wah jhang vehari layyah").split()
def answers(text):
    """Which of Raheel's questions a customer's messages answer. Rule-based — a guide, not a verdict."""
    x = text.lower()
    return {
        "qty": bool(re.search(r"\b\d{1,4}\s*(pcs|pc|piece|pieces|adad|units?|cells?|sel|cartons?|ctn)\b|quantity\s*[:\-]?\s*\d|\bqty\b", x)),
        "size": bool(re.search(r"\b\d{1,3}\s*(kva|kv|kw)\b|\b\d{2,4}\s*(ah|amp)\b", x)),
        "phase": bool(re.search(r"(single|3|three|tin|teen)\s*[- ]?\s*(phase|fase|face)", x)),
        "use": bool(re.search(r"\b(ghar|home|house|ac|a\.c|machine|inverter|factory|shop|dukaan|dukan|assembl|pack|ups|solar)\b", x)),
        "grade": bool(re.search(r"grade|\ba\s*\+|\bb\s*grade", x)),
        "volt": bool(re.search(r"\b\d{2,3}\s*(v|volt|volts|voltage|wolt)\b|\bvolt", x)),
        "city": any(re.search(rf"\b{c}\b", x) for c in CITIES),
    }


def cmd_report():
    st = load()
    since = (st.get("started_at") or st.get("built_at") or "2026-11-11")[:10]
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    rows = []
    for key, t in TESTS.items():
        s = st.get(key, {})
        for arm, ad in (("A original", t["ad"]), ("B tap", s.get("ad"))):
            if not ad: continue
            ins = get(f"{ad}/insights", fields="spend,impressions,inline_link_clicks,actions",
                      time_range=json.dumps({"since": since, "until": today})).get("data", [])
            m = ins[0] if ins else {}
            act = {a["action_type"]: float(a["value"]) for a in m.get("actions", [])}
            spend = float(m.get("spend", 0)); convo = act.get("onsite_conversion.messaging_conversation_started_7d", 0)
            d3 = act.get("onsite_conversion.messaging_user_depth_3_message_send", 0)
            # Ground truth: who actually arrived in WhatsApp from this ad, and what they wrote.
            leads = sb(f"whatsapp_leads?source_id=eq.{ad}&first_seen_at=gte.{since}&select=wa_id,first_message,quality,first_seen_at&limit=1000")
            people = {}
            for l in leads: people.setdefault(l["wa_id"], l)
            tapped = typed = default = silent = 0; ans2 = trade = 0; marks = {"qualified": 0, "bought": 0, "rejected": 0}
            for wa, l in people.items():
                msgs = sb(f"whatsapp_messages?wa_id=eq.{wa}&direction=eq.in&sent_at=gte.{since}&select=type,body&order=sent_at.asc&limit=200")
                texts = [(x.get("body") or "").strip() for x in msgs if (x.get("body") or "").strip()]
                first = (l.get("first_message") or (texts[0] if texts else "")).strip()
                opts = [o.lower() for o in t["options"]]
                is_tap = first.lower() in opts
                is_default = DEFAULT_PREFILL in first.lower()
                rest = [x for x in texts if x.lower() not in opts and DEFAULT_PREFILL not in x.lower()]
                if is_tap: tapped += 1
                elif is_default: default += 1
                elif first: typed += 1
                if not rest: silent += 1
                a = answers(" ".join(rest))
                if sum(a.values()) >= 2: ans2 += 1
                if is_tap and opts.index(first.lower()) != 2 and key == "svc10": trade += 1      # dealer / shop
                if is_tap and key == "cells": trade += 1                                         # every cells option is trade
                if l.get("quality") in marks: marks[l["quality"]] += 1
            n = len(people)
            rows.append({"date": today, "product": t["label"], "arm": arm, "ad": ad, "spend_aed": round(spend, 2),
                         "impr": int(float(m.get("impressions", 0))), "clicks": int(float(m.get("inline_link_clicks", 0))),
                         "meta_convos": int(convo), "meta_depth3": int(d3),
                         "aed_per_convo": round(spend / convo, 2) if convo else "", "aed_per_depth3": round(spend / d3, 2) if d3 else "",
                         "people_captured": n, "tapped_option": tapped, "default_prefill": default, "typed_own": typed,
                         "nothing_after_first": silent, "answered_2plus": ans2, "aed_per_answered": round(spend / ans2, 2) if ans2 else "",
                         "trade_taps": trade, **marks})
    if not rows: print("nothing built yet"); return
    cols = list(rows[0].keys())
    new = not HISTORY.exists()
    with HISTORY.open("a", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        if new: w.writeheader()
        w.writerows(rows)
    print(f"Test window {since} → {today}" + ("" if st.get("started_at") else "  (NOT STARTED — ads are paused)"))
    show = ["product", "arm", "spend_aed", "meta_convos", "meta_depth3", "aed_per_depth3", "people_captured", "tapped_option",
            "default_prefill", "nothing_after_first", "answered_2plus", "aed_per_answered", "qualified", "bought"]
    print(" | ".join(show))
    for r in rows: print(" | ".join(str(r[c]) for c in show))
    print(f"(appended to {HISTORY.relative_to(ROOT)})")
    print("Read it on answered_2plus and aed_per_answered first, then qualified/bought once leads are marked. "
          "Never call a winner on same-day numbers — Meta's 7-day figures keep filling in for 2–3 days.")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "plan"
    {"plan": cmd_plan, "validate": cmd_validate, "build": cmd_build, "status": cmd_status,
     "recreative": cmd_recreative, "recopy": cmd_recopy, "activate": cmd_activate, "pause": cmd_pause, "report": cmd_report}.get(cmd, cmd_plan)()
