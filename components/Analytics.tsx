"use client";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { GA_ID, FB_PIXEL_ID, pageview, engaged } from "@/lib/analytics";
import { BOT_UA_SOURCE, PROD_HOSTS } from "@/lib/traffic";

function RouteTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  useEffect(() => {
    const qs = searchParams?.toString();
    pageview(pathname + (qs ? `?${qs}` : ""));
  }, [pathname, searchParams]);

  // A person touches, clicks, uses the mouse wheel or types; bots that run our JavaScript
  // almost never send real input events (a plain "scroll" is left out: crawlers scroll
  // pages to load lazy content).
  // The first such interaction on each page sends one first-party `engaged` event, which
  // is what the traffic report uses to count a visit as a real person.
  useEffect(() => {
    let sent = false;
    const kinds = ["pointerdown", "keydown", "touchstart", "wheel"] as const;
    const onAct = () => {
      if (sent) return;
      sent = true;
      engaged();
      for (const k of kinds) window.removeEventListener(k, onAct);
    };
    for (const k of kinds) window.addEventListener(k, onAct, { passive: true });
    return () => {
      for (const k of kinds) window.removeEventListener(k, onAct);
    };
  }, [pathname]);
  return null;
}

// Load GA4 and the Meta Pixel only for people on the live site. Bots, headless browsers,
// AI crawlers that run JavaScript (Meta's ran ~670 page loads in 28 days) and our own
// localhost/preview browsing stay out, so GA reports and Meta's ad delivery learn from
// people only. The first-party collector still records everything, labelled.
const GUARD = `var __ua=navigator.userAgent||'';var __off=navigator.webdriver===true||new RegExp(${JSON.stringify(
  BOT_UA_SOURCE,
)},'i').test(__ua)||${JSON.stringify(PROD_HOSTS)}.indexOf(location.hostname)<0;`;

export default function Analytics() {
  return (
    <>
      {GA_ID && (
        <Script id="ga4-init" strategy="afterInteractive">
          {`
            (function(){
              ${GUARD}
              if (__off) return;
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              gtag('config', '${GA_ID}', { send_page_view: false });
              var s = document.createElement('script');
              s.async = true;
              s.src = 'https://www.googletagmanager.com/gtag/js?id=${GA_ID}';
              document.head.appendChild(s);
            })();
          `}
        </Script>
      )}

      {FB_PIXEL_ID && (
        <>
          <Script id="fb-pixel-init" strategy="afterInteractive">
            {`
              (function(){
                ${GUARD}
                if (__off) return;
                !function(f,b,e,v,n,t,s)
                {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                n.queue=[];t=b.createElement(e);t.async=!0;
                t.src=v;s=b.getElementsByTagName(e)[0];
                s.parentNode.insertBefore(t,s)}(window, document,'script',
                'https://connect.facebook.net/en_US/fbevents.js');
                fbq('init', '${FB_PIXEL_ID}');
              })();
            `}
          </Script>
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              height="1"
              width="1"
              style={{ display: "none" }}
              alt=""
              src={`https://www.facebook.com/tr?id=${FB_PIXEL_ID}&ev=PageView&noscript=1`}
            />
          </noscript>
        </>
      )}

      <Suspense fallback={null}>
        <RouteTracker />
      </Suspense>
    </>
  );
}
