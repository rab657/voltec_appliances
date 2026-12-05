"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCart } from "./CartProvider";
import { track } from "@/lib/analytics";
import { VOLTEC_WHATSAPP } from "@/lib/wa-link";
import {
  fmtRs, LOW_LABEL, PK_CITIES, qualifyLine, recommend, SIZE_LABEL, USE_LABEL,
  type FitLow, type FitSize, type FitUse, type Qualify,
} from "@/lib/shop";
import { WhatsAppIcon } from "@/components/icons";

// Fit questionnaire (Raheel, 2026-12-05): "kis liay lagana hai? input voltage? city — so we get
// qualified leads only". Opens on Add to cart / Buy now until answered; four taps, then the right
// model and version (or WhatsApp for factory / >10 kW / not sure). Answers ride with the cart and
// the order, so Ops and the WhatsApp AI see them.

type Step = 0 | 1 | 2 | 3 | 4; // use · size · voltage · city · result

const USES: { k: FitUse; t: string; d: string; i: string }[] = [
  { k: "solar", t: "Solar inverter", d: "Hybrid ya on-grid inverter", i: "☀️" },
  { k: "home", t: "Ghar", d: "AC, fridge, ghar ka load", i: "🏠" },
  { k: "shop", t: "Dukaan / office", d: "Computers, AC, machines", i: "🏪" },
  { k: "factory", t: "Factory / machine", d: "CNC, laser, 3-phase", i: "🏭" },
];

