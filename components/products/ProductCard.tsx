"use client";
import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/lib/types";
import { whatsappLink } from "@/lib/products";
import { track } from "@/lib/analytics";
import { WhatsAppIcon } from "@/components/icons";
import { useI18n } from "@/components/I18nProvider";
import "@/styles/products.css";

// Product card used everywhere products are listed (/products, homepage best
// sellers, showcase pages, "Others in this line" on product pages). Every card
// in a row is identical: a fixed-height photo box, the name (two lines
// reserved), then the price (when public) and WhatsApp on one row.
// Raheel, 2026-12-03: "different sizes and shit unacceptable", then "too much
// fucking text… remove two acs etc": no use line, no specs, no "View" link.
// Specs live on the product page. On phones it becomes a list row. The whole
// card links to the product page (stretched link); WhatsApp sits above it.

const src = (s: string) => (s.startsWith("/") || s.startsWith("http") ? s : `/${s}`);

export default function ProductCard({ p, tint, from = "listing" }: { p: Product; tint: string; from?: string }) {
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
        <div className="pc-foot">
          <span className="pc-price">{p.price ? `Rs ${p.price.toLocaleString("en-PK")}` : ""}</span>
          <a
            className="pc-wa"
            href={whatsappLink(p.name)}
            target="_blank"
            rel="noopener"
            aria-label={`WhatsApp: ${lc(p.name)}`}
            onClick={() => track("whatsapp_click", { product: p.name, channel: "whatsapp", from })}
          >
            <WhatsAppIcon /> <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </article>
  );
}
