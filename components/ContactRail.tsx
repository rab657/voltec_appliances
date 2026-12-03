"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { whatsappLink } from "@/lib/wa-link";
import { SITE } from "@/lib/site";
import { WhatsAppIcon, PhoneIcon, PinIcon, MailIcon, QrIcon } from "./icons";
import { track } from "@/lib/analytics";
import { adParams, aiParams, getAdRef } from "@/lib/ad-ref";
import { useI18n } from "./I18nProvider";

// Persistent right-edge contact rail — one tap to reach Voltec by every channel:
// call, WhatsApp, email, visit (directions), and a scan-to-chat QR. Labels slide
// out on hover; on phones it becomes a bottom bar of three: Call us · WhatsApp us ·
// Visit us (Raheel, 2026-12-03: "remove email us… keep three").
export default function ContactRail() {
  const [qr, setQr] = useState(false);
  const { t } = useI18n();
  const pathname = usePathname() || "";

  // The ad landing pages (/solar, /ac) are lead-gen: a WhatsApp tap there IS a
  // lead, so fire `lead` (Pixel Lead) — not `whatsapp_click` (Contact) — so Meta
  // can optimize toward it and the ad report counts it. The rail is where nearly
  // all landing-page contacts actually happen (people take the 1-tap rail over
  // the in-page picker), so this is the fix that makes those leads measurable.
  // + /stabilizer-for-solar-inverter, the solar ads' landing page (2026-12-04).
  const isLanding = /^\/(solar|ac|stabilizer-for-solar-inverter)(\/|$)/.test(pathname);
  const waEvent = isLanding ? "lead" : "whatsapp_click";
  const from = isLanding ? pathname.split("/")[1] : "";
  // Product pages carry their own phone bar (Call + WhatsApp for that product).
  const isPdp = /^\/products\/[^/]+\/?$/.test(pathname);

  const tel = `tel:${SITE.phone.replace(/[^+\d]/g, "")}`;
  const wa = whatsappLink();
  const maps = SITE.directionsUrl;
  const mail = `mailto:${SITE.email}`;

  const items = [
    {
      key: "call",
      tkey: "rail.call",
      href: tel,
      Icon: PhoneIcon,
      label: "Call us",
      sub: SITE.phoneDisplay,
      onClick: () => track("contact_rail", { method: "call" }),
    },
    {
      key: "wa",
      tkey: "rail.whatsapp",
      href: wa,
      ext: true,
      Icon: WhatsAppIcon,
      label: "WhatsApp",
      sub: "Chat with us now",
      subkey: "rail.wa.sub",
      /** Phone bar label ("WhatsApp us"); the desktop rail keeps the short one. */
      mkey: "p2.waUs",
      onClick: () =>
        track(waEvent === "lead" || getAdRef() ? "lead" : "whatsapp_click", {
          product: "rail",
          channel: "whatsapp",
          from,
          ...adParams(),
          ...aiParams(),
        }),
    },
    {
      key: "email",
      tkey: "rail.email",
      href: mail,
      Icon: MailIcon,
      label: "Email us",
      sub: SITE.email,
      onClick: () => track("contact_rail", { method: "email" }),
    },
    {
      key: "visit",
      tkey: "rail.visit",
      href: maps,
      ext: true,
      Icon: PinIcon,
      label: "Visit us",
      sub: "Lahore showroom — get directions",
      subkey: "rail.visit.sub",
      onClick: () => track("contact_rail", { method: "visit" }),
    },
  ];

  return (
    <aside className={`crail${isPdp ? " is-pdp" : ""}`} aria-label="Contact Voltec">
      <ul className="crail-list">
        {items.map((it) => {
          const Icon = it.Icon;
          return (
            <li key={it.key} className={`crail-${it.key}-li`}>
              <a
                className={`crail-item crail-${it.key}`}
                href={it.href}
                {...(it.ext ? { target: "_blank", rel: "noopener" } : {})}
                onClick={it.onClick}
                aria-label={`${t(it.tkey)} — ${it.subkey ? t(it.subkey) : it.sub}`}
              >
                <span className="crail-ic">
                  <Icon size={22} />
                </span>
                <span className={`crail-label${it.mkey ? " is-d" : ""}`}>{t(it.tkey)}</span>
                {it.mkey && <span className="crail-label is-m">{t(it.mkey)}</span>}
                <span className="crail-pop" aria-hidden="true">
                  <strong>{t(it.tkey)}</strong>
                  <span>{it.subkey ? t(it.subkey) : it.sub}</span>
                </span>
              </a>
            </li>
          );
        })}

        {/* Scan-to-chat QR — desktop visitors continue on their phone */}
        <li className="crail-qr-li" onMouseLeave={() => setQr(false)}>
          <button
            type="button"
            className="crail-item crail-qr"
            aria-label={t("rail.scan.t")}
            aria-expanded={qr}
            onMouseEnter={() => setQr(true)}
            onClick={() => {
              setQr(true);
              track("contact_rail", { method: "qr" });
            }}
          >
            <span className="crail-ic">
              <QrIcon size={22} />
            </span>
            <span className="crail-label">{t("rail.scan")}</span>
            <span className="crail-pop" aria-hidden="true">
              <strong>{t("rail.scan.t")}</strong>
              <span>{t("rail.scan.sub")}</span>
            </span>
          </button>
          {qr && (
            <div className="crail-qrcard" role="dialog" aria-label={t("rail.scan.t")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=170x170&margin=0&qzone=1&data=${encodeURIComponent(wa)}`}
                alt={t("rail.scan.t")}
                width={150}
                height={150}
                loading="lazy"
              />
              <p>{t("rail.qr.p")}</p>
            </div>
          )}
        </li>
      </ul>

      {/* Live-team avatar — friendly nudge straight to WhatsApp */}
      <a
        className="crail-agent"
        href={wa}
        target="_blank"
        rel="noopener"
        aria-label={t("rail.agent.t")}
        onClick={() => track(waEvent, { product: "rail-agent", channel: "whatsapp", from })}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/engineer-120.webp" alt={t("rail.agent.t")} width={120} height={120} loading="lazy" decoding="async" />
        <span className="crail-agent-dot" aria-hidden="true"></span>
        <span className="crail-pop" aria-hidden="true">
          <strong>{t("rail.agent.t")}</strong>
          <span>{t("rail.agent.sub")}</span>
        </span>
      </a>
    </aside>
  );
}