export default function FitQuiz() {
  const { fitIntent, closeFit, qualify, setQualify, add, setOpen, cartId } = useCart();
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [use, setUse] = useState<FitUse | null>(null);
  const [size, setSize] = useState<FitSize | null>(null);
  const [low, setLow] = useState<FitLow | null>(null);
  const [city, setCity] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const open = !!fitIntent;
  const finished = useRef(false);

  // Every answer is recorded (Raheel, 2026-12-05: "record the answers… so we know what people are
  // entering"): one first-party event per tap, keyed by the cart id (fid) so a person's answers group
  // together in Ops, including people who stop halfway or go to WhatsApp.
  const rec = (event: string, extra: Record<string, unknown> = {}) =>
    track(event, { fid: cartId, from: fitIntent?.from, product: fitIntent?.productId, use, size, low, ...extra });

  // Fresh start each time it opens (pre-filled with any earlier answers).
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setUse(qualify?.use ?? null);
    setSize(qualify?.size ?? null);
    setLow(qualify?.low ?? null);
    setCity(qualify?.city ?? "");
    finished.current = false;
    track("fit_open", { fid: cartId, from: fitIntent?.from, product: fitIntent?.productId, returning: !!qualify });
    if (!qualify?.city) {
      fetch("/api/cart?hint=1").then((r) => r.json()).then((d) => d.city && setCity((c) => c || d.city)).catch(() => {});
    }
    setTimeout(() => panel.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && quit();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const q: Qualify | null = use && size && low && city.trim() ? { use, size, low, city: city.trim() } : null;
  const fit = useMemo(() => (q ? recommend(q) : null), [q?.use, q?.size, q?.low, q?.city]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !fitIntent) return null;

  function quit() {
    if (!finished.current) track("fit_quit", { fid: cartId, from: fitIntent?.from, step, use, size, low, city: city.trim() || undefined });
    closeFit();
  }

  const next = (s: Step) => setStep(s);
  const pickUse = (u: FitUse) => {
    setUse(u);
    rec("fit_answer", { q: "use", a: u, use: u });
    if (u === "factory") { setSize("l"); setLow("unsure"); next(3); } else next(1);
  };
  const finish = () => {
    if (!q) return;
    setQualify(q);
    const f = recommend(q);
    finished.current = true;
    rec("fit_complete", { use: q.use, size: q.size, low: q.low, city: q.city, typed_city: city, mode: fitIntent.mode,
      fit: f.kind === "model" ? f.model.id : "whatsapp", fit_version: f.kind === "model" ? f.version.label : undefined,
      fit_price: f.kind === "model" ? f.version.price : undefined, other_model: f.kind === "model" && !!fitIntent.productId && f.model.id !== fitIntent.productId });
    next(4);
  };
  const buy = (mode: "cart" | "buy") => {
    if (!fit || fit.kind !== "model") return;
    const m = fit.model, v = fit.version;
    rec("fit_take", { choice: mode, fit: m.id, fit_version: v.label, value: v.price * fitIntent.qty, city: city.trim() });
    add({ id: m.id, version: v.label, versionNote: v.note, name: m.name, model: m.model, price: v.price, qty: fitIntent.qty, image: m.image, href: m.href }, { from: `fit-${fitIntent.from}`, silent: true });
    closeFit();
    if (mode === "buy") router.push("/checkout");
    else setOpen(true);
  };
  const waText = q
    ? `Hi Voltec! Mujhe sahi stabilizer chahiye.\nKis liye: ${USE_LABEL[q.use]}\n${q.use === "solar" ? "Inverter" : "Load"}: ${SIZE_LABEL[q.size]}\nSab se kam voltage: ${LOW_LABEL[q.low]}\nCity: ${q.city}`
    : "Hi Voltec! Mujhe sahi stabilizer chahiye.";
  const wa = `https://wa.me/${VOLTEC_WHATSAPP}?text=${encodeURIComponent(waText)}`;
  const otherModel = fit?.kind === "model" && fitIntent.productId && fit.model.id !== fitIntent.productId;

  const total = 4;
  return (
    <div className="fq-shade" onClick={quit}>
      <div ref={panel} className="fq" role="dialog" aria-modal="true" aria-label="Sahi model chunein" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="fq-head">
          {step > 0 && step < 4 ? (
            <button type="button" className="fq-back" onClick={() => setStep((use === "factory" && step === 3 ? 0 : step - 1) as Step)} aria-label="Back">←</button>
          ) : <span />}
          <p className="fq-eye mono">{step < 4 ? `Sahi model · ${step + 1}/${total}` : "Aap ke liye"}</p>
          <button type="button" className="fq-x" onClick={quit} aria-label="Close">
            <svg viewBox="0 0 20 20" width="16" height="16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M5 5l10 10M15 5L5 15" /></svg>
          </button>
        </div>
        {step < 4 && <div className="fq-bar"><i style={{ width: `${((step + 1) / total) * 100}%` }} /></div>}

        {step === 0 && (
          <div className="fq-body">
            <h2>Stabilizer kis liye lagana hai?</h2>
            <p className="fq-sub">4 chhotay sawal — taake aap ko bilkul sahi model mile.</p>
            <div className="fq-grid">
              {USES.map((u) => (
                <button key={u.k} type="button" className={`fq-tile ${use === u.k ? "is-on" : ""}`} onClick={() => pickUse(u.k)}>
                  <span className="fq-ic" aria-hidden="true">{u.i}</span>
                  <b>{u.t}</b>
                  <span>{u.d}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="fq-body">
            <h2>{use === "solar" ? "Inverter kitne kW ka hai?" : "Kitna load chalana hai?"}</h2>
            <p className="fq-sub">{use === "solar" ? "Inverter ke sticker par likha hota hai (jaise 6 kW, 8 kW)." : "Jo cheezein aik saath chalengi, un ka kul load."}</p>
            <div className="fq-list">
              {(["s", "m", "l", "unsure"] as FitSize[]).map((k) => (
                <button key={k} type="button" className={`fq-row ${size === k ? "is-on" : ""}`} onClick={() => { setSize(k); rec("fit_answer", { q: "size", a: k, size: k }); next(2); }}>
                  <b>{SIZE_LABEL[k]}</b>
                  <span>{k === "s" ? (use === "solar" ? "3, 4, 5, 6 kW inverter" : "Normal ghar / chhoti dukaan") : k === "m" ? (use === "solar" ? "8 ya 10 kW inverter" : "Bara ghar / office") : k === "l" ? "Hum load dekh kar batayein gay" : "Koi baat nahi — hum madad karein gay"}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="fq-body">
            <h2>Aap ke han voltage sab se kam kitna jata hai?</h2>
            <p className="fq-sub">Is se version tay hota hai. Meter ya UPS par dekh sakte hain.</p>
            <div className="fq-list">
              {(["above140", "below140", "unsure"] as FitLow[]).map((k) => (
                <button key={k} type="button" className={`fq-row ${low === k ? "is-on" : ""}`} onClick={() => { setLow(k); rec("fit_answer", { q: "low", a: k, low: k }); next(3); }}>
                  <b>{k === "above140" ? "140V se upar" : k === "below140" ? "140V se neeche (100V tak)" : "Pata nahi"}</b>
                  <span>{k === "above140" ? "Aksar shehron mein" : k === "below140" ? "Bohat low voltage wale ilaqe" : "Hum aam version suggest karein gay"}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="fq-body">
            <h2>Aap kis city mein hain?</h2>
            <p className="fq-sub">Delivery poore Pakistan mein — Lahore apni team, baqi cities cargo.</p>
            <input className="fq-input" list="fq-cities" autoComplete="address-level2" placeholder="Jaise Karachi" value={city} onChange={(e) => setCity(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && q && finish()} autoFocus />
            <datalist id="fq-cities">{PK_CITIES.map((c) => <option key={c} value={c} />)}</datalist>
            <div className="fq-chips">
              {["Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar"].map((c) => (
                <button key={c} type="button" className={city === c ? "is-on" : ""} onClick={() => setCity(c)}>{c}</button>
              ))}
            </div>
            <button type="button" className="fq-go" disabled={!q} onClick={finish}>Mera model dikhayein →</button>
          </div>
        )}

        {step === 4 && fit && q && (
          <div className="fq-body">
            {fit.kind === "model" ? (
              <>
                <div className="fq-result">
                  <span className="fq-img"><Image src={fit.model.image} alt={fit.model.model} width={150} height={190} sizes="150px" /></span>
                  <div>
                    <p className="fq-match mono">✓ Aap ke liye sahi</p>
                    <h2 className="fq-model">{fit.model.model}</h2>
                    <p className="fq-ver">{fit.version.label} · {fit.version.note}</p>
                    <p className="fq-price">{fmtRs(fit.version.price * fitIntent.qty)}{fitIntent.qty > 1 ? ` (${fitIntent.qty} units)` : ""}</p>
                  </div>
                </div>
                <p className="fq-why">{fit.why}</p>
                {otherModel && <p className="fq-note">Jo model aap dekh rahe thay woh aap ke load ke liye sahi nahi — yeh behtar rahega.</p>}
                <div className="fq-ctas">
                  <button type="button" className="p2-buy" onClick={() => buy("buy")}>Buy now <span>· {fmtRs(fit.version.price * fitIntent.qty)}</span></button>
                  <button type="button" className="p2-add" onClick={() => buy("cart")}>Add to cart</button>
                </div>
              </>
            ) : (
              <>
                <p className="fq-match mono is-wa">Hum aap ka size khud batayein gay</p>
                <h2>WhatsApp par 1 minute mein sahi model</h2>
                <p className="fq-why">{fit.why}</p>
                <a className="fq-wa" href={wa} target="_blank" rel="noopener" onClick={() => { rec("fit_take", { choice: "whatsapp", city: q.city }); track("whatsapp_click", { from: "fit", use: q.use, size: q.size }); closeFit(); }}>
                  <WhatsAppIcon size={18} /> WhatsApp par poochein
                </a>
              </>
            )}
            <p className="fq-summary">{qualifyLine(q)} · <button type="button" onClick={() => setStep(0)}>Badlein</button></p>
            {fit.kind === "model" && (
              <a className="ct-wa" href={wa} target="_blank" rel="noopener" onClick={() => { rec("fit_take", { choice: "whatsapp-question", city: q.city }); track("whatsapp_click", { from: "fit-result" }); }}>
                <WhatsAppIcon size={15} /> Pehle sawal poochna hai? WhatsApp karein
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
