"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { whatsappLink } from "@/lib/wa-link";
import { SITE } from "@/lib/site";
import { track } from "@/lib/analytics";
import { LOCALES, LOCALE_COOKIE } from "@/lib/i18n-core";
import { SIZING_PUBLIC } from "@/lib/sizing-flag";
import { WhatsAppIcon } from "./icons";
import { CartButton } from "./cart/CartDrawer";
import { useI18n } from "./I18nProvider";
import LanguageSwitcher from "./LanguageSwitcher";

// Site header (home redesign, 2026-12-03). Raheel: "we also have all products,
// resources etc so make sure we manage it" + "everything needs to be super mobile
// optimized". Three menus (Products with picture cards, Solutions, Resources),
// then About and Contact. On the homepage it floats over the hero; everywhere
// else it is a solid dark bar. Below 1080px the menus collapse into a full-screen
// sheet with product tiles, accordions and big WhatsApp / call buttons.
//
// ⚠️ Every href must return 200. Category listings take `?cat=`, product lines
// take `?range=` (family slug).

type Tint = "servo" | "ind" | "cell" | "avr" | "part";
const PRODUCT_LINES: { key: string; href: string; img: string; tint: Tint }[] = [
  { key: "servo", href: "/products?range=svc", img: "/assets/home/r-servo.jpg", tint: "servo" },
  { key: "ind", href: "/products?range=industrial", img: "/assets/home/r-sjw75.jpg", tint: "ind" },
  { key: "cells", href: "/products?cat=cells", img: "/assets/home/r-cell.jpg", tint: "cell" },
  { key: "avr", href: "/products?range=avr", img: "/assets/home/r-avr.png", tint: "avr" },
  { key: "parts", href: "/products?cat=parts", img: "/assets/home/r-relay.png", tint: "part" },
];

const ICONS: Record<string, React.ReactNode> = {
  solar: <path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />,
  home: <path d="M4 11 12 4l8 7M6 10v9h12v-9M10 19v-5h4v5" />,
  ind: <path d="M3 20V10l5 3V10l5 3V6h3l1 14H3ZM8 17h1M12 17h1" />,
  med: <path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6V4Z" />,
  guides: <path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM5 17a3 3 0 0 1 3-3h10" />,
  brochure: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  calc: <path d="M6 3h12v18H6V3ZM9 7h6M9 11h1M12 11h1M15 11v6M9 14h1M12 14h1M9 17h1M12 17h1" />,
  prices: <path d="M4 4h7l9 9-7 7-9-9V4ZM8 8h.01" />,
  faq: <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />,
};

const SOLUTIONS = [
  { key: "solar", href: "/stabilizer-for-solar-inverter" },
  { key: "home", href: "/ac" },
  { key: "ind", href: "/industrial/3-phase-servo-stabilizer" },
  { key: "med", href: "/medical" },
];
const RESOURCES = [
  { key: "guides", href: "/blog" },
  { key: "brochure", href: "/assets/brochures/voltec-svc-10kva-solar-inverter-stabilizer-brochure.pdf" },
  // The size calculator joins the menu once it goes public; until then it is
  // marked "Test version" (engineers checking the figures) and stays out.
  ...(SIZING_PUBLIC ? [{ key: "calc", href: "/stabilizer-size-calculator" }] : []),
  { key: "prices", href: "/voltage-stabilizer-price-in-pakistan" },
  { key: "faq", href: "/#faq" },
];

type PanelId = "products" | "solutions" | "resources";

function Icon({ k }: { k: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[k]}
    </svg>
  );
}

function Caret() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M2 4l4 4 4-4" />
    </svg>
  );
}

