"use client";
import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/lib/types";
import { whatsappLink } from "@/lib/products";
import { track } from "@/lib/analytics";
import { WhatsAppIcon } from "@/components/icons";
import { useI18n } from "@/components/I18nProvider";

// Listing card (products redesign, 2026-12-03), modelled on fronus.com's
// category cards: clean photo, status, model name, its one plain line, two short
// specs, price where public, then View + WhatsApp. On phones it becomes a
// readable list row. The whole card links to the product page (stretched link);
// the WhatsApp button sits above that link.

const src = (s: string) => (s.startsWith("/") || s.startsWith("http") ? s : `/${s}`);

// "100V – 280V AC (choose your range when you order)" -> "100V – 280V AC";
// "10kVA, single-phase" stays whole unless long.
function shortSpec(v: string) {
  let s = v.split(" (")[0].trim();
  if (s.length > 22 && s.includes(",")) s = s.split(",")[0].trim();
  return s;
}

export default function ProductCard({ p, tint }: { p: Product; tint: string }) {
  const { t, lc } = useI18n();
  const href = `/products/${p.id}`;
  const upcoming = p.status === "upcoming";
  const img = src(p.cardImage || p.image);
  // Two short specs; anything still long after trimming belongs on the product page.
  const chips = p.specs
    .slice(1, 3)
    .map((s) => shortSpec(lc(s[1])))
    .filter((c) => c && c.length <= 26);
  return (
    <article className="pc" data-cat={p.categoryId}>
      <div className={`pc-pic t-${tint}`}>
        <Image src={img} alt={lc(p.name)} width={420} height={320} sizes="(max-width: 640px) 104px, (max-width: 1100px) 45vw, 380px" />
      </div>
      <div className="pc-body">
        <span className={`pc-status ${upcoming ? "is-soon" : ""}`}>
          {upcoming ? t("ec.preorder") : t("ec.instock")}
        </span>
        <h3>
          <Link href={href} className="pc-link">
            {lc(p.name)}
          </Link>
        </h3>
        <p className="pc-line">{lc(p.tagline)}</p>
        {chips.length > 0 && (
          <div className="pc-chips">
            {chips.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
        )}
        <div className="pc-foot">
          {p.price ? (
            <span className="pc-price">Rs {p.price.toLocaleString("en-PK")}</span>
          ) : (
            <span className="pc-price is-wa">{t("pl.priceWa")}</span>
          )}
          <div className="pc-acts">
            <span className="pc-view" aria-hidden="true">
              {t("pl.view")} <i>→</i>
            </span>
            <a
              className="pc-wa"
              href={whatsappLink(p.name)}
              target="_blank"
              rel="noopener"
              aria-label={`WhatsApp: ${lc(p.name)}`}
              onClick={() => track("whatsapp_click", { product: p.name, channel: "whatsapp", from: "listing" })}
            >
              <WhatsAppIcon /> <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
