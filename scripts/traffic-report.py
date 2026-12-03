#!/usr/bin/env python3
"""Website traffic that matters: real people → contact taps → WhatsApp chats, and AI discovery.

  python3 scripts/traffic-report.py              # last 7 and 28 days, Pakistan + all countries
  python3 scripts/traffic-report.py --weeks 8    # plus a weekly trend

Run from web/. Reads Supabase (first-party `events`, `whatsapp_leads`) via .env.local.

How visits are counted (lib/traffic.ts labels every event since the 2026-12-04 deploy):
  dev      our localhost / preview / Claude-pane browsing
  crawler  named crawlers: AI assistants, search engines, link previews (proxy.ts logs page fetches)
  bot      other automation (headless browsers, scripts, data-centre networks)
  visitor  looks like a person's browser; counted as a REAL person once they touch, click,
           type (`engaged`) or tap WhatsApp / call / directions. Events from before the
           deploy have no label and no `engaged` events: they are labelled with the same
           rules here, and every visitor session then counts (marked "unverified").
A session = same IP + browser with gaps under 30 minutes.
"""
import json, re, sys, urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse, parse_qs

ENV = {}
for line in Path(".env.local").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1)
        ENV[k.strip()] = v.strip().strip('"')
BASE = ENV["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/") + "/rest/v1/"
KEY = ENV["SUPABASE_SERVICE_ROLE_KEY"]
PKT = timezone(timedelta(hours=5))
CONTACT = {"whatsapp_click", "lead", "phone_click", "directions_click"}

# Same rules as lib/traffic.ts, for events recorded before it existed.
CRAWLER_TOKENS = ["chatgpt-user", "oai-searchbot", "gptbot", "claude-user", "claude-searchbot", "claudebot",
                  "perplexity-user", "perplexitybot", "meta-externalfetcher", "meta-webindexer",
                  "meta-externalagent", "mistralai-user", "duckassistbot", "amazonbot", "bytespider", "ccbot",
                  "googlebot", "bingbot", "applebot", "yandexbot", "baiduspider", "duckduckbot",
                  "facebookexternalhit", "twitterbot", "linkedinbot", "telegrambot"]
AUTOMATION = re.compile(r"crawl|spider|slurp|headless|lighthouse|python-|curl/|wget|httpclient|go-http|axios|"
                        r"node-fetch|scrapy|phantomjs|puppeteer|playwright|bot[/;),]|bot$", re.I)
DC_ORGS = {"fbsv", "amazonaws", "googleusercontent", "linodeusercontent", "colocrossing", "hetzner", "ovh",
           "digitalocean", "vultr", "contabo", "leaseweb", "m247", "choopa", "oraclecloud", "azure", "scaleway",
           "hostinger", "akamaitechnologies", "datacamp"}
AI_HOSTS = re.compile(r"chatgpt\.com|chat\.openai\.com|perplexity\.ai|gemini\.google\.com|claude\.ai|"
                      r"copilot\.microsoft\.com|meta\.ai|deepseek\.com|grok\.com", re.I)


def get_all(q):
    out, start = [], 0
    while True:
        req = urllib.request.Request(BASE + q, headers={"apikey": KEY, "Authorization": "Bearer " + KEY,
                                                        "Range": f"{start}-{start + 999}"})
        batch = json.load(urllib.request.urlopen(req))
        out += batch
        if len(batch) < 1000:
            return out
        start += 1000


