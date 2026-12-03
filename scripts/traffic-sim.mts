// Offline checks for lib/traffic.ts, the collector's labels and proxy.ts's crawler matcher.
// Run from web/ with a tsconfig that maps "server-only" to an empty stub, and Node's
// AsyncLocalStorage on globalThis (Next's server modules expect it):
//   npx tsx --tsconfig <sim>/tsconfig.sim.json --import <sim>/als.mjs scripts/traffic-sim.mts
// tsconfig.sim.json: extends ./tsconfig.json, paths "server-only" -> a file with `export {};`
// als.mjs: import { AsyncLocalStorage } from "node:async_hooks"; globalThis.AsyncLocalStorage = AsyncLocalStorage;
import testing from "next/experimental/testing/server";
import { crawlerOf, isAutomationUA, BOT_UA_SOURCE } from "../lib/traffic";
import { classifyTraffic } from "../lib/analytics-server";
import { config } from "../proxy";

const UA = {
  androidChrome: "Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36",
  cubotPhone: "Mozilla/5.0 (Linux; Android 11; CUBOT_X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
  iphoneFbApp: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.0]",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  chatgptUser: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ChatGPT-User/1.0; +https://openai.com/bot)",
  oaiSearch: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.3; +https://openai.com/searchbot",
  gptbot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
  perplexityUser: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
  claudeUser: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
  metaIndexer: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
  metaAgent: "meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
  googlebot: "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  bingbot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/145.0.0.0 Safari/537.36",
  headless: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.8127.0 Safari/537.36",
  ahrefs: "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
  petal: "Mozilla/5.0 (Linux; Android 7.0;) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; PetalBot;+https://webmaster.petalsearch.com/site/petalbot)",
  curl: "curl/8.7.1",
  claudePane: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Claude/1.3.2 Chrome/142.0.0.0 Electron/39 Safari/537.36",
};

let fail = 0;
const check = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${JSON.stringify(got)}${ok ? "" : ` (want ${JSON.stringify(want)})`}`);
};

// 1. People are people, automation is automation.
for (const k of ["androidChrome", "cubotPhone", "iphoneFbApp", "macSafari"] as const) check(`person ${k}`, isAutomationUA(UA[k]), false);
for (const k of ["headless", "ahrefs", "petal", "curl", "metaAgent", "googlebot"] as const) check(`automation ${k}`, isAutomationUA(UA[k]), true);

// 2. Named crawlers, kind first.
check("ChatGPT-User", crawlerOf(UA.chatgptUser)?.kind, "ai-user");
check("OAI-SearchBot", crawlerOf(UA.oaiSearch)?.kind, "ai-search");
check("GPTBot", crawlerOf(UA.gptbot)?.kind, "ai-train");
check("Perplexity-User", crawlerOf(UA.perplexityUser)?.kind, "ai-user");
check("Claude-User", crawlerOf(UA.claudeUser)?.kind, "ai-user");
check("meta-webindexer", crawlerOf(UA.metaIndexer)?.kind, "ai-search");
check("Googlebot", crawlerOf(UA.googlebot)?.kind, "search");
check("bingbot", crawlerOf(UA.bingbot)?.kind, "search");
check("headless is no named crawler", crawlerOf(UA.headless), null);

// 3. The inline GA/Pixel guard regex agrees.
const guard = new RegExp(BOT_UA_SOURCE, "i");
for (const k of Object.keys(UA) as (keyof typeof UA)[]) {
  const want = ["androidChrome", "cubotPhone", "iphoneFbApp", "macSafari"].includes(k) ? false : true;
  check(`guard ${k}`, guard.test(UA[k]), want);
}

// 4. Collector labels.
const req = (host: string, ua: string) => new Request(`https://${host}/api/track`, { headers: { host, "user-agent": ua } });
check("live site, phone", classifyTraffic(req("voltecappliances.com", UA.androidChrome), "39.37.1.2", UA.androidChrome, "ptcl", { event: "page_view" }), "visitor");
check("live site, phone, webdriver", classifyTraffic(req("voltecappliances.com", UA.androidChrome), "39.37.1.2", UA.androidChrome, null, { event: "page_view", auto: true }), "bot");
check("live site, Chrome from AWS", classifyTraffic(req("voltecappliances.com", UA.macSafari), "3.1.2.3", UA.macSafari, "amazonaws", { event: "page_view" }), "bot");
check("live site, Meta indexer", classifyTraffic(req("voltecappliances.com", UA.metaIndexer), "57.141.0.1", UA.metaIndexer, "fbsv", { event: "page_view" }), "crawler");
check("localhost", classifyTraffic(req("localhost", UA.androidChrome), "::1", UA.androidChrome, null, { event: "page_view" }), "dev");
check("vercel preview", classifyTraffic(req("voltec-appliances-git-x.vercel.app", UA.androidChrome), "39.37.1.2", UA.androidChrome, null, { event: "page_view" }), "dev");
check("Claude pane on live", classifyTraffic(req("www.voltecappliances.com", UA.claudePane), "39.37.1.2", UA.claudePane, null, { event: "page_view" }), "dev");

// 5. proxy.ts: crawlers hit it on pages, people never do; admin stays covered.
const m = (url: string, ua: string) => testing.unstable_doesMiddlewareMatch({ config, url, headers: { "user-agent": ua } });
check("proxy: ChatGPT-User on a product page", m("/products/vt-svc-10k", UA.chatgptUser), true);
check("proxy: GPTBot on /llms.txt", m("/llms.txt", UA.gptbot), true);
check("proxy: OAI-SearchBot on /", m("/", UA.oaiSearch), true);
check("proxy: Perplexity-User on public API", m("/api/v1/stabilizer-size?kw=6", UA.perplexityUser), true);
check("proxy: Googlebot on a blog post", m("/blog/inverter-tripping-low-high-voltage", UA.googlebot), true);
check("proxy: person on a product page", m("/products/vt-svc-10k", UA.androidChrome), false);
check("proxy: person on /", m("/", UA.iphoneFbApp), false);
check("proxy: crawler on _next asset", m("/_next/static/chunks/a.js", UA.googlebot), false);
check("proxy: crawler on /assets image", m("/assets/cards/svc15-studio.webp", UA.googlebot), false);
check("proxy: crawler on /api/track", m("/api/track", UA.metaIndexer), false);
check("proxy: person on /admin", m("/admin/products", UA.macSafari), true);
check("proxy: person on /api/admin", m("/api/admin/products", UA.macSafari), true);

console.log(fail ? `\n${fail} FAILED` : "\nall passed");
process.exit(fail ? 1 : 0);
