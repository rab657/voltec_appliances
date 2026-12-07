// A/B tests on the website (client-safe, no imports).
//
// "fit" (Raheel, 2026-12-07: "let's AB test it"): does the fit questionnaire in front of Add to
// cart / Buy now cost sales?
//   gate → the questionnaire opens first (as it was from 2026-12-05 21:27)
//   open → Add to cart / Buy now go straight through; the questionnaire is an optional link
// Each browser is put in one group at random on its first visit and stays there (localStorage),
// so a returning visitor sees the same page. Every analytics event carries `ab_fit`
// (lib/analytics.ts), and orders keep it, so Ops can show the two funnels side by side.

export type FitVariant = "gate" | "open";
const KEY = "vt_ab_fit";
let memo: FitVariant | null = null;

export function fitVariant(): FitVariant | null {
  if (typeof window === "undefined") return null;
  if (!memo) pinFromUrl(); // a testing pin in the link wins over a stored or new group
  if (memo) return memo;
  try {
    const v = window.localStorage.getItem(KEY);
    if (v === "gate" || v === "open") return (memo = v);
    let r = Math.random();
    try {
      const b = new Uint8Array(1);
      crypto.getRandomValues(b);
      r = b[0] / 256;
    } catch {
      /* Math.random is fine */
    }
    memo = r < 0.5 ? "gate" : "open";
    window.localStorage.setItem(KEY, memo);
    return memo;
  } catch {
    // Storage blocked (private mode): still split, just not sticky across visits.
    return (memo = Math.random() < 0.5 ? "gate" : "open");
  }
}

/** For testing: ?ab_fit=gate or ?ab_fit=open on any page pins this browser to a group. */
export function pinFromUrl(): void {
  if (typeof window === "undefined") return;
  const v = new URLSearchParams(window.location.search).get("ab_fit");
  if (v === "gate" || v === "open") {
    memo = v;
    try {
      window.localStorage.setItem(KEY, v);
    } catch {
      /* ignore */
    }
  }
}
