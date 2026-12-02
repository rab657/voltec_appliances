import type { MetadataRoute } from "next";
import { absUrl } from "@/lib/site";

// Welcome both classic search crawlers and AI/answer-engine crawlers
// (AEO/LLM optimization): GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot,
// Google-Extended, etc. are explicitly allowed. Only the admin panel and the
// internal APIs are disallowed. /api/v1/ is the PUBLIC sizing API (2026-11-13),
// opened on purpose so answer engines can fetch it; the longer "allow" path
// wins over the "/api/" disallow.
const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Bytespider",
  "Amazonbot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: ["/", "/api/v1/"], disallow: ["/admin", "/api/"] },
      ...AI_BOTS.map((bot) => ({ userAgent: bot, allow: ["/", "/api/v1/"], disallow: ["/admin", "/api/"] })),
    ],
    sitemap: absUrl("/sitemap.xml"),
    host: absUrl("/"),
  };
}
