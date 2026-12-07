"use client";
import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { adParams, aiParams, captureAdRef, captureAiRef, getAdRef, getAiRef, tagWhatsAppHref } from "@/lib/ad-ref";
import { pinFromUrl } from "@/lib/ab";

// Remembers the ad tag a visitor arrived with (lib/ad-ref.ts), logs one `ad_landing` event with
// it, and tags every WhatsApp link they tap with "(Ref: web-ad …)" so the chat in the Ops inbox
// shows it came from the website ad. AI-assistant visitors get "(Ref: web-ai chatgpt)" instead. Renders nothing; mounted once in the site layout.
export default function AdRefTracker() {
  useEffect(() => {
    pinFromUrl();
    const { ref, fresh } = captureAdRef();
    if (ref && fresh) track("ad_landing", adParams(ref));
    // AI assistants are tracked apart from ads (lib/ad-ref.ts → AiRef).
    const ai = captureAiRef();
    if (ai.ref && ai.fresh) track("ai_landing", aiParams(ai.ref));

    // Capture phase, before the link opens: rewrite its message for ad visitors only.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href*="wa.me/"], a[href*="api.whatsapp.com/"]') as
        | HTMLAnchorElement
        | null;
      if (!a) return;
      const r = getAdRef();
      const aiRef = r ? null : getAiRef();
      if (r) a.href = tagWhatsAppHref(a.href, r);
      else if (aiRef) a.href = tagWhatsAppHref(a.href, `web-ai ${aiRef.ai}`);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
