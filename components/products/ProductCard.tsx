"use client";
import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/lib/types";
import { whatsappLink } from "@/lib/products";
import { track } from "@/lib/analytics";
import { WhatsAppIcon } from "@/components/icons";
import { useI18n } from "@/components/I18nProvider";

// Listing card (products redesign, 2026-12-03). Every card in a row is identical:
// a fixed-height photo box, the name (two lines reserved), one 3–4 word line
// (`Product.short`), then price and View + WhatsApp pinned to the bottom.
// Raheel: "different sizes and shit unacceptable" + "3-4 words". Specs live on
// the product page. On phones it becomes a list row. The whole card links to the
// product page (stretched link); the WhatsApp button sits above that link.

const src = (s: string) => (s.startsWith("/") || s.startsWith("http") ? s : `/${s}`);

export default function ProductCard({ p, tint }: { p: Product; tint: string }) {
  const { t, lc } = useI18n();
  const href = `/products/${p.id}`;
  const upcoming = p.status === "upcoming";
  const img = src(p.cardImage || p.image);
  return (
    <article className="pc" data-cat={p.categoryId}>
      <div className={`pc-pic t-${tint}`}>
        <div className="pc-pic-in">
          <Image src={img} alt={lc(p.name)} fill sizes="(max-width: 640px) 90px, (max-width: 1100px) 40vw, 320px" />
        </div>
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
        <p className="pc-line">{p.short ? lc(p.short) : " "}</p>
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
