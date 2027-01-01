#!/usr/bin/env python3
"""SJW9 Series launch test (2027-01-01, Raheel: "run multiple statics + videos + messaging → then double down on
which brings the most qualified leads" → "Launch them").

9 creatives (5 statics, 3 videos, 1 six-card carousel), each with the ad text for its angle, in BOTH ad sets:
Factories (120251010627890617, AED 30) and SJW9 · Laser & CNC (120251069861490617, AED 20). Click-to-WhatsApp, no price.
Copy: creatives/sjw9-launch/COPY-v3-english.md (Roman Urdu v3). Creatives: creatives/sjw9-launch/ads/out/.

Usage (META_SYSTEM_TOKEN expired → run with META_SYSTEM_TOKEN= so the ads token is used):
  META_SYSTEM_TOKEN= python3 scripts/meta-sjw9-launch.py build | status
State: .data/sjw9-launch.json
"""
import importlib.util, json, pathlib, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("sb", ROOT / "scripts" / "meta-stab-boosts.py")
sb = importlib.util.module_from_spec(spec); spec.loader.exec_module(sb)
api, die, ACT, PAGE = sb.api, sb.die, sb.ACT, sb.PAGE

STATE = ROOT / ".data" / "sjw9-launch.json"
OUT = "creatives/sjw9-launch/ads/out"
ADSETS = {"factories": "120251010627890617", "lasercnc": "120251069861490617"}
WA = "https://api.whatsapp.com/send"
CTA = {"type": "WHATSAPP_MESSAGE", "value": {"app_destination": "WHATSAPP", "link": WA}}

END = ("1995 se government, defence aur Pakistani industry ka bharosa.\n")
TEXT = {
 "A": ("Machine kharaab ho gayi toh?",
       "Machine kharaab ho gayi toh? Repair ka kharcha alag, aur jitne din machine band, utne din production bhi band.\n"
       "Voltage problem production rok deti hai. Nuqsan se pehle hifazat: SJW9 aap ki machines chalti rakhta hai.\n\n"
       "Naya SJW9 Series 3-phase servo stabilizer (50–150 kVA): grid 220V se 490V tak jaye, output 380–400V steady.\n\n"
       "✅ Poori CNC, laser ya production machine ki hifazat\n✅ Over-voltage cut-off, phase failure protection, restart delay\n"
       "✅ Apni factory mein assembly, mazboot local support\n✅ 1 saal warranty\n\n" + END +
       "Machine ka load WhatsApp karein, hum sahi size bata dein gay. Aaj hi lagayein."),
 "B": ("Aik din production band ho gayi toh?",
       "Aik din production band ho gayi toh? Mazdoori bhi deni hai, orders bhi late, aur machine ki repair alag.\n"
       "Voltage problem production rok deti hai. Nuqsan se pehle hifazat: SJW9 aap ki machines chalti rakhta hai.\n\n"
       "Naya SJW9 Series 3-phase servo stabilizer (50–150 kVA): grid 220V se 490V tak jaye, output 380–400V steady.\n\n"
       "✅ Full load par bhi steady output\n✅ Over-voltage cut-off, phase failure protection, restart delay\n"
       "✅ Apni factory mein assembly, mazboot local support\n✅ 1 saal warranty\n\n" + END +
       "Machine ka load WhatsApp karein. Aaj hi lagayein."),
 "C": ("Lagane ke baad kuch hua toh?",
       "Stabilizer lagane ke baad kuch hua toh? Kis ko call karein gay?\n"
       "SJW9 apni factory mein tayyar hota hai, aur hamari apni team aap ke saath rehti hai: pehle sahi size ka mashwara, baad mein service.\n\n"
       "Naya SJW9 Series 3-phase servo stabilizer (50–150 kVA): 9 coils, double boost, har phase ka apna control board.\n\n"
       "✅ Mazboot local support: hamari apni team\n✅ 1 saal warranty\n✅ Grid 220V se 490V tak jaye, output 380–400V steady\n\n" + END +
       "Machine ka load WhatsApp karein, hum sahi size bata dein gay."),
 "D": ("Poori factory band ho gayi toh?",
       "Poori factory band ho gayi toh? Aik voltage problem, aur saari machines ruk jaati hain: mazdoori bhi, orders bhi, repair bhi.\n"
       "SJW9 100–150 kVA: poori factory ke liye aik stabilizer. Grid 220V se 490V tak jaye, output 380–400V steady.\n\n"
       "✅ Har phase ka apna control, 9 coils, double boost\n✅ Over-voltage cut-off, phase failure protection, restart delay\n"
       "✅ Apni factory mein assembly, mazboot local support\n✅ 1 saal warranty\n\n" + END +
       "Factory ka total load WhatsApp karein, hum sahi size bata dein gay. Aaj hi lagayein."),
 "E": ("SJW9 Series · 3-phase servo stabilizer",
       "Naya SJW9 Series: three phase servo motor stabilizer, 50–150 kVA.\n\n"
       "✅ 9 coils: 6 compensator + 3 regulator, double boost\n✅ Pakistan ki grid ke liye: input 220–490V, output 380–400V\n"
       "✅ Imported quality parts, apni factory mein assembly\n✅ 1 saal warranty, mazboot local support\n\n" + END +
       "Machine ka load WhatsApp karein, hum sahi size bata dein gay."),
}
ADS = [  # key, name, kind, file(s), angle
 ("s1", "Static · Machine kharaab", "image", f"{OUT}/sjw9-static-s1.png", "A"),
 ("v2", "Video · CNC/laser machine", "video", f"{OUT}/sjw9-video2-laser-cnc.mp4", "A"),
 ("car", "Carousel · 6 cards", "carousel", [f"{OUT}/sjw9-carousel-c{i}.png" for i in range(1, 7)], "A"),
 ("s3", "Static · Aik jhatka lakhon ka nuqsan", "image", f"{OUT}/sjw9-static-s3.png", "B"),
 ("v1", "Video · Printing press", "video", f"{OUT}/sjw9-video1-production.mp4", "B"),
 ("s2", "Static · Lagane ke baad", "image", f"{OUT}/sjw9-static-s2.png", "C"),
 ("v3", "Video · Inside", "video", f"{OUT}/sjw9-video3-inside.mp4", "C"),
 ("s4", "Static · Poori factory 100–150 kVA", "image", f"{OUT}/sjw9-static-s4.png", "D"),
 ("s5", "Static · Basic SJW9 Series", "image", f"{OUT}/sjw9-static-s5.png", "E"),
]
CARDS = ["Machine kharaab ho gayi toh?", "Aik jhatka, lakhon ka nuqsan", "Poori machine ki hifazat",
         "Khareedne se pehle andar dekhein", "Lagane ke baad kuch hua toh?", "Nuqsan se pehle hifazat"]
