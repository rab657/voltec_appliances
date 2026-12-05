"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { getAdRef } from "@/lib/ad-ref";
import { cartCount, cartTotal, lineKey, MAX_QTY, pixelContents, SHOP_CURRENCY, type CartItem, type DeliveryMethod, type Qualify } from "@/lib/shop";

/** What the buyer was doing when the fit questionnaire opened: finish it for them afterwards. */
export type FitIntent = { mode: "cart" | "buy"; qty: number; from: string; productId?: string };

// The website cart (2026-12-05). Lives in localStorage so it survives a closed tab; a copy goes
// to /api/cart (debounced) so an abandoned checkout with a phone number can be followed up.
// Pixel: AddToCart on add, InitiateCheckout on the checkout page (see CartCheckout.tsx).

type Contact = { name?: string; phone?: string; phoneRaw?: string; email?: string; city?: string; address?: string; delivery?: DeliveryMethod };
type Step = "cart" | "checkout" | "contact" | "placed";

type Ctx = {
  ready: boolean;
  items: CartItem[];
  count: number;
  total: number;
  cartId: string;
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (item: CartItem, opts?: { from?: string; silent?: boolean }) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Rebuild the cart from a reminder link (/cart?restore=<cartId>). */
  restore: (id: string, items: CartItem[]) => void;
  /** Called by the checkout as the buyer fills the form (phone/name/city), and on each step. */
  syncCheckout: (step: Step, contact?: Contact) => void;
  /** Last added line, for the drawer's "Added" flash. */
  lastAdded: string | null;
  /** Fit questionnaire answers (kept in the browser, sent with the cart). */
  qualify: Qualify | null;
  setQualify: (q: Qualify) => void;
  /** Open the questionnaire; when answered it adds the right model and continues (cart or checkout). */
  fitIntent: FitIntent | null;
  openFit: (intent: FitIntent) => void;
  closeFit: () => void;
};

const CartCtx = createContext<Ctx | null>(null);
const KEY = "vt_cart";
const ID_KEY = "vt_cart_id";
const FIT_KEY = "vt_qualify";

function uuid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (Math.random() * 16) >> (+c / 4)).toString(16));
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartId, setCartId] = useState("");
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const [qualify, setQualifyState] = useState<Qualify | null>(null);
  const [fitIntent, setFitIntent] = useState<FitIntent | null>(null);
  const qualifyRef = useRef<Qualify | null>(null);
  const itemsRef = useRef<CartItem[]>([]);
  const step = useRef<Step>("cart");
  const contact = useRef<Contact>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load once.
  useEffect(() => {
    let id = "";
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed.filter((x) => x && x.id && x.price > 0 && x.qty > 0));
      }
      const q = JSON.parse(localStorage.getItem(FIT_KEY) || "null");
      if (q && q.use && q.size && q.low) { setQualifyState(q); qualifyRef.current = q; }
      id = localStorage.getItem(ID_KEY) || "";
      if (!id) {
        id = uuid();
        localStorage.setItem(ID_KEY, id);
      }
    } catch {
      id = id || uuid();
    }
    setCartId(id);
    setReady(true);
  }, []);

  useEffect(() => { itemsRef.current = items; }, [items]);

  // Save + copy to the server.
  const push = useCallback(
    (next: CartItem[]) => {
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      if (!cartId) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const body = JSON.stringify({
          cartId,
          items: next.map((i) => ({ id: i.id, version: i.version, qty: i.qty })),
          step: step.current,
          contact: contact.current,
          qualify: qualifyRef.current,
          adRef: getAdRef(),
          landing: typeof location !== "undefined" ? location.pathname : "",
        });
        fetch("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
      }, 900);
    },
    [cartId],
  );

  const add = useCallback(
    (item: CartItem, opts: { from?: string; silent?: boolean } = {}) => {
      setItems((prev) => {
        const k = lineKey(item);
        const found = prev.find((x) => lineKey(x) === k);
        const next = found
          ? prev.map((x) => (lineKey(x) === k ? { ...x, qty: Math.min(MAX_QTY, x.qty + item.qty), price: item.price } : x))
          : [...prev, item];
        push(next);
        return next;
      });
      setLastAdded(lineKey(item));
      track("add_to_cart", {
        content_ids: [item.id],
        content_name: item.name,
        content_type: "product",
        contents: [{ id: item.id, quantity: item.qty, item_price: item.price }],
        value: item.price * item.qty,
        currency: SHOP_CURRENCY,
        version: item.version,
        from: opts.from || "pdp",
      });
      if (!opts.silent) setOpen(true);
    },
    [push],
  );

  const setQty = useCallback(
    (key: string, qty: number) =>
      setItems((prev) => {
        const next = prev.map((x) => (lineKey(x) === key ? { ...x, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : x));
        push(next);
        return next;
      }),
    [push],
  );

  const remove = useCallback(
    (key: string) =>
      setItems((prev) => {
        const gone = prev.find((x) => lineKey(x) === key);
        const next = prev.filter((x) => lineKey(x) !== key);
        if (gone) track("remove_from_cart", { content_ids: [gone.id], value: gone.price * gone.qty, currency: SHOP_CURRENCY, version: gone.version });
        push(next);
        return next;
      }),
    [push],
  );

  // After an order: empty the cart and start a fresh cart id (the old one now belongs to the order).
  const clear = useCallback(() => {
    setItems([]);
    step.current = "cart";
    contact.current = {};
    const id = uuid();
    try {
      localStorage.setItem(KEY, "[]");
      localStorage.setItem(ID_KEY, id);
    } catch {
      /* ignore */
    }
    setCartId(id);
  }, []);

  const restore = useCallback(
    (id: string, next: CartItem[]) => {
      try {
        localStorage.setItem(ID_KEY, id);
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      setCartId(id);
      setItems(next);
      track("cart_restored", { value: cartTotal(next), currency: SHOP_CURRENCY });
    },
    [],
  );

  const setQualify = useCallback(
    (q: Qualify) => {
      const v = { ...q, at: Date.now() };
      qualifyRef.current = v;
      setQualifyState(v);
      try { localStorage.setItem(FIT_KEY, JSON.stringify(v)); } catch { /* ignore */ }
      push(itemsRef.current); // save the answers on the cart now, not at the next cart change
    },
    [push],
  );
  const openFit = useCallback((intent: FitIntent) => setFitIntent(intent), []);
  const closeFit = useCallback(() => setFitIntent(null), []);

  const syncCheckout = useCallback(
    (s: Step, c?: Contact) => {
      step.current = s;
      if (c) contact.current = { ...contact.current, ...c };
      push(items);
    },
    [items, push],
  );

  // Esc closes the drawer; lock the page scroll while it is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const value = useMemo<Ctx>(
    () => ({ ready, items, count: cartCount(items), total: cartTotal(items), cartId, open, setOpen, add, setQty, remove, clear, restore, syncCheckout, lastAdded, qualify, setQualify, fitIntent, openFit, closeFit }),
    [ready, items, cartId, open, add, setQty, remove, clear, restore, syncCheckout, lastAdded, qualify, setQualify, fitIntent, openFit, closeFit],
  );
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

export function useCart(): Ctx {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}

/** Pixel params for the whole cart. */
export function cartPixel(items: CartItem[]) {
  return {
    content_ids: items.map((i) => i.id),
    content_type: "product",
    contents: pixelContents(items),
    num_items: cartCount(items),
    value: cartTotal(items),
    currency: SHOP_CURRENCY,
  };
}
