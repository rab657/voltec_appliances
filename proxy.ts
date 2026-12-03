import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { ADMIN_COOKIE, isValidSession, authEnabled } from "@/lib/admin-auth";
import { recordCrawl } from "@/lib/analytics-server";
import { crawlerOf } from "@/lib/traffic";

// Two jobs:
// 1. Protect the CMS (/admin/**) and its API (/api/admin/**) behind the admin session
//    cookie. The login routes themselves are always reachable.
// 2. Log named crawlers (AI assistants, search engines, link previews) that fetch our
//    pages. Most never run JavaScript, so the browser tracker cannot see them. The second
//    matcher only fires for those user agents, so people's page loads never pass through
//    here and pay nothing for it.
export function proxy(req: NextRequest, event: NextFetchEvent) {
  const { pathname } = req.nextUrl;

  if (crawlerOf(req.headers.get("user-agent"))) {
    event.waitUntil(recordCrawl(req, pathname + req.nextUrl.search));
  }

  const isAdmin = pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  if (!isAdmin) return NextResponse.next();

  const isLogin = pathname === "/admin/login" || pathname === "/api/admin/login";
  if (isLogin || !authEnabled()) return NextResponse.next();

  const ok = isValidSession(req.cookies.get(ADMIN_COOKIE)?.value);
  if (ok) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    {
      // Pages, llms.txt, robots, sitemap and the public /api/v1 — not build assets or images.
      source: "/((?!_next/|assets/|api/(?!v1/)|favicon|icon|apple-icon|opengraph-image).*)",
      // Must list every token in lib/traffic.ts CRAWLERS (matched as ^value$, case-sensitive).
      has: [
        {
          type: "header",
          key: "user-agent",
          value:
            ".*(ChatGPT-User|OAI-SearchBot|GPTBot|Claude-User|Claude-SearchBot|ClaudeBot|Perplexity-User|PerplexityBot|Meta-ExternalFetcher|meta-webindexer|meta-externalagent|MistralAI-User|DuckAssistBot|Google-CloudVertexBot|Applebot|Amazonbot|Bytespider|CCBot|cohere-ai|Googlebot|Google-InspectionTool|bingbot|YandexBot|Baiduspider|DuckDuckBot|facebookexternalhit|WhatsApp/|Twitterbot|LinkedInBot|TelegramBot).*",
        },
      ],
    },
  ],
};
