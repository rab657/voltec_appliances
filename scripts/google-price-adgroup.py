#!/usr/bin/env python3
"""Give "voltage stabilizer pakistan" its own ad group, ads and landing page, and
point the campaign at the cities that pay back (Raheel, 2026-11-11).

WHY: the keyword is the account's biggest (AED 431, 410 clicks, 6 call taps, ~9 web
leads) but it sat in the IGBT ad group, showed IGBT headlines, landed on /industrial
and scored Quality Score 4 with a below-average landing page. It matches searches
like "voltage stabilizer price in pakistan". Fix = an ad group whose keywords, ads
and landing page all say the same thing: price, in Pakistan.

Landing page: /voltage-stabilizer-price-in-pakistan. NO PRICES in the ad or on the page
(Raheel, 2026-11-11: "for price → inquire. We'll give the price later.").
Cities: Raheel — "Lahore, Isl, Rwl, KPK (let's leave out Karachi this time)".
  Google's own report, 1 Jul–10 Nov: Lahore AED 8.63 per call/lead/direction,
  Rawalpindi 17.14, Islamabad 30.52, Peshawar 9.11, Karachi 105.50 (0 calls).
  Sialkot (4.90) and Gujranwala (8.58) also pay back, so they stay unless he says no.
  Faisalabad (AED 49 → 0 actions) is dropped.

  python3 scripts/google-price-adgroup.py plan     # print everything, change nothing
  python3 scripts/google-price-adgroup.py geo      # add KPK, drop Faisalabad (campaign stays as is)
  python3 scripts/google-price-adgroup.py group    # create the ad group (PAUSED) + keywords
  python3 scripts/google-price-adgroup.py ad       # create the search ad — ONLY after the page is live
  python3 scripts/google-price-adgroup.py status   # read back

Nothing here changes the campaign's status or budget. Google ad text: no ± symbol.
State: .data/google-price-adgroup.json (gitignored).
"""
import importlib.util, json, pathlib, sys, urllib.error, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("gads", ROOT / "scripts" / "google-ads.py")
g = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(g)

CUST = g.CFG["GOOGLE_ADS_CUSTOMER_ID"]
CAMPAIGN = "24014784850"
STATE = ROOT / ".data" / "google-price-adgroup.json"
FINAL_URL = "https://voltecappliances.com/voltage-stabilizer-price-in-pakistan"
GROUP_NAME = "Voltage Stabilizer Price — Pakistan"

ADD_GEO = {"9061358": "Khyber Pakhtunkhwa (region)"}
DROP_GEO = {"1011078": "Faisalabad"}

KEYWORDS = [  # all PHRASE
    "voltage stabilizer pakistan",            # the keyword itself
    "voltage stabilizer price in pakistan",
    "stabilizer price in pakistan",
    "voltage stabilizer price",
    "automatic voltage stabilizer",           # the other general term that sat in the IGBT group
    # local intent — produced call taps at AED 0.29–2 each in the old Lahore campaign
    "stabilizer shop", "stabilizer near me", "stabilizer in lahore", "voltage stabilizer lahore",
    "voltage stabilizer islamabad", "voltage stabilizer rawalpindi", "voltage stabilizer peshawar",
]

HEADLINES = [  # ≤ 30 chars
    "Voltage Stabilizer Pakistan",
    "Stabilizer Price in Pakistan",
    "Get Today's Price on WhatsApp",
    "Same-Day Written Quote",
    "AC Stabilizers 10,000 W",
    "Servo 1 to 30 kVA",
    "3-Phase 50 to 500 kVA",
    "Pure Copper, 1-Year Warranty",
    "Lahore Showroom, Live Demo",
    "Delivery Across Pakistan",
    "Islamabad, Pindi, Peshawar",
    "Trusted Since 1995",
    "Tell Us Your Load and City",
]
DESCRIPTIONS = [  # ≤ 90 chars
    "AC, servo and 3-phase stabilizers. Send your load and city, get today's price in writing.",
    "See it hold 220V on a live low-voltage demo at our Lahore showroom. Mon-Sat till 8:30pm.",
    "Delivery to Islamabad, Rawalpindi, Peshawar and across Pakistan. 1-year warranty.",
    "Send your load and city on WhatsApp. We size it and quote in writing the same day.",
]


