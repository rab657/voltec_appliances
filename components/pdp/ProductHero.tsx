"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/cart/CartProvider";
import { MAX_QTY } from "@/lib/shop";
import { getAdRef, getAiRef, tagWhatsAppHref } from "@/lib/ad-ref";
import { fitVariant } from "@/lib/ab";
import AdPromise from "@/components/pdp/AdPromise";
import Image from "next/image";
import { VOLTEC_WHATSAPP } from "@/lib/wa-link";
import { track } from "@/lib/analytics";
import { useI18n } from "@/components/I18nProvider";
import { SITE } from "@/lib/site";
import { WhatsAppIcon, PhoneIcon, PinIcon } from "@/components/icons";

// Product page hero (redesign, 2026-12-03 — mock: claude.ai/artifact/Y499RAx5koTkhJKLkhmZDJ).
// Gallery on one side; on the other: eyebrow, the model as the big heading, the
// plain product line, one benefit sentence, six spec tiles, price options
// (input-voltage versions, or cartons for cells), the price, one green WhatsApp
// button + Call + a live-test button, and four trust lines. On phones a fixed
// bar carries Call us · WhatsApp us · Visit us — no price (Raheel: "just the cta"),
// same look as the site-wide phone bar; WhatsApp sends this product's message.

export type HeroMedia = { type: "img" | "video"; src: string; poster?: string };

export type HeroModel = {
  id: string;
  /** Canonical English name for the WhatsApp message. */
  waName: string;
  h1: string;
  subtitle?: string;
  eyebrow?: string;
  lede?: string;
  photoBadge?: string;
  brandBadge?: { src: string; alt: string; label: string };
  tiles: [string, string][];
  versions?: { label: string; price?: number; note?: string }[];
  versionsLabel?: string;
  price?: number;
  compareAt?: number;
  priceNote?: string;
  /** Cells sell by the carton: 8 per carton. */
  cartonSize?: number;
  media: HeroMedia[];
  status?: "upcoming";
  liveCta?: string;
  /** "video" jumps to the live test on this page; "wa" asks for a live video on WhatsApp. */
  liveTarget?: "video" | "wa";
  /** Priced AC models: bank-transfer checkout. */
  buyHref?: string;
  /** Website cart (lib/shop-catalog.ts): Add to cart + Buy now. Versions in the same order as `versions`. */
  buy?: { id: string; name: string; model: string; image: string; href: string; versions: { label: string; note?: string; price: number }[] };
  inStock: boolean;
};

const fmt = (n: number) => "Rs " + n.toLocaleString("en-PK");
const toUrl = (s: string) => (s.startsWith("/") || s.startsWith("http") ? s : `/${s}`);
const wa = (msg: string) => `https://wa.me/${VOLTEC_WHATSAPP}?text=${encodeURIComponent(msg)}`;

