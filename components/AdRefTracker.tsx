"use client";
import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { adParams, captureAdRef, getAdRef, tagWhatsAppHref } from "@/lib/ad-ref";

// Remembers the ad tag a visitor arrived with (lib/ad-ref.ts), logs one `ad_landing` event with
// it, and tags every WhatsApp link they tap with "(Ref: web-ad …)" so the chat in the Ops inbox
// shows it came from the website ad. Renders nothing; mounted once in the site layout.
export default function AdRefTracker() {
  useEffect(() => {
    const { ref, fresh } = captureAdRef();
    if (ref && fresh) track("ad_landing", adParams(ref));

    // Capture phase, before the link opens: rewrite its message for ad visitors only.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href*="wa.me/"], a[href*="api.whatsapp.com/"]') as
        | HTMLAnchorElement
        | null;
      if (!a) return;
      const r = getAdRef();
      if (r) a.href = tagWhatsAppHref(a.href, r);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
