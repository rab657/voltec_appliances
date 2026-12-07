"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCart } from "./CartProvider";
import { FEATURED, fmtRs } from "@/lib/shop";
import { track } from "@/lib/analytics";
import { VOLTEC_WHATSAPP } from "@/lib/wa-link";
import { WhatsAppIcon } from "@/components/icons";
import { fitVariant } from "@/lib/ab";

// Empty cart (checkout and /cart): instead of a dead end, the product itself — pick the
// version, add it or buy it in one tap, or ask on WhatsApp.
export default function EmptyShop({ title = "Your cart is empty" }: { title?: string }) {
  const { add, qualify, openFit } = useCart();
  const router = useRouter();
  const [vi, setVi] = useState(0);
  const v = FEATURED.versions[vi];
  const item = { id: FEATURED.id, version: v.label, versionNote: v.note, name: FEATURED.name, model: FEATURED.model, price: v.price, qty: 1, image: FEATURED.image, href: FEATURED.href };
  const wa = `https://wa.me/${VOLTEC_WHATSAPP}?text=${encodeURIComponent(`Hi Voltec! I'd like to order the ${FEATURED.model} (${v.label}, ${fmtRs(v.price)}). Please confirm stock and delivery to my city.`)}`;

  return (
    <section className="es">
      <div className="es-wrap">
        <p className="es-eye mono">{title}</p>
        <div className="es-card">
          <Link href={FEATURED.href} className="es-photo" aria-label={FEATURED.model}>
            <Image src={FEATURED.image} alt={FEATURED.model} fill sizes="(max-width: 900px) 100vw, 480px" />
            <span className="es-badge mono">In stock · Ships nationwide</span>
          </Link>
          <div className="es-body">
            <h1>{FEATURED.model}</h1>
            <p className="es-line">{FEATURED.line}. Keeps the inverter running at a steady 220V, even when the grid goes to 300V.</p>
            <p className="es-label">Your lowest voltage</p>
            <div className="es-opts" role="radiogroup" aria-label="Your lowest voltage">
              {FEATURED.versions.map((x, i) => (
                <button key={x.label} type="button" role="radio" aria-checked={i === vi} className={i === vi ? "is-on" : ""} onClick={() => setVi(i)}>
                  <b>{x.label}</b>
                  <span>{fmtRs(x.price)}</span>
                </button>
              ))}
            </div>
            <div className="es-price">{fmtRs(v.price)}</div>
            <div className="es-ctas">
              <button type="button" className="p2-buy" onClick={() => { if (!qualify && fitVariant() === "gate") return openFit({ mode: "buy", qty: 1, from: "empty-cart", productId: FEATURED.id }); add(item, { from: "empty-cart", silent: true }); router.push("/checkout"); }}>
                Buy now <span>· {fmtRs(v.price)}</span>
              </button>
              <button type="button" className="p2-add" onClick={() => (qualify || fitVariant() !== "gate" ? add(item, { from: "empty-cart" }) : openFit({ mode: "cart", qty: 1, from: "empty-cart", productId: FEATURED.id }))}>Add to cart</button>
            </div>
            <a className="ct-wa" href={wa} target="_blank" rel="noopener" onClick={() => track("whatsapp_click", { from: "empty-cart", product: FEATURED.model })}>
              <WhatsAppIcon size={16} /> Questions first? Ask on WhatsApp
            </a>
          </div>
        </div>
        <ul className="es-trust">
          <li><b>Tested before it leaves</b><span>Every unit runs on our bench in Lahore</span></li>
          <li><b>1-year warranty</b><span>Repair first; our own service team</span></li>
          <li><b>Delivered across Pakistan</b><span>Lahore: our team · other cities: cargo</span></li>
          <li><b>Trusted since 1995</b><span>Government, defence and industry</span></li>
        </ul>
        <p className="es-more">Looking for another size? <Link href="/products">See all stabilizers</Link></p>
      </div>
    </section>
  );
}
