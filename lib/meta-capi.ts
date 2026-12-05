import "server-only";
import { createHash } from "node:crypto";
import { clientIp } from "./analytics-server";

// Meta Conversions API (server-side events). Mirrors the browser Pixel events
// from the same request, deduped via a shared event_id. Best-effort and
// non-throwing — analytics must never break the app. No-op until configured.

const PIXEL = process.env.META_PIXEL_ID || "1012908876950112";
const TOKEN = process.env.META_CAPI_TOKEN || "";
const VER = process.env.META_GRAPH_VERSION || "v21.0";

// Internal event name → Meta standard event (only mapped events are forwarded).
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

export function cookie(req: Request, name: string): string | undefined {
  const c = req.headers.get("cookie");
  if (!c) return undefined;
  const m = c.match(new RegExp("(?:^|; )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : undefined;
}

export interface Beacon {
  event: string;
  params?: Record<string, unknown>;
  path?: string;
  href?: string;
  ref?: string;
  event_id?: string;
}

export async function sendCapiEvent(req: Request, b: Beacon): Promise<void> {
  if (!PIXEL || !TOKEN) return; // not configured — silently skip
  const eventName = FB_STANDARD[b.event];
  if (!eventName) return; // only forward mapped standard events

  try {
    const user_data: Record<string, unknown> = {};
    const ip = clientIp(req);
    const ua = req.headers.get("user-agent") || "";
    if (ip) user_data.client_ip_address = ip;
    if (ua) user_data.client_user_agent = ua;
    const fbp = cookie(req, "_fbp");
    const fbc = cookie(req, "_fbc");
    if (fbp) user_data.fbp = fbp;
    if (fbc) user_data.fbc = fbc;
    if (Object.keys(user_data).length === 0) return; // CAPI needs ≥1 identifier

    // Whitelist custom_data so we never send fields Meta would reject.
    const p = b.params || {};
    const cd: Record<string, unknown> = {};
    const name = p.content_name ?? p.name;
    if (name) cd.content_name = name;
    if (Array.isArray(p.content_ids)) cd.content_ids = p.content_ids;
    else if (p.id) cd.content_ids = [p.id];
    if (p.value != null && !Number.isNaN(Number(p.value))) cd.value = Number(p.value);
    if (p.currency) cd.currency = p.currency;
    const cat = p.content_category ?? p.category;
    if (cat) cd.content_category = cat;
    if (p.content_type === "product") cd.content_type = "product";
    if (Array.isArray(p.contents)) cd.contents = p.contents;
    if (p.num_items != null && !Number.isNaN(Number(p.num_items))) cd.num_items = Number(p.num_items);

    const event: Record<string, unknown> = {
      event_name: eventName,
      event_time: Math.floor(Date.now() / 1000),
      action_source: "website",
      user_data,
    };
    if (b.href) event.event_source_url = b.href;
    if (b.event_id) event.event_id = b.event_id;
    if (Object.keys(cd).length) event.custom_data = cd;

    await fetch(
      `https://graph.facebook.com/${VER}/${PIXEL}/events?access_token=${encodeURIComponent(TOKEN)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: [event] }),
      },
    );
  } catch {
    /* never throw into the beacon path */
  }
}

// ---------- Server-built events (website orders) ----------
// The order API and Ops send these with the buyer's details, hashed as Meta asks
// (lower-case, trimmed, SHA-256), so Meta can match the order to the ad click even when the
// browser Pixel was blocked. The browser fires the same event with the same event_id.

const sha = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

export type ServerUser = {
  phone?: string; // 923xxxxxxxxx
  email?: string;
  name?: string;
  city?: string;
  externalId?: string; // our cart id
  fbp?: string;
  fbc?: string;
  ip?: string;
  ua?: string;
};

export async function sendServerEvent(e: {
  /** Standard event, or a custom one (e.g. "CheckoutContact") Meta audiences can use. */
  eventName: "AddPaymentInfo" | "Purchase" | "InitiateCheckout" | "Lead" | "CheckoutContact";
  eventId: string;
  sourceUrl?: string;
  /** "website" for anything the buyer did on the site; "system_generated" when Ops marks it paid. */
  actionSource?: "website" | "system_generated";
  eventTime?: number;
  user: ServerUser;
  custom: Record<string, unknown>;
}): Promise<boolean> {
  if (!PIXEL || !TOKEN) return false;
  try {
    const u = e.user;
    const user_data: Record<string, unknown> = { country: [sha("pk")] };
    if (u.phone) user_data.ph = [sha(u.phone.replace(/\D/g, ""))];
    if (u.email) user_data.em = [sha(u.email)];
    if (u.name) {
      const parts = u.name.trim().split(/\s+/);
      user_data.fn = [sha(parts[0])];
      if (parts.length > 1) user_data.ln = [sha(parts[parts.length - 1])];
    }
    if (u.city) user_data.ct = [sha(u.city.replace(/[^a-z]/gi, ""))];
    if (u.externalId) user_data.external_id = [sha(u.externalId)];
    if (u.fbp) user_data.fbp = u.fbp;
    if (u.fbc) user_data.fbc = u.fbc;
    if (u.ip) user_data.client_ip_address = u.ip;
    if (u.ua) user_data.client_user_agent = u.ua;
    const event: Record<string, unknown> = {
      event_name: e.eventName,
      event_time: e.eventTime ?? Math.floor(Date.now() / 1000),
      event_id: e.eventId,
      action_source: e.actionSource || "website",
      user_data,
      custom_data: e.custom,
    };
    if (e.sourceUrl) event.event_source_url = e.sourceUrl;
    const res = await fetch(`https://graph.facebook.com/${VER}/${PIXEL}/events?access_token=${encodeURIComponent(TOKEN)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [event] }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