GREETING = ("SJW9 Series 3-phase servo stabilizer, 50–150 kVA. CNC, laser aur production machines ki hifazat. "
            "Aap ki machine ka load kitna hai (kW ya kVA)?")
OPTS = ["Price chahiye", "Meri machine ke liye size", "Specs chahiye"]


def welcome():
    # response text must stay in AUTO_ECHO_TEXTS (lib) so the AI does not go quiet
    return {"type": "VISUAL_EDITOR", "version": 2, "landing_screen_type": "welcome_message", "media_type": "text",
            "user_edit": False, "surface": "visual_editor_new",
            "text_format": {"customer_action_type": "ice_breakers", "message": {
                "text": GREETING, "ice_breakers": [{"title": o, "response": "Ji zaroor, main abhi jawab deta hoon."} for o in OPTS],
                "quick_replies": []}}}


def load(): return json.loads(STATE.read_text()) if STATE.exists() else {"creatives": {}, "ads": {}}
def save(s): STATE.write_text(json.dumps(s, indent=1))


def creative(st, key, name, kind, f, angle):
    if st["creatives"].get(key): return st["creatives"][key]
    head, msg = TEXT[angle]; wm = json.dumps(welcome())
    if kind == "image":
        spec = {"page_id": PAGE, "link_data": {"image_hash": sb.upload_image(f), "name": head, "message": msg, "link": WA,
                "call_to_action": CTA, "page_welcome_message": wm}}
    elif kind == "video":
        vid, thumb = sb.upload_video(f); print("  video", vid)
        spec = {"page_id": PAGE, "video_data": {"video_id": vid, "image_url": thumb, "title": head, "message": msg,
                "call_to_action": CTA, "page_welcome_message": wm}}
    else:
        kids = [{"image_hash": sb.upload_image(p), "link": WA, "name": CARDS[i], "call_to_action": CTA} for i, p in enumerate(f)]
        spec = {"page_id": PAGE, "link_data": {"message": msg, "link": WA, "child_attachments": kids, "multi_share_optimized": False,
                "multi_share_end_card": False, "call_to_action": CTA, "page_welcome_message": wm}}
    cr = api(f"{ACT}/adcreatives", "POST", name=f"SJW9 · {name}", object_story_spec=json.dumps(spec))
    if not cr.get("id"): die(f"creative {key}", cr)
    st["creatives"][key] = cr["id"]; save(st); print(f"  creative {key}: {cr['id']}"); return cr["id"]


def cmd_build():
    st = load()
    for key, name, kind, f, angle in ADS:
        cid = creative(st, key, name, kind, f, angle)
        for s, adset in ADSETS.items():
            k = f"{s}:{key}"
            if st["ads"].get(k): continue
            a = api(f"{ACT}/ads", "POST", name=f"SJW9 · {angle} · {name}", adset_id=adset,
                    creative=json.dumps({"creative_id": cid}), status="ACTIVE")
            if not a.get("id"): die(f"ad {k}", a)
            st["ads"][k] = a["id"]; save(st); print(f"  ad {k}: {a['id']}"); time.sleep(2)
    cmd_status()


def cmd_status():
    st = load()
    for s, adset in ADSETS.items():
        a = api(adset, fields="name,effective_status,daily_budget")
        print(f"{a.get('name')}: {a.get('effective_status')} AED {int(a.get('daily_budget', 0))/100:.2f}")
    for k, v in st["ads"].items():
        x = api(v, fields="configured_status,effective_status")
        print(f"   {k}: {x.get('configured_status')} / {x.get('effective_status')}")


if __name__ == "__main__":
    {"build": cmd_build, "status": cmd_status}[sys.argv[1] if len(sys.argv) > 1 else "status"]()
