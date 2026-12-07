"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCart, cartPixel } from "@/components/cart/CartProvider";
import { track, newEventId, FB_PIXEL_ID } from "@/lib/analytics";
import { getAdRef } from "@/lib/ad-ref";
import { VOLTEC_WHATSAPP } from "@/lib/wa-link";
import { SITE } from "@/lib/site";
import {
  deliveryLine, fmtRs, isLahore, lineKey, newOrderRef, normalisePhone, orderWhatsAppText, PK_CITIES, qualifyLine, type DeliveryMethod,
} from "@/lib/shop";
import { WhatsAppIcon } from "@/components/icons";
import { ShopFlow } from "@/components/cart/ShopBits";
import { fitVariant } from "@/lib/ab";
import EmptyShop from "@/components/cart/EmptyShop";

// Checkout (2026-12-05): contact → delivery → payment (bank transfer) → Place order.
// "Place order" opens WhatsApp in the same tap with the order number filled in (so the buyer
// can send the receipt), saves the order, and moves this tab to /order/<ref> with the bank details.

type Errors = Partial<Record<"phone" | "name" | "city" | "address" | "email", string>>;

export default function CartCheckout() {
  const { ready, items, total, cartId, syncCheckout, clear, qualify, openFit } = useCart();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [method, setMethod] = useState<DeliveryMethod>("delivery");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const [summaryOpen, setSummaryOpen] = useState(false);
  const began = useRef(false);
  const contactSent = useRef("");
  const placed = useRef(false);

  // Restore what they typed last time (same browser).
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem("vt_checkout") || "{}");
      if (d.phone) setPhone(d.phone);
      if (d.name) setName(d.name);
      if (d.email) setEmail(d.email);
      if (d.city) setCity(d.city);
      if (d.address) setAddress(d.address);
      if (d.method === "pickup") setMethod("pickup");
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("vt_checkout", JSON.stringify({ phone, name, email, city, address, method }));
    } catch {
      /* ignore */
    }
  }, [phone, name, email, city, address, method]);

  // InitiateCheckout once, when the cart has loaded.
  useEffect(() => {
    if (!ready || began.current || !items.length) return;
    began.current = true;
    track("begin_checkout", { ...cartPixel(items) });
    syncCheckout("checkout");
  }, [ready, items, syncCheckout]);

  const phoneOk = normalisePhone(phone);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? email.trim() : "";

  // Pre-fill the city from where they are (Vercel's IP lookup, Pakistan only) if they haven't typed one.
  const cityTouched = useRef(false);
  useEffect(() => {
    if (city) return;
    if (qualify?.city) { setCity(qualify.city); return; }
    fetch("/api/cart?hint=1")
      .then((r) => r.json())
      .then((d) => { if (d.city && !cityTouched.current) setCity((c) => c || d.city); })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Everything they type is saved as they type (0.8 s after the last key), valid or not, so an
  // abandoned checkout can be followed up and retargeted (Raheel, 2026-12-05).
  const meta = useRef("");
  useEffect(() => {
    if (!ready || !items.length || placed.current) return;
    if (!phone.trim() && !name.trim() && !email.trim() && !address.trim()) return;
    const t = setTimeout(() => {
      const contact = {
        phone: phoneOk || undefined,
        phoneRaw: phone.trim() || undefined,
        name: name.trim() || undefined,
        email: email.trim() || undefined,
        city: method === "pickup" ? "Lahore" : city.trim() || undefined,
        address: method === "pickup" ? undefined : address.trim() || undefined,
        delivery: method,
      };
      const sig = JSON.stringify(contact);
      if (sig === contactSent.current) return;
      const firstWho = !!(phoneOk || emailOk) && !meta.current;
      contactSent.current = sig;
      syncCheckout(phoneOk || emailOk ? "contact" : "checkout", contact);

      // Meta advanced matching: the Pixel hashes these itself before sending, so later events
      // (and the retargeting audience) know who this visitor is.
      const who = JSON.stringify({ phoneOk, emailOk, name: name.trim(), city: contact.city });
      if ((phoneOk || emailOk) && who !== meta.current && window.fbq) {
        const parts = name.trim().split(/\s+/);
        window.fbq("init", FB_PIXEL_ID, {
          ...(phoneOk ? { ph: phoneOk } : {}),
          ...(emailOk ? { em: emailOk.toLowerCase() } : {}),
          ...(parts[0] ? { fn: parts[0].toLowerCase() } : {}),
          ...(parts.length > 1 ? { ln: parts[parts.length - 1].toLowerCase() } : {}),
          ...(contact.city ? { ct: contact.city.toLowerCase().replace(/[^a-z]/g, "") } : {}),
          country: "pk",
          external_id: cartId,
        });
      }
      if (phoneOk || emailOk) meta.current = who;
      if (firstWho) track("checkout_contact", { value: total, currency: "PKR", content_type: "product", content_ids: items.map((i) => i.id) });
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, name, email, city, address, method, ready, items.length]);
  const saveContact = () => {};

  const lahore = method === "pickup" || isLahore(city);
  const delivery = deliveryLine(method, city);

  const validate = (): Errors => {
    const e: Errors = {};
    if (!phoneOk) e.phone = "Enter a mobile number, e.g. 0300 1234567";
    if (!name.trim()) e.name = "Your name, please";
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "Check the email, or leave it empty";
    if (method === "delivery") {
      if (!city.trim()) e.city = "Which city?";
      if (address.trim().length < 6) e.address = "House, street and area";
    }
    return e;
  };

  const place = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      const firstBad = document.querySelector<HTMLElement>(`[data-field="${Object.keys(e)[0]}"] input, [data-field="${Object.keys(e)[0]}"] textarea`);
      firstBad?.focus();
      return;
    }
    setBusy(true);
    setFail("");
    const ref = newOrderRef();
    const eventId = newEventId();
    const cityFinal = method === "pickup" ? "Lahore" : city.trim();
    const waText = orderWhatsAppText({ ref, items, total, name: name.trim(), city: cityFinal, method, qualify });
    // Same tap as the click, or the browser blocks it as a popup.
    const waWin = window.open(`https://wa.me/${VOLTEC_WHATSAPP}?text=${encodeURIComponent(waText)}`, "_blank", "noopener");
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref,
          eventId,
          cartId,
          href: location.href,
          adRef: getAdRef(),
          qualify,
          ab: { fit: fitVariant() },
          items: items.map((i) => ({ id: i.id, version: i.version, qty: i.qty })),
          contact: { name: name.trim(), phone: phoneOk, email: email.trim() },
          delivery: { method, city: cityFinal, address: address.trim() },
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ref) {
        setFail(d.error === "missing_fields" ? "Please check the highlighted fields." : `We couldn't save the order. Please try again, or send it on WhatsApp — ${SITE.phoneDisplay}.`);
        setBusy(false);
        return;
      }
      placed.current = true;
      track("add_payment_info", { ...cartPixel(items), payment_type: "bank_transfer", order_id: d.ref }, { eventId, serverCapi: true });
      clear();
      router.push(`/order/${d.ref}?placed=1${waWin ? "&wa=1" : ""}`);
    } catch {
      setFail("Network problem — please try again.");
      setBusy(false);
    }
  };

  const summary = useMemo(
    () => (
      <div className="co-sum-inner">
        <ul className="co-items">
          {items.map((i) => (
            <li key={lineKey(i)}>
              <span className="co-thumb">
                <Image src={i.image} alt="" width={64} height={64} sizes="64px" />
                <em>{i.qty}</em>
              </span>
              <span className="co-iname">
                <b>{i.model}</b>
                {i.version && <span>{i.version}{i.versionNote ? ` · ${i.versionNote}` : ""}</span>}
              </span>
              <span className="co-iprice">{fmtRs(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="co-lines">
          <div><span>Subtotal</span><span>{fmtRs(total)}</span></div>
          <div><span>Delivery</span><span className="co-dl">{method === "pickup" ? "Free" : lahore && city ? "Confirmed on WhatsApp" : city ? "Pay cargo on arrival" : "—"}</span></div>
        </div>
        <div className="co-total"><span>Total</span><b>{fmtRs(total)}</b></div>
        {qualify && (
          <p className="co-fit">
            <b>✓ Aap ke liye chuna:</b> {qualifyLine(qualify)}{" "}
            <button type="button" onClick={() => openFit({ mode: "cart", qty: 1, from: "checkout" })}>Badlein</button>
          </p>
        )}
        <ul className="co-trust">
          <li>Tested before it leaves</li>
          <li>1-year warranty</li>
          <li>Trusted since 1995</li>
        </ul>
      </div>
    ),
    [items, total, method, lahore, city, qualify, openFit],
  );

  if (!ready) return <section className="co"><div className="co-wrap co-loading" aria-busy="true" /></section>;

  if (!items.length) return <EmptyShop />;

  const err = (k: keyof Errors) => (errors[k] ? <span className="co-err">{errors[k]}</span> : null);

  return (
    <section className="co">
      <ShopFlow />
      <div className="co-wrap">
        <header className="co-top">
          <Link href="/" className="co-logo" aria-label="Voltec Appliances home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/logo-306.webp" alt="Voltec Appliances" width={110} height={37} />
          </Link>
          <ol className="co-steps" aria-label="Checkout steps">
            <li className="is-done">Cart</li>
            <li className="is-on">Details</li>
            <li>Pay &amp; WhatsApp</li>
          </ol>
        </header>

        {/* Phones: summary folds above the form */}
        <button type="button" className="co-sumtoggle" onClick={() => setSummaryOpen((v) => !v)} aria-expanded={summaryOpen}>
          <span>{summaryOpen ? "Hide" : "Show"} order summary</span>
          <b>{fmtRs(total)}</b>
        </button>
        <div className={`co-sum-phone ${summaryOpen ? "is-open" : ""}`}>{summary}</div>

        <div className="co-grid">
          <form className="co-form" onSubmit={place} noValidate autoComplete="on">
            <fieldset>
              <legend><span>1</span>Contact</legend>
              <div className="co-two">
                <label className={`co-field ${errors.phone ? "is-bad" : ""}`} data-field="phone">
                  <span>Mobile / WhatsApp number</span>
                  <input type="tel" name="tel" id="co-tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" value={phone}
                    onChange={(e) => { setPhone(e.target.value); if (errors.phone) setErrors((x) => ({ ...x, phone: undefined })); }} onBlur={saveContact} />
                  {err("phone")}
                </label>
                <label className={`co-field ${errors.name ? "is-bad" : ""}`} data-field="name">
                  <span>Full name</span>
                  <input type="text" name="name" id="co-name" autoComplete="name" placeholder="Muhammad Ali" value={name}
                    onChange={(e) => { setName(e.target.value); if (errors.name) setErrors((x) => ({ ...x, name: undefined })); }} onBlur={saveContact} />
                  {err("name")}
                </label>
              </div>
              <label className={`co-field ${errors.email ? "is-bad" : ""}`} data-field="email">
                <span>Email <i>optional — for your receipt</i></span>
                <input type="email" name="email" id="co-email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors((x) => ({ ...x, email: undefined })); }} />
                {err("email")}
              </label>
            </fieldset>

            <fieldset>
              <legend><span>2</span>Delivery</legend>
              <div className="co-choice" role="radiogroup" aria-label="Delivery">
                <button type="button" role="radio" aria-checked={method === "delivery"} className={method === "delivery" ? "is-on" : ""}
                  onClick={() => setMethod("delivery")}>
                  <b>Deliver to me</b>
                  <span>Anywhere in Pakistan</span>
                </button>
                <button type="button" role="radio" aria-checked={method === "pickup"} className={method === "pickup" ? "is-on" : ""}
                  onClick={() => setMethod("pickup")}>
                  <b>Pick up in Lahore</b>
                  <span>Abid Market showroom · free</span>
                </button>
              </div>
              {method === "delivery" ? (
                <>
                  <label className={`co-field ${errors.city ? "is-bad" : ""}`} data-field="city">
                    <span>City</span>
                    <input type="text" name="city" id="co-city" list="co-cities" autoComplete="address-level2" placeholder="Lahore" value={city}
                      onChange={(e) => { cityTouched.current = true; setCity(e.target.value); if (errors.city) setErrors((x) => ({ ...x, city: undefined })); }} onBlur={saveContact} />
                    <datalist id="co-cities">{PK_CITIES.map((c) => <option key={c} value={c} />)}</datalist>
                    {err("city")}
                  </label>
                  <label className={`co-field ${errors.address ? "is-bad" : ""}`} data-field="address">
                    <span>Address</span>
                    <textarea name="address" id="co-address" rows={2} autoComplete="street-address" placeholder="House, street, area" value={address} onChange={(e) => { setAddress(e.target.value); if (errors.address) setErrors((x) => ({ ...x, address: undefined })); }} />
                    {err("address")}
                  </label>
                </>
              ) : (
                <div className="co-pickup">
                  <b>{SITE.addressDisplay}</b>
                  <span>Mon–Sat 10:30am–8:30pm · see it tested before you take it home</span>
                </div>
              )}
              <p className="co-dline"><span aria-hidden="true">🚚</span> {delivery}</p>
            </fieldset>

            <fieldset>
              <legend><span>3</span>Payment</legend>
              <div className="co-pay is-on" role="radio" aria-checked="true">
                <div className="co-pay-h">
                  <span className="co-dot" aria-hidden="true" />
                  <b>Bank transfer</b>
                  <em>UBL · IBFT · Raast</em>
                </div>
                <ol>
                  <li>Place the order — you get our bank details on the next screen.</li>
                  <li>Transfer {fmtRs(total)} from any bank or app.</li>
                  <li>Send the receipt on WhatsApp — we confirm and dispatch.</li>
                </ol>
              </div>
              <p className="co-nocod">No cash on delivery. {method === "pickup" ? "Picking up? You can also pay at the showroom." : ""}</p>
            </fieldset>

            {fail && <p className="co-fail" role="alert">{fail}</p>}

            <button type="submit" className="co-place" disabled={busy}>
              {busy ? "Placing your order…" : <>Place order · {fmtRs(total)}</>}
            </button>
            <p className="co-after">
              <WhatsAppIcon size={15} /> WhatsApp opens with your order number, so you can send the receipt in one tap.
            </p>
            <p className="co-legal">
              By placing the order you agree to our <Link href="/warranty-returns">warranty and returns</Link>. We use your number only for this order.
            </p>
          </form>

          <aside className="co-sum" aria-label="Order summary">
            <h2>Order summary</h2>
            {summary}
            <Link href="/products/vt-svc-10k-inv" className="co-edit">← Edit cart</Link>
          </aside>
        </div>
      </div>
    </section>
  );
}
