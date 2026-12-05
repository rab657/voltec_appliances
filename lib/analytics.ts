// Unified client-side analytics dispatch.
// Fans every event out to GA4 (gtag), Facebook Pixel (fbq), and our own
// first-party collector (/api/track) used by the "living site" dashboard.

import { isAutomatedBrowser } from "./traffic";

// Public IDs (not secrets — they ship in the page anyway). Defaulted in code so
// tracking is live in every environment without depending on env config; env
// still overrides if set.
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-L04YY2FKCG";
export const FB_PIXEL_ID = process.env.NEXT_PUBLIC_FB_PIXEL_ID || "1012908876950112";

type Params = Record<string, unknown>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

// Map our internal event names to standard Facebook Pixel events where one fits.
const FB_STANDARD: Record<string, string> = {
  page_view: "PageView",
  view_item: "ViewContent",
  whatsapp_click: "Contact",
  phone_click: "Contact",
  directions_click: "FindLocation",
  lead: "Lead",
  begin_checkout: "InitiateCheckout",
  add_to_cart: "AddToCart",
  add_payment_info: "AddPaymentInfo",
  purchase: "Purchase",
};

// One id per event, shared between the browser Pixel (eventID) and the
// server-side Conversions API call (event_id) so Meta dedupes the pair.
function genId(): string {
  try {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function pageview(url: string) {
  if (typeof window === "undefined") return;
  const eventId = genId();
  if (GA_ID && window.gtag) {
    window.gtag("event", "page_view", { page_path: url });
  }
  if (FB_PIXEL_ID && window.fbq) {
    window.fbq("track", "PageView", {}, { eventID: eventId });
  }
  collect("page_view", { path: url }, eventId);
}

/** First-party only: the visitor touched, clicked or typed on this page (see Analytics.tsx). */
export function engaged() {
  if (typeof window === "undefined") return;
  collect("engaged", {});
}

// An inquiry = a person taps WhatsApp or Call (or sends the pre-order form). GA gets one
// `generate_lead` per inquiry (GA's standard name; it is the key event, Raheel 2026-12-04:
// "it's an inquiry → interested converts into a lead"). The button-level events
// (whatsapp_click / lead / phone_click) still go to GA as detail, not as key events.
// GA only exists for people on the live site (see Analytics.tsx), so bots never send one.
const INQUIRY_EVENTS = new Set(["whatsapp_click", "lead", "phone_click"]);
let lastInquiryAt = 0;

function inquiryMethod(event: string, params: Params): string {
  if (event === "phone_click") return "call";
  if (params.from === "preorder") return "pre-order form";
  return "whatsapp";
}

export type TrackOpts = {
  /** Use this id for the Pixel event (the server sends the matching CAPI event itself). */
  eventId?: string;
  /** The server already sends this event to Meta CAPI (with the buyer's hashed details): skip the beacon's copy. */
  serverCapi?: boolean;
};

export function newEventId(): string {
  return genId();
}

export function track(event: string, params: Params = {}, opts: TrackOpts = {}) {
  if (typeof window === "undefined") return;
  const eventId = opts.eventId || genId();
  if (GA_ID && window.gtag) {
    window.gtag("event", event, params);
    // One inquiry per tap: some buttons fire two events for the same tap.
    if (INQUIRY_EVENTS.has(event) && Date.now() - lastInquiryAt > 2000) {
      lastInquiryAt = Date.now();
      window.gtag("event", "generate_lead", {
        method: inquiryMethod(event, params),
        lead_source: params.from ?? "",
        product: params.product ?? "",
      });
    }
  }
  if (FB_PIXEL_ID && window.fbq) {
    const std = FB_STANDARD[event];
    if (std) window.fbq("track", std, params, { eventID: eventId });
    else window.fbq("trackCustom", event, params, { eventID: eventId });
  }
  collect(event, params, eventId, opts.serverCapi);
}

// First-party beacon to our own analytics endpoint (never blocks the UI).
// Also carries event_id + full href so the server can mirror to Meta CAPI.
function collect(event: string, params: Params, eventId?: string, serverCapi?: boolean) {
  try {
    const payload = JSON.stringify({
      event,
      params,
      path: typeof location !== "undefined" ? location.pathname : "",
      href: typeof location !== "undefined" ? location.href : "",
      ref: typeof document !== "undefined" ? document.referrer : "",
      event_id: eventId,
      ...(serverCapi ? { server_capi: true } : {}),
      ts: Date.now(),
      // Lets the collector label headless/automated browsers that use a normal user agent.
      ...(isAutomatedBrowser() ? { auto: true } : {}),
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", payload);
    } else {
      fetch("/api/track", {
        method: "POST",
        body: payload,
        keepalive: true,
        headers: { "Content-Type": "application/json" },
      }).catch(() => {});
    }
  } catch {
    /* analytics must never throw into the app */
  }
}
