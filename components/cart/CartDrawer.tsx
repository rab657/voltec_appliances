"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useCart, cartPixel } from "./CartProvider";
import { fmtRs, lineKey, MAX_QTY, type CartItem } from "@/lib/shop";
import { track } from "@/lib/analytics";
import { VOLTEC_WHATSAPP } from "@/lib/wa-link";
import { WhatsAppIcon } from "@/components/icons";

// Slide-in cart (right on desktop, bottom sheet on phones). Also renders the lines on /cart.

export function CartLines({ compact = false }: { compact?: boolean }) {
  const { items, setQty, remove, lastAdded } = useCart();
  return (
    <ul className={`ct-lines ${compact ? "is-compact" : ""}`}>
      {items.map((i) => {
        const k = lineKey(i);
        return (
          <li key={k} className={`ct-line ${lastAdded === k ? "is-new" : ""}`}>
            <Link href={i.href} className="ct-img" aria-label={i.model}>
              <Image src={i.image} alt="" width={84} height={84} sizes="84px" />
            </Link>
            <div className="ct-info">
              <Link href={i.href} className="ct-name">{i.model}</Link>
              {i.version && <span className="ct-ver">{i.version}{i.versionNote ? ` · ${i.versionNote}` : ""}</span>}
              <div className="ct-row">
                <div className="ct-qty" role="group" aria-label={`Quantity of ${i.model}`}>
                  <button type="button" onClick={() => setQty(k, i.qty - 1)} disabled={i.qty <= 1} aria-label="One less">−</button>
                  <span aria-live="polite">{i.qty}</span>
                  <button type="button" onClick={() => setQty(k, i.qty + 1)} disabled={i.qty >= MAX_QTY} aria-label="One more">+</button>
                </div>
                <button type="button" className="ct-remove" onClick={() => remove(k)}>Remove</button>
              </div>
            </div>
            <span className="ct-price">{fmtRs(i.price * i.qty)}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function waCartHref(items: CartItem[]): string {
  const lines = items.map((i) => `• ${i.qty} × ${i.model}${i.version ? ` (${i.version})` : ""} — ${fmtRs(i.price * i.qty)}`);
  const text = ["Hi Voltec! I'd like to order:", ...lines, "", "Please confirm stock and delivery to my city."].join("\n");
  return `https://wa.me/${VOLTEC_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

export default function CartDrawer() {
  const { items, total, count, open, setOpen } = useCart();
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);

  // Close on navigation; focus the panel when it opens.
  useEffect(() => setOpen(false), [pathname, setOpen]);
  useEffect(() => {
    if (open) {
      panel.current?.focus();
      if (items.length) track("view_cart", { ...cartPixel(items), from: "drawer" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <div className={`ct-shade ${open ? "is-open" : ""}`} aria-hidden={!open} onClick={() => setOpen(false)}>
      <div
        ref={panel}
        className="ct-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ct-head">
          <div>
            <p className="ct-eye mono">Your cart</p>
            <h2>{count ? `${count} item${count > 1 ? "s" : ""}` : "Empty"}</h2>
          </div>
          <button type="button" className="ct-x" onClick={() => setOpen(false)} aria-label="Close cart">
            <svg viewBox="0 0 20 20" width="18" height="18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M5 5l10 10M15 5L5 15" /></svg>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="ct-empty">
            <p>Nothing here yet.</p>
            <Link href="/products/vt-svc-10k-inv" className="ct-cta is-ghost">See the SVC-10KVA (INV)</Link>
          </div>
        ) : (
          <>
            <div className="ct-body">
              <CartLines />
              <ul className="ct-promise">
                <li>Tested before it leaves our showroom</li>
                <li>1-year warranty</li>
                <li>Delivered anywhere in Pakistan</li>
              </ul>
            </div>
            <div className="ct-foot">
              <div className="ct-sum">
                <span>Subtotal</span>
                <b>{fmtRs(total)}</b>
              </div>
              <p className="ct-note">Pay by bank transfer at checkout. Lahore: our own team · other cities: cargo.</p>
              <Link href="/checkout" className="ct-cta" onClick={() => track("checkout_click", { from: "drawer", value: total })}>
                Checkout · {fmtRs(total)}
              </Link>
              <a className="ct-wa" href={waCartHref(items)} target="_blank" rel="noopener" onClick={() => track("whatsapp_click", { from: "cart-drawer", value: total })}>
                <WhatsAppIcon size={16} /> Or order on WhatsApp
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Header cart button: shows only when the cart has something (or on shop pages). */
export function CartButton() {
  const { count, setOpen, ready } = useCart();
  if (!ready || count === 0) return null;
  return (
    <button type="button" className="sh-cart" onClick={() => setOpen(true)} aria-label={`Cart, ${count} item${count > 1 ? "s" : ""}`}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 7h14l-1.2 10.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" />
        <path d="M9 7V6a3 3 0 0 1 6 0v1" />
      </svg>
      <span className="sh-cart-n">{count}</span>
    </button>
  );
}
