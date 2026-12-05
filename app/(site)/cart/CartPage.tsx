"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCart, cartPixel } from "@/components/cart/CartProvider";
import { CartLines, waCartHref } from "@/components/cart/CartDrawer";
import { track } from "@/lib/analytics";
import { fmtRs } from "@/lib/shop";
import { WhatsAppIcon } from "@/components/icons";
import EmptyShop from "@/components/cart/EmptyShop";

// /cart — the full cart page. Reminder links land here: /cart?restore=<cartId> rebuilds the
// cart from the server copy (abandoned-cart WhatsApp/email), then shows Checkout.
function Inner() {
  const { ready, items, total, count, restore } = useCart();
  const sp = useSearchParams();
  const [restoring, setRestoring] = useState(!!sp.get("restore"));
  const [note, setNote] = useState("");
  const viewed = useRef(false);

  useEffect(() => {
    const id = sp.get("restore");
    if (!id || !ready) return;
    fetch(`/api/cart?id=${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.placed) setNote("This order was already placed — thank you! Check WhatsApp for the details.");
        else if (Array.isArray(d.items) && d.items.length) restore(id, d.items);
        track("cart_reminder_open", { channel: sp.get("src") || "link", restored: Array.isArray(d.items) ? d.items.length : 0 });
      })
      .catch(() => {})
      .finally(() => setRestoring(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (ready && !restoring && items.length && !viewed.current) {
      viewed.current = true;
      track("view_cart", { ...cartPixel(items), from: "cart-page" });
    }
  }, [ready, restoring, items]);

  if (!ready || restoring) return <section className="cp"><h1>Your cart</h1><p style={{ color: "var(--ink-3)" }}>Loading…</p></section>;

  if (!items.length && !note) return <EmptyShop />;

  return (
    <section className="cp">
      <p className="ct-eye mono">Voltec Appliances</p>
      <h1>{count ? "Your cart" : "Your cart is empty"}</h1>
      {note && <p className="od-wanote" style={{ display: "inline-block", marginBottom: 18 }}>{note}</p>}
      {items.length ? (
        <div className="cp-grid">
          <div className="cp-box">
            <CartLines />
          </div>
          <aside className="cp-side">
            <div className="ct-sum"><span>Subtotal</span><b>{fmtRs(total)}</b></div>
            <p className="ct-note">Pay by bank transfer at checkout, then send the receipt on WhatsApp. Lahore: our own team · other cities: cargo.</p>
            <Link href="/checkout" className="ct-cta" onClick={() => track("checkout_click", { from: "cart-page", value: total })}>Checkout · {fmtRs(total)}</Link>
            <a className="ct-wa" href={waCartHref(items)} target="_blank" rel="noopener" onClick={() => track("whatsapp_click", { from: "cart-page", value: total })}>
              <WhatsAppIcon size={16} /> Or order on WhatsApp
            </a>
            <ul className="ct-promise">
              <li>Tested before it leaves our showroom</li>
              <li>1-year warranty</li>
              <li>Trusted since 1995</li>
            </ul>
          </aside>
        </div>
      ) : (
        <Link href="/products/vt-svc-10k-inv" className="ct-cta" style={{ maxWidth: 360 }}>See the SVC-10KVA (INV)</Link>
      )}
    </section>
  );
}

export default function CartPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