def load(): return json.loads(STATE.read_text()) if STATE.exists() else {}
def save(s): STATE.parent.mkdir(parents=True, exist_ok=True); STATE.write_text(json.dumps(s, indent=1))
def q(s): return g.search(s)[1]

def mutate(service, operations):
    req = urllib.request.Request(
        f"https://googleads.googleapis.com/{g.VERSIONS[0]}/customers/{CUST}/{service}:mutate",
        data=json.dumps({"operations": operations}).encode(),
        headers={"Authorization": f"Bearer {g.access_token()}", "developer-token": g.CFG["GOOGLE_ADS_DEVELOPER_TOKEN"],
                 "login-customer-id": g.CFG["GOOGLE_ADS_LOGIN_CUSTOMER_ID"], "Content-Type": "application/json"})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: raise SystemExit(f"✗ {service} mutate failed (HTTP {e.code}): {e.read().decode()[:1200]}")

def check_lengths():
    bad = [h for h in HEADLINES if len(h) > 30] + [d for d in DESCRIPTIONS if len(d) > 90]
    if bad: raise SystemExit("✗ too long: " + " | ".join(f"{len(x)}:{x}" for x in bad))

def locations():
    rows = q(f"SELECT campaign.id, campaign_criterion.resource_name, campaign_criterion.location.geo_target_constant FROM campaign_criterion WHERE campaign.id = {CAMPAIGN} AND campaign_criterion.type = 'LOCATION' AND campaign_criterion.negative = FALSE")
    out = {r["campaignCriterion"]["location"]["geoTargetConstant"].split("/")[-1]: r["campaignCriterion"]["resourceName"] for r in rows}
    names = {r["geoTargetConstant"]["id"]: r["geoTargetConstant"]["canonicalName"] for r in q("SELECT geo_target_constant.id, geo_target_constant.canonical_name FROM geo_target_constant WHERE geo_target_constant.id IN (" + ",".join(out) + ")")} if out else {}
    return out, names


def cmd_plan():
    check_lengths()
    cur, names = locations()
    print("CITIES now:", ", ".join(sorted(n.split(",")[0] for n in names.values())))
    print("  add:", ", ".join(v for k, v in ADD_GEO.items() if k not in cur) or "nothing")
    print("  drop:", ", ".join(v for k, v in DROP_GEO.items() if k in cur) or "nothing")
    print(f"\nAD GROUP: {GROUP_NAME} (created PAUSED)\n  keywords (phrase): " + "; ".join(KEYWORDS))
    print(f"\nAD → {FINAL_URL}")
    for h in HEADLINES: print(f"  H [{len(h):2}] {h}")
    for d in DESCRIPTIONS: print(f"  D [{len(d):2}] {d}")


def cmd_geo():
    cur, _ = locations(); ops = []
    for gid in ADD_GEO:
        if gid not in cur: ops.append({"create": {"campaign": f"customers/{CUST}/campaigns/{CAMPAIGN}", "location": {"geoTargetConstant": f"geoTargetConstants/{gid}"}}})
    for gid in DROP_GEO:
        if gid in cur: ops.append({"remove": cur[gid]})
    if ops: print("geo:", json.dumps(mutate("campaignCriteria", ops))[:300])
    cur, names = locations()
    print("CITIES now:", ", ".join(sorted(n.split(",")[0] + (" (region)" if n.count(",") == 1 and "Pakhtunkhwa" in n else "") for n in names.values())))


