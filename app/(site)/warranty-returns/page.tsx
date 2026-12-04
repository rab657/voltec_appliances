import type { Metadata } from "next";
import Link from "next/link";
import { SITE, absUrl } from "@/lib/site";
import { getT } from "@/lib/i18n-server";

// Warranty and returns (Raheel, 2026-12-04): "no return policy for cells unless major issues with
// the entire stock" + "for stabilizers: we offer warranty and usually, if it doesn't work we offer
// half refunds and returns" → confirmed: within the 1-year warranty, repair first; if the team
// can't fix it, take it back and refund 50%. The customer pays the cargo to send it back.
// Google Merchant Center's return policies link here.
export const metadata: Metadata = {
  title: "Warranty and Returns",
  description:
    "Every Voltec stabilizer has a 1-year warranty. If our team can't repair it within the warranty, we take it back and refund half the price. Lithium cells are tested live before you pay.",
  alternates: { canonical: "/warranty-returns" },
  openGraph: { type: "website", title: "Warranty and Returns | Voltec Appliances", url: absUrl("/warranty-returns") },
};

const UPDATED = "4 December 2026";

const FAQS = [
  {
    q: "What warranty does a Voltec stabilizer have?",
    a: "Every Voltec stabilizer has a 1-year warranty from the date of delivery. If it stops working, message us on WhatsApp and our own service team checks and repairs it.",
  },
  {
    q: "Can I return a Voltec stabilizer?",
    a: "Yes, if it stops working within the 1-year warranty and our team cannot repair it. We take it back and refund half (50%) of the price you paid. You pay the cargo to send it back to us.",
  },
  {
    q: "Can I return lithium cells?",
    a: "No. Cells cannot be returned after delivery. Every cell can be tested live for voltage and internal resistance before you pay, and each has a scannable QR code. The only exception is a major problem across the whole stock you received.",
  },
  {
    q: "How do I make a warranty claim?",
    a: `Send the model, your order details and a short video or photo of the problem on WhatsApp ${SITE.phoneDisplay}. We reply the same day and tell you where to send the unit.`,
  },
];

export default async function WarrantyReturnsPage() {
  const t = await getT();
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <section className="page-head">
        <div className="container">
          <div className="crumbs">
            <Link href="/">{t("nav.home")}</Link> <span>/</span> <span>Warranty and returns</span>
          </div>
          <h1>Warranty and returns</h1>
          <p className="page-lede" style={{ maxWidth: "60ch" }}>
            How {SITE.name} handles warranty, repairs and returns, for buyers anywhere in Pakistan. Last updated {UPDATED}.
          </p>
        </div>
      </section>

      <section className="section hairline-top">
        <div className="container med-narrow legal-body">
          <h2 className="med-h2">Voltage stabilizers</h2>
          <ul>
            <li>
              <strong>1-year warranty</strong> on every Voltec stabilizer, from the date of delivery.
            </li>
            <li>
              <strong>Repair first.</strong> If your stabilizer stops working within the warranty, message us on
              WhatsApp. Our own service team checks it and repairs it.
            </li>
            <li>
              <strong>Half refund if we can&apos;t fix it.</strong> If our team cannot repair it within the warranty, we
              take it back and refund half (50%) of the price you paid.
            </li>
            <li>
              <strong>Sending it back:</strong> you pay the cargo to send the unit to us, or bring it to our showroom
              in Lahore.
            </li>
          </ul>

          <h2 className="med-h2">Lithium cells</h2>
          <ul>
            <li>
              <strong>No returns after delivery.</strong> Every cell can be tested live for voltage and internal
              resistance before you pay, and each has a scannable QR code.
            </li>
            <li>
              <strong>The exception:</strong> a major problem across the whole stock you received. Send us your test
              results on WhatsApp and we check it with you. You pay the cargo to send cells back.
            </li>
          </ul>

          <h2 className="med-h2">How to make a claim</h2>
          <p>
            Send the model, your order details and a short video or photo of the problem on WhatsApp{" "}
            <a href={`https://wa.me/${SITE.whatsapp}`}>{SITE.phoneDisplay}</a>. We reply the same day and tell you
            where to send the unit. You can also call {SITE.phoneDisplay} or visit our showroom at {SITE.addressDisplay}.
          </p>

          <h2 className="med-h2">Questions</h2>
          {FAQS.map((f) => (
            <div key={f.q}>
              <h3>{f.q}</h3>
              <p>{f.a}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
