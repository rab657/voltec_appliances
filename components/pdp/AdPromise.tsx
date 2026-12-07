"use client";
import { useEffect, useState } from "react";
import { captureAdRef } from "@/lib/ad-ref";
import { track } from "@/lib/analytics";

// Ad-matching banner (Raheel, 2026-12-07: "make sure ad promise = what they see on the landing
// page… if source = ad, add a banner"). A visitor who came from a shop-campaign ad sees that ad's
// promise first, in the ad's own words, with the proof one tap away. Everyone else: nothing.
// Keyed by utm_content (scripts/meta-shop-campaign.py ad keys). No price (ad rule).

type Promise = { eye: string; head: string; proof: string };
const PROMISES: Record<string, Promise> = {
  fear: {
    eye: "Solar inverter wale dhyan dein",
    head: "Inverter trip ya kharaab honay se pehlay — yeh lagwa lein.",
    proof: "Grid 281V par bhi Voltec SVC-10KVA (INV) inverter ko steady 220V deta hai. 300V tak control.",
  },
  r2: {
    eye: "Stabilizer ke baghair vs saath",
    head: "Grid 280V ho, phir bhi inverter chalta rahe.",
    proof: "Baghair stabilizer inverter trip. Voltec ke saath inverter ko 220V — aur woh chalta rehta hai.",
  },
  r1: {
    eye: "Yeh kahan lagta hai",
    head: "Grid aur inverter ke beech — trip khatam.",
    proof: "Voltage high ya low, inverter ko steady 220V milta hai. Hybrid aur on-grid, dono par.",
  },
  r3: {
    eye: "Andar ka asli system",
    head: "Voltage upar neeche ho, output 220V rehta hai.",
    proof: "Control board, servo motor aur carbon brush, double coil — neeche khud dekhein.",
  },
  r4: {
    eye: "Har tarah ke inverter ke liye",
    head: "Aap ke inverter ka sahi size.",
    proof: "6 kW tak: SVC-10KVA (INV). 6 se 10 kW: SVC-15KVA (INV). Bara ho to WhatsApp par poochein.",
  },
  r5: {
    eye: "Lahore ka real install",
    head: "Grid par 267V tha — inverter ko 223V mila.",
    proof: "Asli ghar, asli reading. Yehi unit aap ke liye.",
  },
  reel: {
    eye: "Live test",
    head: "Input 109V se 282V tak — output 219V–228V.",
    proof: "Video mein khud dekhein: voltage jitna bhi upar neeche ho, inverter ko 220V.",
  },
};
const SHOWN_ON = new Set(["vt-svc-10k-inv", "vt-svc-15k-inv"]);

export default function AdPromise({ productId }: { productId: string }) {
  const [p, setP] = useState<(Promise & { key: string }) | null>(null);

  useEffect(() => {
    if (!SHOWN_ON.has(productId)) return;
    // Read the link itself too: this page's effect runs before the layout's AdRefTracker saves it.
    const { ref } = captureAdRef();
    const key = ref?.campaign === "svc10inv-shop" ? ref.content || "" : "";
    const found = PROMISES[key];
    if (!found) return;
    setP({ ...found, key });
    track("ad_promise_view", { ad: key, product: productId });
  }, [productId]);

  if (!p) return null;
  return (
    <div className="p2-adpromise" role="note">
      <div className="p2-adpromise-text">
        <p className="p2-adpromise-eye mono"><i aria-hidden="true" />{p.eye}</p>
        <p className="p2-adpromise-head">{p.head}</p>
        <p className="p2-adpromise-proof">{p.proof}</p>
      </div>
      <a className="p2-adpromise-cta" href="#live" onClick={() => track("ad_promise_click", { ad: p.key, product: productId })}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>
        Live test dekhein
      </a>
    </div>
  );
}
