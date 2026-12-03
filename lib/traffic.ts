// Who is visiting: a person, a named crawler (AI assistant, search engine, social preview),
// some other automation, or our own development. Pure and tiny on purpose: it is imported by
// the browser tracker, the event collector and proxy.ts.
//
// Two jobs:
//  1. Keep automation and dev traffic out of GA4, the Meta Pixel and Meta CAPI, so ad
//     platforms and reports only learn from people. (2026-12-04: ~70% of GA "users" were bots.)
//  2. Count AI-assistant crawlers on purpose. "ChatGPT-User" fetching a page means a person
//     asked ChatGPT something and it read our page to answer: the leading signal for AI discovery.

export type CrawlerKind =
  | "ai-user" // fetched live because a person asked an assistant a question
  | "ai-search" // builds an AI assistant's search index
  | "ai-train" // collects training data
  | "search" // classic search engines (Bing also feeds ChatGPT search)
  | "social"; // link previews

export interface Crawler {
  name: string;
  kind: CrawlerKind;
}

// Order matters: the first match wins, so put the more specific token first.
// Every token here must also appear in the `has` user-agent regex in proxy.ts.
const CRAWLERS: { token: string; name: string; kind: CrawlerKind }[] = [
  { token: "ChatGPT-User", name: "ChatGPT (live fetch)", kind: "ai-user" },
  { token: "OAI-SearchBot", name: "ChatGPT search", kind: "ai-search" },
  { token: "GPTBot", name: "OpenAI training", kind: "ai-train" },
  { token: "Claude-User", name: "Claude (live fetch)", kind: "ai-user" },
  { token: "Claude-SearchBot", name: "Claude search", kind: "ai-search" },
  { token: "ClaudeBot", name: "Anthropic training", kind: "ai-train" },
  { token: "Perplexity-User", name: "Perplexity (live fetch)", kind: "ai-user" },
  { token: "PerplexityBot", name: "Perplexity search", kind: "ai-search" },
  { token: "Meta-ExternalFetcher", name: "Meta AI (live fetch)", kind: "ai-user" },
  { token: "meta-webindexer", name: "Meta AI search", kind: "ai-search" },
  { token: "meta-externalagent", name: "Meta AI training", kind: "ai-train" },
  { token: "MistralAI-User", name: "Mistral (live fetch)", kind: "ai-user" },
  { token: "DuckAssistBot", name: "DuckDuckGo AI", kind: "ai-user" },
  { token: "Google-CloudVertexBot", name: "Google Vertex AI", kind: "ai-search" },
  { token: "Applebot-Extended", name: "Apple AI training", kind: "ai-train" },
  { token: "Amazonbot", name: "Amazon (Alexa)", kind: "ai-search" },
  { token: "Bytespider", name: "ByteDance training", kind: "ai-train" },
  { token: "CCBot", name: "Common Crawl", kind: "ai-train" },
  { token: "cohere-ai", name: "Cohere", kind: "ai-train" },
  { token: "Googlebot", name: "Google", kind: "search" },
  { token: "Google-InspectionTool", name: "Google (Search Console test)", kind: "search" },
  { token: "bingbot", name: "Bing", kind: "search" },
  { token: "Applebot", name: "Apple (Siri, Spotlight)", kind: "search" },
  { token: "YandexBot", name: "Yandex", kind: "search" },
  { token: "Baiduspider", name: "Baidu", kind: "search" },
  { token: "DuckDuckBot", name: "DuckDuckGo", kind: "search" },
  { token: "facebookexternalhit", name: "Facebook link preview", kind: "social" },
  { token: "WhatsApp/", name: "WhatsApp link preview", kind: "social" },
  { token: "Twitterbot", name: "X link preview", kind: "social" },
  { token: "LinkedInBot", name: "LinkedIn link preview", kind: "social" },
  { token: "TelegramBot", name: "Telegram link preview", kind: "social" },
];

export function crawlerOf(ua: string | null | undefined): Crawler | null {
  if (!ua) return null;
  const lower = ua.toLowerCase();
  for (const c of CRAWLERS) {
    if (lower.includes(c.token.toLowerCase())) return { name: c.name, kind: c.kind };
  }
  return null;
}

// Other automation and our own tools. No backslashes, so the same source can be embedded
// in the inline GA/Pixel scripts. "bot" only counts when followed by / ; ) , or the end,
// so a "CUBOT" phone model is not called a bot. "Claude/" is the Claude desktop app's
// browser pane: that is us, not a customer.
export const AUTOMATION_UA_SOURCE =
  "crawl|spider|slurp|headless|lighthouse|python-|curl/|wget|httpclient|go-http|axios|node-fetch|scrapy|phantomjs|puppeteer|playwright|bot[/;),]|bot$|claude/";

const AUTOMATION_RE = new RegExp(AUTOMATION_UA_SOURCE, "i");

/** One regex source for named crawlers + other automation, for the inline GA/Pixel guard. */
export const BOT_UA_SOURCE = [AUTOMATION_UA_SOURCE, ...CRAWLERS.map((c) => c.token.toLowerCase())].join("|");

/** True for any user agent that is not a person's browser. */
export function isAutomationUA(ua: string | null | undefined): boolean {
  if (!ua) return true; // real browsers always send one
  return crawlerOf(ua) !== null || AUTOMATION_RE.test(ua);
}

/** Our own tools browsing the live site (the Claude desktop app's browser pane). */
export function isOwnToolUA(ua: string | null | undefined): boolean {
  return !!ua && /claude\//i.test(ua);
}

/** Browser side: is this page being driven by automation? */
export function isAutomatedBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return navigator.webdriver === true || isAutomationUA(navigator.userAgent);
}

// Networks that host servers, not people (from reverse DNS, see analytics-server.ts).
const DATACENTRE_ORGS = new Set([
  "fbsv", "amazonaws", "googleusercontent", "linodeusercontent", "colocrossing", "hetzner",
  "ovh", "digitalocean", "vultr", "contabo", "leaseweb", "m247", "choopa", "oraclecloud",
  "azure", "scaleway", "hostinger", "akamaitechnologies", "datacamp",
]);

export function isDatacentreOrg(org: string | null | undefined): boolean {
  return !!org && DATACENTRE_ORGS.has(org.toLowerCase());
}

export const PROD_HOSTS = ["voltecappliances.com", "www.voltecappliances.com"];

/**
 * How the first-party collector labels an event:
 * - "dev": not the live site (localhost, Vercel previews) or our own tools
 * - "crawler": a named crawler (AI assistant, search engine, link preview)
 * - "bot": other automation (headless browsers, scripts, data centres)
 * - "visitor": a browser that looks like a person. Not proof: the report only counts a
 *   visitor as real once they interact (an `engaged` event) or tap a contact button.
 */
export type TrafficClass = "dev" | "crawler" | "bot" | "visitor";
