"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { whatsappLink } from "@/lib/products";
import { track } from "@/lib/analytics";
import { WhatsAppIcon } from "@/components/icons";
import { useI18n } from "@/components/I18nProvider";

// Homepage hero (2026-12-03). One Fronus-style brand slide (giant VOLTEC word),
// then Inverex-style product slides: a plain "product for use" heading, one line,
// WhatsApp, and a product card. Raheel's headings: "Servo motor stabilizer for
// solar inverter", "EVE Grade A Cells for Lithium Battery", "Servo motor
// stabilizer for CNC machines". Copy lives in i18n (hm.*).
//
// Each scene is drawn in a "stage" box sized and offset in JS (cover + focal
// point, optional desktop zoom) so the gold energy line (SVG in image pixels)
// stays pinned to the product at every screen size.

type Pt = [number, number];
interface Scene {
  img: string;
  W: number;
  H: number;
  z?: number; // desktop zoom, to move the product clear of the text
  fx: number;
  fy: number;
  mfx: number; // phone focal point
  mfy: number;
  lines: Pt[][]; // percent of image
  alt: string;
}
type SlideKey = "brand" | "solar" | "cells" | "cnc";
interface Slide {
  key: SlideKey;
  scene: Scene;
  href?: string;
  thumb?: string;
  thumbAlt?: string;
  model?: string;
  product?: string; // WhatsApp prefill
}

const DUR = 7500;

const SLIDES: Slide[] = [
  {
    key: "brand",
    scene: {
      img: "/assets/home/scene-brand.jpg", W: 2000, H: 1341, z: 1.12, fx: 0.78, fy: 0.5, mfx: 0.72, mfy: 0.5,
      lines: [[[74.2, 62.5], [74.2, 41.5]], [[66, 33], [59.6, 33]]],
      alt: "Voltec SVC-10KVA servo stabilizer connected to a solar inverter in a Lahore home",
    },
  },
  {
    key: "solar",
    scene: {
      img: "/assets/home/scene-solar.jpg", W: 2000, H: 1341, fx: 0.5, fy: 0.5, mfx: 0.48, mfy: 0.5,
      lines: [[[88, 62], [88, 26], [47.6, 26]], [[42.4, 52], [42.4, 41]]],
      alt: "Voltec SVC-10KVA servo stabilizer under a hybrid solar inverter",
    },
    href: "/products/vt-svc-10k-inv",
    thumb: "/assets/solar/svc10-solar-studio.jpg",
    thumbAlt: "Voltec SVC-10KVA (INV) stabilizer for solar inverter",
    model: "SVC-10KVA (INV)",
    product: "SVC-10KVA (INV) servo stabilizer for solar inverter",
  },
  {
    key: "cells",
    scene: {
      img: "/assets/home/scene-cells.jpg", W: 2000, H: 1341, fx: 0.5, fy: 0.5, mfx: 0.72, mfy: 0.5,
      lines: [[[55, 46.5], [81, 44]]],
      alt: "EVE LF100LA lithium cells on a battery workbench",
    },
    href: "/products/vt-eve-lf100",
    thumb: "/assets/cells/cell-2.webp",
    thumbAlt: "EVE LF100LA lithium cell",
    model: "EVE LF100LA, 3.2V 100Ah",
    product: "EVE LF100LA lithium cells",
  },
  {
    key: "cnc",
    scene: {
      img: "/assets/home/scene-cnc.jpg", W: 2000, H: 1341, z: 1.12, fx: 0.78, fy: 0.5, mfx: 0.66, mfy: 0.5,
      lines: [[[64, 37], [64, 8], [16, 29]]],
      alt: "Voltec SJW-60KVA three-phase stabilizer in a CNC workshop",
    },
    href: "/products/vt-ind-60k",
    thumb: "/assets/industrial/sjw60k-1.webp",
    thumbAlt: "Voltec SJW-60KVA three-phase stabilizer",
    product: "SJW-60KVA three-phase stabilizer for CNC machines",
  },
];

interface Box { l: number; t: number; w: number; h: number; s: number }

const pts = (d: Scene, l: Pt[]) =>
  "M" + l.map(([x, y]) => `${(x / 100) * d.W},${(y / 100) * d.H}`).join(" L");