export default function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const pathname = usePathname() || "/";
  const { t, locale } = useI18n();
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [sheet, setSheet] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const closePanel = useCallback(() => setPanel(null), []);

  // Close everything on navigation.
  useEffect(() => {
    setPanel(null);
    setSheet(false);
  }, [pathname]);

  // Outside click + Escape.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setPanel(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setPanel(null);
      setSheet((open) => {
        if (open) menuBtn.current?.focus();
        return false;
      });
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Lock page scroll while the phone sheet is open.
  useEffect(() => {
    document.documentElement.style.overflow = sheet ? "hidden" : "";
    if (sheet) closeBtn.current?.focus();
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [sheet]);

  // When a hover opens a panel, the click that usually follows must not toggle it
  // shut again.
  const hoverAt = useRef(0);
  const hoverOpen = (id: PanelId) => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hoverAt.current = Date.now();
    setPanel(id);
  };
  const clickToggle = (id: PanelId) =>
    setPanel((p) => (p === id && Date.now() - hoverAt.current > 600 ? null : id));
  const hoverClose = () => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    hideTimer.current = setTimeout(() => setPanel(null), 220);
  };
  const keepOpen = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  };

  const wa = () => track("whatsapp_click", { product: "general", channel: "whatsapp", from: "header" });
  // The showroom landline (byte-identical to the Google Business Profile).
  const shopTel = `tel:${SITE.phoneStore.replace(/[^+\d]/g, "")}`;

  const chooseLocale = (code: string) => {
    document.cookie = `${LOCALE_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
    window.location.reload();
  };

  const trigger = (id: PanelId, label: string) => (
    <button
      type="button"
      className="sh-trigger"
      aria-expanded={panel === id}
      aria-controls={`sh-${id}`}
      onClick={() => clickToggle(id)}
      onMouseEnter={() => hoverOpen(id)}
    >
      {label}
      <Caret />
    </button>
  );

  return (
    <>
      <header className={`sh ${overlay ? "is-overlay" : "is-solid"}`}>
        <div className="sh-in">
          <Link href="/" className="sh-chip" aria-label="Voltec Appliances — home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/logo-306.webp" alt="Voltec Appliances" width={102} height={34} />
          </Link>

          <nav className="sh-links" aria-label="Main" ref={navRef} onMouseLeave={hoverClose}>
            {trigger("products", t("nav.products"))}
            {trigger("solutions", t("nav.solutions"))}
            {trigger("resources", t("nav.resources"))}
            <Link href="/about" className="sh-link">{t("nav.about")}</Link>
            <Link href="/contact" className="sh-link">{t("nav.contact")}</Link>

            <div id="sh-products" className={`sh-panel sh-pp ${panel === "products" ? "is-open" : ""}`} onMouseEnter={keepOpen}>
              {PRODUCT_LINES.map((p, i) => (
                <Link key={p.key} href={p.href} className={`sh-mc t-${p.tint} ${i === 0 ? "is-big" : ""}`} onClick={closePanel}>
                  <Image src={p.img} alt="" width={i === 0 ? 320 : 96} height={i === 0 ? 240 : 96} sizes={i === 0 ? "320px" : "96px"} />
                  <span>
                    <b>{t(`mn.${p.key}.t`)}</b>
                    <span>{t(`mn.${p.key}.d`)}</span>
                  </span>
                </Link>
              ))}
              <Link href="/products" className="sh-mc is-all" onClick={closePanel}>
                <b>{t("nav.viewAll")}</b>
                <span className="sh-thumbs" aria-hidden="true">
                  {PRODUCT_LINES.slice(0, 3).map((p) => (
                    <Image key={p.key} src={p.img} alt="" width={40} height={40} />
                  ))}
                  <span className="sh-arr">→</span>
                </span>
              </Link>
            </div>

            <div id="sh-solutions" className={`sh-panel sh-lp ${panel === "solutions" ? "is-open" : ""}`} onMouseEnter={keepOpen}>
              {SOLUTIONS.map((s) => (
                <Link key={s.key} href={s.href} onClick={closePanel}>
                  <i><Icon k={s.key} /></i>
                  <span><b>{t(`mn.sol.${s.key}.t`)}</b><span>{t(`mn.sol.${s.key}.d`)}</span></span>
                </Link>
              ))}
            </div>

            <div id="sh-resources" className={`sh-panel sh-lp ${panel === "resources" ? "is-open" : ""}`} onMouseEnter={keepOpen}>
              {RESOURCES.map((r) => (
                <Link key={r.key} href={r.href} onClick={closePanel}>
                  <i><Icon k={r.key} /></i>
                  <span><b>{t(`mn.res.${r.key}.t`)}</b><span>{t(`mn.res.${r.key}.d`)}</span></span>
                </Link>
              ))}
            </div>
          </nav>

          <div className="sh-right">
            <div className="sh-lang"><LanguageSwitcher /></div>
            <CartButton />
            <a className="sh-wa" href={whatsappLink()} target="_blank" rel="noopener" onClick={wa}>
              <WhatsAppIcon /> <span>WhatsApp</span>
            </a>
            <button
              ref={menuBtn}
              type="button"
              className="sh-menu"
              aria-label={t("nav.openMenu")}
              aria-controls="sh-sheet"
              aria-expanded={sheet}
              onClick={() => setSheet(true)}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M3 6h14M3 10h14M3 14h14" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Any link tapped in the sheet closes it, also when only the query or hash
          changes (/products?range=svc → ?cat=cells, /#faq), where the pathname
          effect above never fires. */}
      <div
        id="sh-sheet"
        className={`sh-sheet ${sheet ? "is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={t("nav.products")}
        hidden={!sheet}
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest("a")) return;
          // Unlock page scroll now, not after the re-render, so a same-page jump
          // (/#faq) can scroll.
          document.documentElement.style.overflow = "";
          setSheet(false);
        }}
      >
        <div className="sh-shead">
          <span className="sh-chip">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/logo-306.webp" alt="Voltec Appliances" width={102} height={34} />
          </span>
          <button ref={closeBtn} type="button" className="sh-close" aria-label={t("nav.closeMenu")} onClick={() => { setSheet(false); menuBtn.current?.focus(); }}>
            ✕
          </button>
        </div>
        <p className="sh-h">{t("nav.products")}</p>
        <div className="sh-grid">
          {PRODUCT_LINES.map((p) => (
            <Link key={p.key} href={p.href} className={`sh-tile t-${p.tint}`}>
              <Image src={p.img} alt="" width={160} height={84} sizes="45vw" />
              <b>{t(`mn.${p.key}.t`)}</b>
              <span>{t(`mn.${p.key}.s`)}</span>
            </Link>
          ))}
          <Link href="/products" className="sh-tile is-all">
            <b>{t("nav.viewAll")} →</b>
            <span>{t("mn.all.d")}</span>
          </Link>
        </div>
        <details className="sh-acc">
          <summary>{t("nav.solutions")}</summary>
          <div>
            {SOLUTIONS.map((s) => (
              <Link key={s.key} href={s.href}>{t(`mn.sol.${s.key}.t`)}<span>{t(`mn.sol.${s.key}.d`)}</span></Link>
            ))}
          </div>
        </details>
        <details className="sh-acc">
          <summary>{t("nav.resources")}</summary>
          <div>
            {RESOURCES.map((r) => (
              <Link key={r.key} href={r.href}>{t(`mn.res.${r.key}.t`)}<span>{t(`mn.res.${r.key}.d`)}</span></Link>
            ))}
          </div>
        </details>
        <Link href="/about" className="sh-slink">{t("nav.about")}</Link>
        <Link href="/contact" className="sh-slink">{t("nav.contact")}</Link>
        <div className="sh-foot">
          <a className="sh-big is-wa" href={whatsappLink()} target="_blank" rel="noopener" onClick={wa}>
            <WhatsAppIcon /> {t("cta.whatsapp")}
          </a>
          <a className="sh-big is-call" href={shopTel} onClick={() => track("phone_click", { from: "header-sheet" })}>
            {t("nav.callShop")} · {SITE.phoneStoreDisplay}
          </a>
          <div className="sh-langs" role="group" aria-label={t("lang.label")}>
            {LOCALES.map((l) => (
              <button key={l.code} type="button" lang={l.code} aria-pressed={l.code === locale} onClick={() => chooseLocale(l.code)}>
                {l.code === "en" ? "EN" : l.native}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