def ts(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def label(e):
    p = e.get("params") or {}
    if p.get("traffic"):
        return p["traffic"], True
    ua = (e.get("ua") or "")
    if not e.get("country") or "claude/" in ua.lower():
        return "dev", False
    if any(t in ua.lower() for t in CRAWLER_TOKENS):
        return "crawler", False
    if not ua or AUTOMATION.search(ua) or (e.get("org") or "") in DC_ORGS or (e.get("ip") or "").startswith("43.119."):
        return "bot", False
    return "visitor", False


def source(first):
    p = first.get("params") or {}
    raw = p.get("path") if isinstance(p.get("path"), str) else first.get("path") or ""
    q = parse_qs(urlparse("https://x" + raw).query)
    ref = first.get("referrer") or ""
    utm = (q.get("utm_source") or [""])[0]
    if AI_HOSTS.search(utm) or AI_HOSTS.search(ref):
        return "AI assistant"
    if any(k in q for k in ("gclid", "gbraid", "wbraid", "gad_source")):
        return "Google Ads"
    if "fbclid" in q or re.search(r"facebook|instagram", ref + utm, re.I):
        return "Facebook / Instagram"
    if "google." in ref:
        return "Google search"
    if re.search(r"bing|duckduckgo|yahoo|yandex|baidu", ref):
        return "Other search"
    if re.search(r"wl\.co|whatsapp", ref):
        return "WhatsApp link"
    if ref and "voltecappliances" not in ref:
        return "Other website"
    return "Direct"


def sessions(events):
    people = [e for e in events if e["_label"] == "visitor" and e["event"] != "crawl"]
    people.sort(key=lambda e: (e.get("ip") or "", e.get("ua") or "", e["created_at"]))
    out, cur, last = [], None, None
    for e in people:
        k, t = (e.get("ip"), e.get("ua")), ts(e["created_at"])
        if cur is None or k != cur["k"] or t - last > timedelta(minutes=30):
            cur = {"k": k, "start": t, "ev": [], "country": e.get("country")}
            out.append(cur)
        cur["ev"].append(e)
        last = t
    for s in out:
        first = next((e for e in s["ev"] if e["event"] == "page_view"), s["ev"][0])
        s["src"] = source(first)
        s["landing"] = (first.get("path") or "").split("?")[0]
        s["contact"] = any(e["event"] in CONTACT for e in s["ev"])
        s["verified"] = all(e["_labelled"] for e in s["ev"])
        s["real"] = s["contact"] or any(e["event"] == "engaged" for e in s["ev"]) or not s["verified"]
    return out


def pct(a, b):
    return f"{(a / b * 100):.0f}%" if b else "–"


def block(title, events, chats, since, until):
    ev = [e for e in events if since <= ts(e["created_at"]) < until]
    ss = [s for s in sessions(ev) if since <= s["start"] < until]
    print(f"\n=== {title}: {since.astimezone(PKT):%d %b} – {(until - timedelta(seconds=1)).astimezone(PKT):%d %b %Y} (PKT) ===")
    for scope, pick in (("Pakistan", lambda s: s["country"] == "PK"), ("All countries", lambda s: True)):
        sel = [s for s in ss if pick(s)]
        real = [s for s in sel if s["real"]]
        taps = [s for s in sel if s["contact"]]
        unverified = sum(1 for s in real if not s["verified"])
        note = f" ({unverified} from before engagement tracking, unverified)" if unverified else ""
        print(f"\n{scope}: {len(real)} real visits{note}, {len(taps)} with a WhatsApp/call/directions tap ({pct(len(taps), len(real))})")
        if scope == "Pakistan":
            by = Counter(s["src"] for s in real)
            tby = Counter(s["src"] for s in taps)
            for src, n in by.most_common():
                print(f"  {src:22} {n:5} visits  {tby[src]:4} taps  {pct(tby[src], n):>4}")
    labels = Counter(e["_label"] for e in ev if e["event"] in ("page_view", "crawl"))
    print(f"\nPage loads by who: people/unknown browsers {labels['visitor']}, named crawlers {labels['crawler']}, "
          f"other bots {labels['bot']}, our own dev {labels['dev']}")

    web = [c for c in chats if since <= ts(c["first_seen_at"]) < until]
    print(f"\nWhatsApp chats opened from a website button: {len(web)}")
    for page, n in Counter(c["_page"] for c in web).most_common(8):
        print(f"  {n:3}  {page}")

    ai_s = [s for s in ss if s["src"] == "AI assistant" and s["real"]]
    crawls = [e for e in ev if e["_label"] == "crawler"]
    kinds = Counter()
    for e in crawls:
        p = e.get("params") or {}
        kinds[p.get("bot") or next((t for t in CRAWLER_TOKENS if t in (e.get("ua") or "").lower()), "other")] += 1
    live = [e for e in crawls if (e.get("params") or {}).get("bot_kind") == "ai-user"]
    print(f"\nAI discovery: {len(ai_s)} real visits from AI assistants, {sum(s['contact'] for s in ai_s)} with a tap; "
          f"{len(live)} live page reads by assistants answering someone")
    for name, n in kinds.most_common(10):
        print(f"  {n:5}  {name}")
    if live:
        print("  Pages assistants read live:")
        for path, n in Counter((e.get("path") or "").split("?")[0] for e in live).most_common(8):
            print(f"    {n:3}  {path}")


def website_page(first):
    t = (first or "").strip()
    if not re.match(r"hi voltec!", t, re.I):
        return None
    for pat, name in ((r"price chahiye", "Price page"), (r"size calculator", "Size calculator"),
                      (r"choose the right stabilizer size", "Sizing guide"), (r"clinic|medical", "Medical page"),
                      (r"igbt|scr", "Pre-order page"), (r"showroom", "Showroom / contact"),
                      (r"ke liye stabilizer chahiye", "Machine page")):
        if re.search(pat, t, re.I):
            return name
    m = re.search(r"(?:inquire about|interested in|order)\s+(.+?)[.\n]", t, re.I)
    if m and "your voltage stabilizers" not in m.group(1).lower():
        return "Product: " + m.group(1)[:50]
    return "Website (general)"


def main():
    weeks = int(sys.argv[sys.argv.index("--weeks") + 1]) if "--weeks" in sys.argv else 0
    now = datetime.now(timezone.utc)
    days = max(28, weeks * 7)
    since = (now - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    events = get_all(f"events?select=event,path,referrer,params,ip,ua,org,country,created_at&created_at=gte.{since}&order=created_at.asc")
    for e in events:
        e["_label"], e["_labelled"] = label(e)
    leads = get_all(f"whatsapp_leads?select=wa_id,first_message,first_seen_at,ctwa_clid&first_seen_at=gte.{since}")
    first_by_person = {}
    for l in sorted(leads, key=lambda l: l["first_seen_at"]):
        first_by_person.setdefault(l["wa_id"], l)
    chats = []
    for l in first_by_person.values():
        page = None if l.get("ctwa_clid") else website_page(l.get("first_message"))
        if page:
            chats.append({**l, "_page": page})

    block("Last 7 days", events, chats, now - timedelta(days=7), now)
    block("Last 28 days", events, chats, now - timedelta(days=28), now)

    if weeks:
        print(f"\n=== Weekly, Pakistan (weeks start Monday, PKT) ===")
        print("week         real  taps  AI-visits  web-chats  AI-live-reads")
        ss = sessions(events)
        W = defaultdict(Counter)
        wk = lambda t: (t.astimezone(PKT).date() - timedelta(days=t.astimezone(PKT).weekday())).isoformat()
        for s in ss:
            if s["country"] == "PK" and s["real"]:
                W[wk(s["start"])]["real"] += 1
                W[wk(s["start"])]["taps"] += s["contact"]
                W[wk(s["start"])]["ai"] += s["src"] == "AI assistant"
        for c in chats:
            W[wk(ts(c["first_seen_at"]))]["chats"] += 1
        for e in events:
            if e["_label"] == "crawler" and (e.get("params") or {}).get("bot_kind") == "ai-user":
                W[wk(ts(e["created_at"]))]["live"] += 1
        for w in sorted(W)[-weeks:]:
            c = W[w]
            print(f"{w}  {c['real']:5} {c['taps']:5} {c['ai']:10} {c['chats']:10} {c['live']:14}")


if __name__ == "__main__":
    main()