export default function ProductHero({ m, phoneHref, phoneDisplay }: { m: HeroModel; phoneHref: string; phoneDisplay: string }) {
  const { t } = useI18n();
  const [mi, setMi] = useState(0);
  const [vi, setVi] = useState(0);
  const [cartons, setCartons] = useState<1 | 2 | 0>(1); // 0 = bulk
  const [qty, setQty] = useState(1);
  const cart = useCart();
  const router = useRouter();

  const media = m.media;
  const cur = media[Math.min(mi, Math.max(0, media.length - 1))];
  const version = m.versions?.[vi];
  const price = version?.price ?? m.price;
  const upcoming = m.status === "upcoming";
  const cell = !!m.cartonSize && !!m.price;
  const units = cell && cartons ? cartons * m.cartonSize! : 1;

  const message = () => {
    if (upcoming) return `Hi Voltec! I'd like to pre-order ${m.waName}. Please tell me the price and when it arrives.`;
    if (cell) {
      if (!cartons) return `Hi Voltec! I need ${m.waName} cells in bulk.\nQuantity: ___\nCity: ___\nPlease share the dealer rate.`;
      return (
        `Hi Voltec! I'd like to order ${m.waName}.\n\n` +
        `Quantity: ${units} cells (${cartons} carton${cartons > 1 ? "s" : ""} of ${m.cartonSize})\n` +
        `At ${fmt(m.price!)}/cell = ${fmt(m.price! * units)} (before delivery).\n\n` +
        `Please confirm stock, packing and delivery to my city.`
      );
    }
    const v = version ? ` (${version.label}${version.note ? `, ${version.note}` : ""})` : "";
    if (price) return `Hi Voltec! I'd like to order ${m.waName}${v} at ${fmt(price)}. Please confirm stock and delivery to my city.`;
    return `Hi Voltec! I'm interested in ${m.waName}${v}. Please share today's price, stock and delivery time.`;
  };
  const order = (from: string) => {
    track("whatsapp_click", { product: m.waName, channel: "whatsapp", from, ...(version ? { version: version.label } : {}), ...(cell ? { cartons } : {}) });
    // window.open skips AdRefTracker's link rewrite, so tag ad / AI visitors here (Ops inbox source).
    const r = getAdRef();
    const ai = r ? null : getAiRef();
    const href = r ? tagWhatsAppHref(wa(message()), r) : ai ? tagWhatsAppHref(wa(message()), `web-ai ${ai.ai}`) : wa(message());
    window.open(href, "_blank", "noopener");
  };
  const call = (from: string) => track("phone_click", { product: m.waName, from });
  const liveWa = wa(`Hi Voltec! Please send a live test video of ${m.waName}.`);
  const ctaLabel = upcoming ? t("p2.preorder") : price ? t("p2.order") : t("p2.ask");

  const shop = !upcoming && m.buy && m.buy.versions.length ? m.buy : null;
  const shopVersion = shop ? shop.versions[Math.min(vi, shop.versions.length - 1)] : null;
  // Not answered the fit questionnaire yet? It opens first and then adds the right model itself.
  const needsFit = (mode: "cart" | "buy", from: string) => {
    if (cart.qualify) return false;
    if (fitVariant() === "open") return false; // A/B group "open": straight through (lib/ab.ts)
    cart.openFit({ mode, qty, from, productId: shop?.id });
    return true;
  };
  const toCart = (from: string, silent = false) => {
    if (!shop || !shopVersion) return;
    if (!silent && needsFit("cart", from)) return;
    cart.add(
      { id: shop.id, version: shopVersion.label, versionNote: shopVersion.note, name: shop.name, model: shop.model, price: shopVersion.price, qty, image: shop.image, href: shop.href },
      { from, silent },
    );
  };
  const buyNow = (from: string) => {
    if (needsFit("buy", from)) return;
    toCart(from, true);
    router.push("/checkout");
  };

  return (
    <div className="p2-hero">
      <AdPromise productId={m.id} />
      {/* ===== Gallery ===== */}
      <div className="p2-gal">
        <div className="p2-main">
          {cur?.type === "video" ? (
            <video key={cur.src} src={toUrl(cur.src)} poster={cur.poster && toUrl(cur.poster)} controls playsInline />
          ) : cur ? (
            // Through the image optimizer: right size per screen, AVIF/WebP (2026-12-04).
            <Image key={cur.src} src={toUrl(cur.src)} alt={m.h1} fill sizes="(max-width: 960px) 100vw, 50vw" preload={mi === 0} />
          ) : null}
          {m.brandBadge ? (
            <span className="p2-badge is-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={toUrl(m.brandBadge.src)} alt={m.brandBadge.alt} />
              <span className="mono">{m.brandBadge.label}</span>
            </span>
          ) : m.photoBadge ? (
            <span className="p2-badge mono">{m.photoBadge}</span>
          ) : null}
        </div>
        {media.length > 1 && (
          <div className="p2-thumbs">
            {media.map((x, i) => (
              <button key={x.src + i} type="button" className={`p2-thumb ${i === mi ? "is-on" : ""}`} onClick={() => setMi(i)} aria-label={`${m.h1} — ${x.type} ${i + 1}`}>
                {x.type === "video" && !x.poster ? (
                  <video src={toUrl(x.src)} preload="metadata" muted playsInline />
                ) : (
                  // Thumbnails are 78–92px: ask the optimizer for that size, not the full photo.
                  <Image src={toUrl(x.type === "video" ? x.poster! : x.src)} alt="" width={92} height={92} sizes="92px" />
                )}
                {x.type === "video" && (
                  <span className="p2-play" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" /></svg>
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ===== Panel ===== */}
      <div className="p2-panel">
        <div>
          {m.eyebrow && <p className="p2-eye mono" dir="auto">— {m.eyebrow}</p>}
          <h1 className="p2-h1" dir="auto">{m.h1}</h1>
          {m.subtitle && <p className="p2-sub" dir="auto">{m.subtitle}</p>}
          {m.lede && <p className="p2-lede" dir="auto">{m.lede}</p>}
        </div>

        {m.tiles.length > 0 && (
          <div className={`p2-tiles n${Math.min(m.tiles.length, 6)}`}>
            {m.tiles.map(([v, l]) => (
              <div className="p2-tile" key={l + v}>
                <b dir="auto">{v}</b>
                <span dir="auto">{l}</span>
              </div>
            ))}
          </div>
        )}

        {m.versions && m.versions.length > 1 && (
          <div>
            {m.versionsLabel && <p className="p2-label">{m.versionsLabel}</p>}
            <div className="p2-opts" role="radiogroup" aria-label={m.versionsLabel || "Version"}>
              {m.versions.map((v, i) => (
                <button key={v.label} type="button" role="radio" aria-checked={i === vi} className={`p2-opt ${i === vi ? "is-on" : ""}`} onClick={() => setVi(i)}>
                  <b dir="auto">{v.label}</b>
                  <span dir="auto">{v.price ? fmt(v.price) : v.note}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {cell && (
          <div>
            <p className="p2-label">{t("p2.cartons")}</p>
            <div className="p2-opts n3" role="radiogroup" aria-label={t("p2.cartons")}>
              {([1, 2] as const).map((c) => (
                <button key={c} type="button" role="radio" aria-checked={cartons === c} className={`p2-opt ${cartons === c ? "is-on" : ""}`} onClick={() => setCartons(c)}>
                  <b>{t(c === 1 ? "p2.carton1" : "p2.carton2")}</b>
                  <span>
                    {t("p2.cells").replace("{n}", String(c * m.cartonSize!))} · {fmt(c * m.cartonSize! * m.price!)}
                  </span>
                </button>
              ))}
              <button type="button" role="radio" aria-checked={cartons === 0} className={`p2-opt ${cartons === 0 ? "is-on" : ""}`} onClick={() => setCartons(0)}>
                <b>{t("p2.bulk")}</b>
                <span>{t("p2.bulkD")}</span>
              </button>
            </div>
          </div>
        )}

        {price ? (
          <div className="p2-price">
            <span className="p2-now" dir="ltr">{fmt(price)}</span>
            {m.compareAt && m.compareAt > price && <span className="p2-was" dir="ltr">{fmt(m.compareAt)}</span>}
            {cell && <span className="p2-unit">{t("p2.perCell")}</span>}
            {m.priceNote && <span className="p2-pill" dir="auto">{m.priceNote}</span>}
          </div>
        ) : null}

        <div className={`p2-ctas ${shop ? "has-shop" : ""}`}>
          {shop && shopVersion && (
            <>
              <div className="p2-cartrow">
                <div className="p2-qty" role="group" aria-label="Quantity">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="One less">−</button>
                  <span aria-live="polite">{qty}</span>
                  <button type="button" onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))} disabled={qty >= MAX_QTY} aria-label="One more">+</button>
                </div>
                <button type="button" className="p2-add" onClick={() => toCart("pdp")}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14l-1.2 10.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" /><path d="M9 7V6a3 3 0 0 1 6 0v1" /></svg>
                  Add to cart
                </button>
              </div>
              <button type="button" className="p2-buy" onClick={() => buyNow("pdp")}>
                Buy now <span>· {fmt(shopVersion.price * qty)}</span>
              </button>
              <p className="p2-paynote">Bank transfer · send the receipt on WhatsApp · no cash on delivery</p>
              <button type="button" className="p2-fit" onClick={() => cart.openFit({ mode: "cart", qty, from: "pdp-fit-link", productId: shop.id })}>
                {cart.qualify ? "✓ Aap ke liye model chuna hua hai · badlein" : "Sahi model chunein — 4 chhotay sawal →"}
              </button>
            </>
          )}
          <button type="button" className={`p2-wa ${shop ? "is-alt" : ""}`} onClick={() => order("pdp")}>
            <WhatsAppIcon />
            <span>{ctaLabel}</span>
          </button>
          <div className="p2-ctas2">
            <a className="p2-ghost is-dark" href={phoneHref} onClick={() => call("pdp")}>
              {t("p2.call").replace("{p}", phoneDisplay)}
            </a>
            {m.buyHref && !upcoming ? (
              <Link className="p2-ghost" href={m.buyHref}>
                {t("pp.buynow")}
              </Link>
            ) : m.liveCta ? (
              m.liveTarget === "wa" ? (
                <a className="p2-ghost" href={liveWa} target="_blank" rel="noopener" onClick={() => track("whatsapp_click", { product: m.waName, from: "pdp-live" })}>
                  {m.liveCta}
                </a>
              ) : (
                <a className="p2-ghost" href="#live">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>
                  {m.liveCta}
                </a>
              )
            ) : null}
          </div>
        </div>

        <ul className="p2-trust">
          <li>{t("p2.t1")}</li>
          <li>{t("p2.t2")}</li>
          <li>{t("p2.t3")}</li>
          <li>{cell ? t("p2.t4c") : t("p2.t4")}</li>
        </ul>
      </div>

      {/* ===== Phone bar: Call us · WhatsApp us · Visit us ===== */}
      {shop && shopVersion ? (
        <div className="p2-bar is-shop">
          <a href={phoneHref} className="p2-bar-btn is-icon" onClick={() => call("pdp-bar")} aria-label={t("rail.call")}>
            <PhoneIcon size={19} />
          </a>
          <button type="button" className="p2-bar-btn is-wa" onClick={() => order("pdp-bar")}>
            <WhatsAppIcon size={19} />
            <span>WhatsApp</span>
          </button>
          <button type="button" className="p2-bar-btn is-buy" onClick={() => buyNow("pdp-bar")}>
            <span>Buy now · {fmt(shopVersion.price)}</span>
          </button>
        </div>
      ) : (
      <div className="p2-bar">
        <a href={phoneHref} className="p2-bar-btn" onClick={() => call("pdp-bar")}>
          <PhoneIcon size={19} />
          <span>{t("rail.call")}</span>
        </a>
        <button type="button" className="p2-bar-btn is-wa" onClick={() => order("pdp-bar")}>
          <WhatsAppIcon size={19} />
          <span>{t("p2.waUs")}</span>
        </button>
        <a href={SITE.directionsUrl} target="_blank" rel="noopener" className="p2-bar-btn" onClick={() => track("contact_rail", { method: "visit", from: "pdp-bar" })}>
          <PinIcon size={19} />
          <span>{t("rail.visit")}</span>
        </a>
      </div>
      )}
    </div>
  );
}