export default function HomeHero() {
  const { t } = useI18n();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  // Bumped on resume so the progress bar restarts with the timer.
  const [run, setRun] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [reduce, setReduce] = useState(false);
  const [boxes, setBoxes] = useState<(Box | null)[]>(() => SLIDES.map(() => null));
  // The energy line only shows once the photo under it has loaded.
  const [loaded, setLoaded] = useState<boolean[]>(() => SLIDES.map(() => false));
  const hero = useRef<HTMLElement>(null);
  const scenes = useRef<(HTMLDivElement | null)[]>([]);
  const x0 = useRef<number | null>(null);
  const n = SLIDES.length;

  // Size each scene's stage: cover the box, honour the focal point, keep the
  // energy line on the product.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 860px)");
    const measure = () => {
      setBoxes(
        SLIDES.map((sl, k) => {
          const el = scenes.current[k];
          if (!el) return null;
          const cw = el.clientWidth;
          const ch = el.clientHeight;
          if (!cw || !ch) return null;
          const d = sl.scene;
          const mob = mq.matches;
          const s = Math.max(cw / d.W, ch / d.H) * (mob ? 1 : d.z ?? 1);
          const w = d.W * s;
          const h = d.H * s;
          const fx = mob ? d.mfx : d.fx;
          const fy = mob ? d.mfy : d.fy;
          const l = -Math.min(Math.max(fx * w - cw / 2, 0), w - cw);
          const tp = -Math.min(Math.max(fy * h - ch / 2, 0), h - ch);
          return { l, t: tp, w, h, s };
        }),
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (hero.current) ro.observe(hero.current);
    mq.addEventListener("change", measure);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", measure);
    };
  }, []);

  useEffect(() => {
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(rm.matches);
    const onVis = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Auto-advance; stops while hovered/focused, when the tab is hidden, or for
  // reduced motion.
  useEffect(() => {
    if (paused || hidden || reduce) return;
    const id = setTimeout(() => setI((v) => (v + 1) % n), DUR);
    return () => clearTimeout(id);
  }, [i, paused, hidden, reduce, n]);

  const go = (k: number) => setI(((k % n) + n) % n);

  const slideLabel = (k: number) =>
    t("hm.slideN").replace("{n}", String(k + 1)).replace("{total}", String(n));

  return (
    <section
      ref={hero}
      className={`hs-hero ${paused ? "is-paused" : ""}`}
      aria-roledescription="carousel"
      aria-label={t("hm.slides")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => { setPaused(false); setRun((r) => r + 1); }}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) { setPaused(false); setRun((r) => r + 1); }
      }}
      onPointerDown={(e) => {
        x0.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (x0.current === null) return;
        const dx = e.clientX - x0.current;
        x0.current = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? i + 1 : i - 1);
      }}
    >
      {SLIDES.map((sl, k) => {
        const d = sl.scene;
        const box = boxes[k];
        const on = k === i;
        return (
          <div
            key={sl.key}
            className={`hs ${sl.key === "brand" ? "is-brand" : "is-prod"} ${on ? "on" : ""}`}
            role="group"
            aria-roledescription="slide"
            aria-label={slideLabel(k)}
            aria-hidden={!on}
            inert={!on}
          >
            <div className="hs-scene" ref={(el) => { scenes.current[k] = el; }}>
              <div
                className={`hs-stage ${box && loaded[k] ? "" : "is-pending"}`}
                style={box ? { left: box.l, top: box.t, width: box.w, height: box.h } : undefined}
              >
                <Image
                  src={d.img}
                  alt={d.alt}
                  fill
                  sizes="(max-width: 860px) 200vw, 115vw"
                  preload={k === 0}
                  className="hs-img"
                  onLoad={() => setLoaded((v) => (v[k] ? v : v.map((x, j) => (j === k ? true : x))))}
                  style={{ objectPosition: `${(box ? 0.5 : d.fx) * 100}% ${(box ? 0.5 : d.fy) * 100}%` }}
                />
                <svg className="hs-lines" viewBox={`0 0 ${d.W} ${d.H}`} preserveAspectRatio="none" aria-hidden="true">
                  {d.lines.map((l, j) => {
                    const p = pts(d, l);
                    const e = l[l.length - 1];
                    return (
                      <g key={j}>
                        <path className="hs-flow is-halo" d={p} vectorEffect="non-scaling-stroke" />
                        <path className="hs-flow is-core" d={p} vectorEffect="non-scaling-stroke" />
                        <path className="hs-flow is-run" d={p} vectorEffect="non-scaling-stroke" />
                        <circle className="hs-node" cx={(e[0] / 100) * d.W} cy={(e[1] / 100) * d.H} r={box ? 5 / box.s : 6} />
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
            <div className="hs-shade" />

            {sl.key === "brand" ? (
              <div className="hs-content">
                <div className="hs-btext">
                  <p className="hs-eye">{t("hm.brand.eye")}</p>
                  <p className="hs-line">{t("hm.brand.line")}</p>
                  <a href="#range" className="hs-explore">
                    {t("hm.explore")} <i aria-hidden="true">→</i>
                  </a>
                </div>
                <div className="hs-word" aria-hidden="true">
                  VOLTEC
                  <span className="hs-badge">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/assets/logo.png" alt="" />
                  </span>
                </div>
              </div>
            ) : (
              <div className="hs-content">
                <div className="hs-copy">
                  <h2>{t(`hm.${sl.key}.t`)}</h2>
                  <p>{t(`hm.${sl.key}.d`)}</p>
                  <a
                    className="hs-wa"
                    href={whatsappLink(sl.product)}
                    target="_blank"
                    rel="noopener"
                    onClick={() =>
                      track("whatsapp_click", { product: sl.product || "general", channel: "whatsapp", from: "home-hero" })
                    }
                  >
                    <WhatsAppIcon /> {t("cta.whatsapp")}
                  </a>
                </div>
                <Link
                  href={sl.href!}
                  className="hs-card"
                  onClick={() => track("hero_slide_click", { slide: sl.key })}
                >
                  <Image src={sl.thumb!} alt={sl.thumbAlt!} width={144} height={144} sizes="(max-width: 860px) 96px, 144px" />
                  <span>
                    <small>{t(`hm.${sl.key}.k`)}</small>
                    <b>{sl.model ?? t(`hm.${sl.key}.n`)}</b>
                    <em>{t("hm.view")} ↗</em>
                  </span>
                </Link>
              </div>
            )}
          </div>
        );
      })}

      <div className="hs-dots" role="group" aria-label={t("hm.slides")}>
        {SLIDES.map((sl, k) => (
          <button
            key={sl.key}
            type="button"
            className={k === i ? "on" : k < i ? "done" : ""}
            aria-label={slideLabel(k)}
            aria-current={k === i}
            onClick={() => go(k)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") go(i + 1);
              if (e.key === "ArrowLeft") go(i - 1);
            }}
          >
            <i key={k === i ? `on-${i}-${run}` : "off"} />
          </button>
        ))}
      </div>
    </section>
  );
}
