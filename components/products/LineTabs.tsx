"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Sticky product-line tabs (inspired by aptinverex.com's series tabs). On the
// products hub they jump to each line's section and follow the scroll; on a
// line page they link to the other lines.

export interface LineTab {
  key: string;
  label: string;
  href: string; // "#line-servo" (hub) or "/products?range=svc" (line pages)
  count: number;
}

export default function LineTabs({ tabs, active, label }: { tabs: LineTab[]; active?: string; label: string }) {
  const anchors = tabs.every((x) => x.href.startsWith("#"));
  const [cur, setCur] = useState(active ?? (anchors ? tabs[0]?.key : undefined));
  const bar = useRef<HTMLDivElement>(null);

  // Hub: highlight the section in view.
  useEffect(() => {
    if (!anchors) return;
    const els = tabs
      .map((x) => document.getElementById(x.href.slice(1)))
      .filter((e): e is HTMLElement => Boolean(e));
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setCur(vis[0].target.id.replace(/^line-/, ""));
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    els.forEach((e) => io.observe(e));
    // Back above the first line (e.g. scrolled to the top): highlight the first tab again.
    const onScroll = () => {
      const first = els[0];
      if (first && first.getBoundingClientRect().top > 160) setCur(first.id.replace(/^line-/, ""));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [anchors, tabs]);

  // Keep the active tab visible inside the scrolling bar.
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>(`[data-k="${cur}"]`);
    if (el && bar.current) {
      const b = bar.current.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      if (r.left < b.left || r.right > b.right) bar.current.scrollBy({ left: r.left - b.left - 16, behavior: "smooth" });
    }
  }, [cur]);

  return (
    <nav className="pl-tabs" aria-label={label}>
      <div className="container">
        <div className="pl-tabs-in" ref={bar}>
          {tabs.map((x) =>
            anchors ? (
              <a key={x.key} data-k={x.key} href={x.href} className={cur === x.key ? "on" : ""} aria-current={cur === x.key ? "true" : undefined}>
                {x.label} <span>{x.count}</span>
              </a>
            ) : (
              <Link key={x.key} data-k={x.key} href={x.href} className={cur === x.key ? "on" : ""} aria-current={cur === x.key ? "page" : undefined}>
                {x.label} <span>{x.count}</span>
              </Link>
            ),
          )}
        </div>
      </div>
    </nav>
  );
}