def cmd_group():
    st = load()
    if not st.get("ad_group"):
        r = mutate("adGroups", [{"create": {"name": GROUP_NAME, "campaign": f"customers/{CUST}/campaigns/{CAMPAIGN}", "status": "PAUSED", "type": "SEARCH_STANDARD"}}])
        st["ad_group"] = r["results"][0]["resourceName"]; save(st); print("ad group:", st["ad_group"])
    have = {r["adGroupCriterion"]["keyword"]["text"] for r in q(f"SELECT ad_group.id, ad_group_criterion.keyword.text FROM ad_group_criterion WHERE ad_group.id = {st['ad_group'].split('/')[-1]} AND ad_group_criterion.type = 'KEYWORD'")}
    ops = [{"create": {"adGroup": st["ad_group"], "status": "ENABLED", "keyword": {"text": k, "matchType": "PHRASE"}}} for k in KEYWORDS if k not in have]
    if ops: mutate("adGroupCriteria", ops); print(f"keywords added: {len(ops)}")
    cmd_status()


def cmd_ad():
    check_lengths(); st = load()
    if not st.get("ad_group"): raise SystemExit("run `group` first")
    try:
        code = urllib.request.urlopen(urllib.request.Request(FINAL_URL, headers={"User-Agent": "Mozilla/5.0"})).status
    except urllib.error.HTTPError as e: code = e.code
    if code != 200: raise SystemExit(f"✗ {FINAL_URL} returns {code} — deploy the page first; Google disapproves ads whose page does not load")
    if st.get("ad"): print("ad already created:", st["ad"]); return
    r = mutate("adGroupAds", [{"create": {"adGroup": st["ad_group"], "status": "ENABLED", "ad": {
        "finalUrls": [FINAL_URL],
        "responsiveSearchAd": {"headlines": [{"text": h} for h in HEADLINES], "descriptions": [{"text": d} for d in DESCRIPTIONS]}}}}])
    st["ad"] = r["results"][0]["resourceName"]; save(st); print("ad:", st["ad"]); cmd_status()


def cmd_status():
    st = load()
    c = q(f"SELECT campaign.id, campaign.status, campaign_budget.amount_micros FROM campaign WHERE campaign.id = {CAMPAIGN}")[0]
    print(f"campaign {c['campaign']['status']} · budget AED {int(c['campaignBudget']['amountMicros'])/1e6:.2f}/day")
    _, names = locations(); print("cities:", ", ".join(sorted(n.split(",")[0] for n in names.values())))
    for r in q(f"SELECT campaign.id, ad_group.id, ad_group.name, ad_group.status FROM ad_group WHERE campaign.id = {CAMPAIGN}"):
        print(f"  {r['adGroup']['status']:8} {r['adGroup']['name']}")
    if st.get("ad_group"):
        gid = st["ad_group"].split("/")[-1]
        kws = q(f"SELECT ad_group.id, ad_group_criterion.keyword.text, ad_group_criterion.status FROM ad_group_criterion WHERE ad_group.id = {gid} AND ad_group_criterion.type = 'KEYWORD'")
        print(f"  new group keywords ({len(kws)}):", "; ".join(k["adGroupCriterion"]["keyword"]["text"] for k in kws))
        ads = q(f"SELECT ad_group.id, ad_group_ad.ad.id, ad_group_ad.status, ad_group_ad.policy_summary.approval_status, ad_group_ad.ad.final_urls FROM ad_group_ad WHERE ad_group.id = {gid}")
        print("  new group ads:", [(a["adGroupAd"]["ad"]["id"], a["adGroupAd"]["status"], a["adGroupAd"].get("policySummary", {}).get("approvalStatus"), a["adGroupAd"]["ad"].get("finalUrls")) for a in ads] or "none yet (created after the page is live)")


if __name__ == "__main__":
    {"plan": cmd_plan, "geo": cmd_geo, "group": cmd_group, "ad": cmd_ad, "status": cmd_status}.get(sys.argv[1] if len(sys.argv) > 1 else "plan", cmd_plan)()
