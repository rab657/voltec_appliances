"use client";
import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/I18nProvider";

// Homepage products section (2026-12-03), replacing the five tall range bands.
// Fronus-style: three big tinted cards for the main lines with real product
// photos; Inverex-style rows with arrows for the rest. On phones the cards are a
// swipeable row with arrow buttons and position dots. Raheel: "I like the
// products section now - good."

type Tint = "servo" | "ind" | "cell" | "avr" | "part";

export default function HomeRange() {
  const { t } = useI18n();
  const cards: { key: string; href: string; img: string; alt: string; tint: Tint; p: string; chips: string[] }[] = [
    {
      key: "servo", href: "/products?range=svc", img: "/assets/home/r-servo.jpg", alt: "Voltec SVC-10KVA servo stabilizer",
      tint: "servo", p: t("rg.servo.p"), chips: [t("mn.servo.s"), t("rg.single"), t("rg.warranty")],
    },
    {
      key: "ind", href: "/products?range=industrial", img: "/assets/home/r-sjw75.jpg", alt: "Voltec SJW-75KVA three-phase servo stabilizer",
      tint: "ind", p: t("rg.ind.p"), chips: [t("rg.three"), t("rg.sjw"), t("rg.instock60")],
    },
    {
      key: "cells", href: "/products/vt-eve-lf100", img: "/assets/home/r-cell.jpg", alt: "EVE LF100LA lithium cell",
      tint: "cell", p: t("rg.cells.p"), chips: ["EVE LF100LA", "3.2V 100Ah", t("rg.carton")],
    },
  ];

  const scroller = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);

  const sync = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    // The card whose start edge sits nearest the scroller's start (works in RTL too).
    const cs = getComputedStyle(el);
    const rtl = cs.direction === "rtl";
    const pad = parseFloat(cs.paddingInlineStart) || 0;
    const er = el.getBoundingClientRect();
    const start = rtl ? er.right - pad : er.left + pad;
    let best = 0;
    let bd = Infinity;
    Array.from(el.children).forEach((c, k) => {
      const r = c.getBoundingClientRect();
      const dd = Math.abs((rtl ? r.right : r.left) - start);
      if (dd < bd) { bd = dd; best = k; }
    });
    setCur(best);
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { el.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [sync]);

  const to = (k: number) => {
    const el = scroller.current;
    if (!el) return;
    const c = el.children[Math.max(0, Math.min(cards.length - 1, k))] as HTMLElement | undefined;
    if (!c) return;
    // Scroll by the distance between the card's start edge and the scroller's
    // start (after padding). The browser clamps at the end, so the last card,
    // which can't reach the start, still scrolls fully into view. RTL-safe.
    const cs = getComputedStyle(el);
    const rtl = cs.direction === "rtl";
    const pad = parseFloat(cs.paddingInlineStart) || 0;
    const er = el.getBoundingClientRect();
    const r = c.getBoundingClientRect();
    const delta = rtl ? r.right - (er.right - pad) : r.left - (er.left + pad);
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: delta, behavior: smooth ? "smooth" : "auto" });
  };

  return (
    <section className="hm-range" id="range">
      <div className="container">
        <div className="hm-rhead">
          <div>
            <h2>{t("rg.t")}</h2>
            <p>{t("rg.d")}</p>
          </div>
          <Link href="/products" className="hm-allp">
            {t("cta.allproducts")} <i aria-hidden="true">→</i>
          </Link>
        </div>

        <div className="hm-rcards" ref={scroller}>
          {cards.map((c) => (
            <Link key={c.key} href={c.href} className={`hm-rc t-${c.tint}`}>
              <span className="hm-go" aria-hidden="true">→</span>
              <div className="hm-pic">
                <Image src={c.img} alt={c.alt} width={420} height={320} sizes="(max-width: 860px) 80vw, 30vw" />
              </div>
              <h3>{t(`mn.${c.key}.t`)}</h3>
              <p>{c.p}</p>
              <div className="hm-chips">
                {c.chips.map((ch) => (
                  <span key={ch}>{ch}</span>
                ))}
              </div>
            </Link>
          ))}
        </div>

        <div className="hm-rctl">
          <div className="hm-pg" aria-hidden="true">
            {cards.map((c, k) => (
              <i key={c.key} className={k === cur ? "on" : ""} />
            ))}
          </div>
          <div className="hm-bt">
            <button type="button" aria-label={t("rg.prev")} disabled={cur === 0} onClick={() => to(cur - 1)}>
              ←
            </button>
            <button type="button" aria-label={t("rg.next")} disabled={cur === cards.length - 1} onClick={() => to(cur + 1)}>
              →
            </button>
          </div>
        </div>

        <div className="hm-rows">
          <Link href="/products?range=avr" className="hm-rr">
            <span className="hm-t t-avr"><Image src="/assets/home/r-avr.png" alt="" width={64} height={64} /></span>
            <span><b>{t("mn.avr.t")}</b><span>{t("mn.avr.d")}</span></span>
            <span className="hm-a" aria-hidden="true">→</span>
          </Link>
          <Link href="/products?cat=parts" className="hm-rr">
            <span className="hm-t t-part"><Image src="/assets/home/r-relay.png" alt="" width={64} height={64} /></span>
            <span><b>{t("mn.parts.t")}</b><span>{t("mn.parts.d")}</span></span>
            <span className="hm-a" aria-hidden="true">→</span>
          </Link>
          <Link href="/products" className="hm-rr is-dark">
            <span className="hm-t">
              <span className="hm-thumbs">
                <Image src="/assets/home/r-servo.jpg" alt="" width={30} height={30} />
                <Image src="/assets/home/r-cell.jpg" alt="" width={30} height={30} />
              </span>
            </span>
            <span><b>{t("cta.allproducts")}</b><span>{t("rg.all.d")}</span></span>
            <span className="hm-a" aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
