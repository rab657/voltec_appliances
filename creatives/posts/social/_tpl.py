import sys, pathlib
TPL = """<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;1,6..72,500&family=Plus+Jakarta+Sans:wght@500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
:root{--navy:#16265F;--red:#A82C28;--green:#1FA855;--cream:#FBFAF7;--muted:#5B6478;--rule:#E3E1DA}
body{width:1080px;height:1350px;background:var(--cream);font-family:"Plus Jakarta Sans",sans-serif;color:var(--navy);position:relative;overflow:hidden}
.top{position:absolute;top:84px;left:104px;right:104px;display:flex;justify-content:space-between;align-items:center}
.top img{height:46px}
.since{font-family:"IBM Plex Mono",monospace;font-size:18px;font-weight:600;letter-spacing:.18em;color:var(--muted)}
.head{position:absolute;top:186px;left:104px;right:104px}
.eyebrow{font-family:"IBM Plex Mono",monospace;font-size:19px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:var(--red)}
h1{font-family:"Newsreader",serif;font-weight:600;font-size:84px;line-height:1.0;letter-spacing:-.02em;margin-top:18px}
h1 em{font-style:italic;font-weight:500;color:var(--red)}
.sub{font-size:26px;font-weight:500;line-height:1.45;color:var(--muted);margin-top:22px;max-width:820px}
.photo{position:absolute;left:104px;right:104px;top:__PHOTOTOP__px;height:__PHOTOH__px;border-radius:28px;overflow:hidden;background:__PHOTOBG__}
.photo img{width:100%;height:100%;object-fit:__FIT__;object-position:__POS__;mix-blend-mode:__BLEND__}
.vals{position:absolute;left:104px;right:104px;top:__VALTOP__px;display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid var(--rule);padding-top:22px}
.v b{display:block;font-family:"Newsreader",serif;font-weight:600;font-size:38px;letter-spacing:-.01em;line-height:1.05}
.v span{display:block;font-size:17px;font-weight:600;color:var(--muted);margin-top:6px}
.foot{position:absolute;left:104px;right:104px;bottom:80px;display:flex;justify-content:space-between;align-items:center}
.pill{background:var(--green);color:#fff;font-weight:700;font-size:24px;border-radius:999px;padding:16px 28px;display:inline-flex;align-items:center;gap:12px}
.pill svg{width:24px;height:24px}
.site{font-size:20px;font-weight:600;color:var(--muted)}
</style></head><body>
<div class="top"><img src="../../assets/voltec-logo.png" alt=""><div class="since">SINCE 1995</div></div>
<div class="head"><div class="eyebrow">__EYEBROW__</div><h1>__H1__</h1><div class="sub">__SUB__</div></div>
<div class="photo"><img src="__IMG__" alt=""></div>
<div class="vals">__VALS__</div>
<div class="foot"><div class="pill"><svg viewBox="0 0 32 32" fill="#fff"><path d="M16 3C9 3 3.5 8.5 3.5 15.5c0 2.4.7 4.6 1.8 6.5L3 29l7.2-2.3c1.8 1 3.9 1.5 5.8 1.5 7 0 12.5-5.5 12.5-12.5S23 3 16 3z"/></svg>WhatsApp 0321 1644447</div><div class="site">voltecappliances.com</div></div>
</body></html>"""
def build(name, eyebrow, h1, sub, img, vals, phototop=478, photoh=548, fit="cover", pos="center", bg="#EEE", blend="normal"):
    v = "".join(f'<div class="v"><b>{a}</b><span>{b}</span></div>' for a, b in vals)
    html = (TPL.replace("__EYEBROW__", eyebrow).replace("__H1__", h1).replace("__SUB__", sub).replace("__IMG__", img).replace("__VALS__", v)
            .replace("__PHOTOTOP__", str(phototop)).replace("__PHOTOH__", str(photoh)).replace("__VALTOP__", str(phototop + photoh + 40))
            .replace("__FIT__", fit).replace("__POS__", pos).replace("__PHOTOBG__", bg).replace("__BLEND__", blend))
    pathlib.Path(f"posts/social/{name}.html").write_text(html)

V = [("220V", "Har waqt steady output"), ("Low + High", "Dono voltage se protection"), ("1 saal", "Warranty")]
build("cnc-247", "Voltec Servo Motor Stabilizer", "CNC chalay 24/7.<br><em>Voltage jo bhi ho.</em>",
      "Har waqt steady 220V. Job beech mein nahi rukti.",
      "../../assets/social/scene-cnc.png", V, pos="center 84%")
build("medical-247", "Voltec Servo Motor Stabilizer", "Har test, waqt par.<br><em>Voltage jo bhi ho.</em>",
      "Ultrasound, X&#8209;ray aur lab — har waqt steady 220V.",
      "../../assets/social/scene-med.png", V, pos="center 60%")
build("eve-cells", "EVE LF100LA · Lithium Cell", "Original EVE cell.<br><em>Test report ke saath.</em>",
      "Authorised EVE distributor — Lahore se poore Pakistan mein.",
      "../../../public/assets/cells/cell-2.webp", [("3.2V · 100Ah", "LF100LA, LiFePO4"), ("Grade A", "Original EVE"), ("QR", "Har cell traceable")],
      fit="contain", bg="linear-gradient(180deg,#F3F0EA,#E6E1D6)", blend="multiply")
