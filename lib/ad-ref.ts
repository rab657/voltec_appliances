// Ad visitors (Raheel, 2026-12-04: measure website vs WhatsApp conversion).
// When someone lands from an ad, the link carries utm_* tags (and Meta adds fbclid). We keep
// that tag for 7 days so that:
//   1. every WhatsApp tap from an ad visitor counts as a lead (Pixel Lead), with the tag in
//      our own event log;
//   2. the WhatsApp message they send ends with "(Ref: web-ad <campaign>-<content>)", so the
//      Ops inbox shows the chat as from the website ad and we can follow it to a sale.
// Client-safe: no imports. Storage can be blocked (private mode), so every access is guarded.

export interface AdRef {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  fb?: boolean; // the link had fbclid (Facebook/Instagram click)
  landing: string; // path they landed on
  at: number;
}

const KEY = "vt_ad";
const TTL = 7 * 24 * 60 * 60 * 1000;

function clean(v: string | null): string | undefined {
  const s = (v ?? "").trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 40);
  return s || undefined;
}

/** Read the ad tag from the current URL, if any, and remember it. `fresh` = it came from this URL. */
export function captureAdRef(): { ref: AdRef | null; fresh: boolean } {
  if (typeof window === "undefined") return { ref: null, fresh: false };
  const q = new URLSearchParams(window.location.search);
  const source = clean(q.get("utm_source"));
  const campaign = clean(q.get("utm_campaign"));
  const fb = q.has("fbclid");
  // An AI assistant's link (ChatGPT adds utm_source=chatgpt.com) is not an ad: see AiRef below.
  if (source && aiNameOf(source) && !campaign && !fb) return { ref: getAdRef(), fresh: false };
  if (source || campaign || fb) {
    const ref: AdRef = {
      source,
      medium: clean(q.get("utm_medium")),
      campaign,
      content: clean(q.get("utm_content")),
      fb: fb || undefined,
      landing: window.location.pathname,
      at: Date.now(),
    };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(ref));
    } catch {
      /* storage blocked: the tag still applies on this page view */
      memo = ref;
    }
    return { ref, fresh: true };
  }
  return { ref: getAdRef(), fresh: false };
}

let memo: AdRef | null = null;

export function getAdRef(): AdRef | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return memo;
    const ref = JSON.parse(raw) as AdRef;
    if (!ref || typeof ref.at !== "number" || Date.now() - ref.at > TTL) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return ref;
  } catch {
    return memo;
  }
}

/** Flat params for track(): empty for visitors who didn't come from an ad. */
export function adParams(ref: AdRef | null = getAdRef()): Record<string, string> {
  if (!ref) return {};
  const p: Record<string, string> = { ad_landing: ref.landing };
  if (ref.source) p.utm_source = ref.source;
  if (ref.medium) p.utm_medium = ref.medium;
  if (ref.campaign) p.utm_campaign = ref.campaign;
  if (ref.content) p.utm_content = ref.content;
  if (ref.fb) p.fbclid = "1";
  return p;
}

/** "web-ad solar-r1" for tagged ads, "web-fb" for a plain Facebook link click. */
export function adRefLabel(ref: AdRef): string {
  if (ref.campaign || ref.content) return `web-ad ${[ref.campaign, ref.content].filter(Boolean).join("-")}`;
  if (ref.source) return `web-ad ${ref.source}`;
  return "web-fb";
}

/** Add "(Ref: …)" to a wa.me / api.whatsapp.com link's message, once. */
export function tagWhatsAppHref(href: string, ref: AdRef | string): string {
  try {
    const u = new URL(href);
    const text = u.searchParams.get("text") ?? "";
    if (/\(Ref: web-/i.test(text)) return href;
    const label = typeof ref === "string" ? ref : adRefLabel(ref);
    u.searchParams.set("text", `${text}${text ? "\n\n" : ""}(Ref: ${label})`);
    return u.toString();
  } catch {
    return href;
  }
}

// ---------------------------------------------------------------------------------------------
// AI-assistant visitors (Raheel, 2026-12-04: "double down on AI assistants discovery" + monitor it).
// Someone who clicks through from ChatGPT, Perplexity, Gemini, Claude or Copilot arrives with
// utm_source=chatgpt.com (ChatGPT) or only a referrer. They are NOT ad visitors: their taps stay
// plain inquiries (no Pixel Lead), and their WhatsApp message ends "(Ref: web-ai chatgpt)", so the
// Ops "AI discovery" page can count chats that started in an AI assistant. Kept 7 days, like ads.

export interface AiRef {
  ai: string; // chatgpt · perplexity · gemini · claude · copilot · meta-ai · deepseek · grok
  landing: string;
  at: number;
}

const AI_KEY = "vt_ai";
const AI_NAMES: [RegExp, string][] = [
  [/chatgpt|openai/i, "chatgpt"],
  [/perplexity/i, "perplexity"],
  [/gemini|bard/i, "gemini"],
  [/claude|anthropic/i, "claude"],
  [/copilot/i, "copilot"],
  [/meta[.-]ai/i, "meta-ai"],
  [/deepseek/i, "deepseek"],
  [/grok/i, "grok"],
];

/** "chatgpt" for "chatgpt.com" / "chat.openai.com" / "chatgpt-com", … ; undefined if not an AI assistant. */
export function aiNameOf(s: string | null | undefined): string | undefined {
  if (!s) return undefined;
  for (const [re, name] of AI_NAMES) if (re.test(s)) return name;
  return undefined;
}

let aiMemo: AiRef | null = null;

/** Read an AI-assistant arrival (utm_source or referrer) and remember it. `fresh` = this page view. */
export function captureAiRef(): { ref: AiRef | null; fresh: boolean } {
  if (typeof window === "undefined") return { ref: null, fresh: false };
  const q = new URLSearchParams(window.location.search);
  let refHost = "";
  try {
    refHost = document.referrer ? new URL(document.referrer).hostname : "";
  } catch {
    /* no referrer */
  }
  const ai = aiNameOf(q.get("utm_source")) ?? aiNameOf(refHost);
  if (ai) {
    const ref: AiRef = { ai, landing: window.location.pathname, at: Date.now() };
    try {
      window.localStorage.setItem(AI_KEY, JSON.stringify(ref));
    } catch {
      aiMemo = ref;
    }
    return { ref, fresh: true };
  }
  return { ref: getAiRef(), fresh: false };
}

export function getAiRef(): AiRef | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AI_KEY);
    if (!raw) return aiMemo;
    const ref = JSON.parse(raw) as AiRef;
    if (!ref || typeof ref.at !== "number" || Date.now() - ref.at > TTL) {
      window.localStorage.removeItem(AI_KEY);
      return null;
    }
    return ref;
  } catch {
    return aiMemo;
  }
}

/** Flat params for track(): empty unless the visitor came from an AI assistant. */
export function aiParams(ref: AiRef | null = getAiRef()): Record<string, string> {
  return ref ? { ai_source: ref.ai, ai_landing: ref.landing } : {};
}
