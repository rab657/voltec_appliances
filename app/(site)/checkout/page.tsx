"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AcCheckout from "./AcCheckout";
import CartCheckout from "./CartCheckout";
import "@/styles/shop.css";

// /checkout?model=R3 → the AC line's single-product checkout (unchanged).
// /checkout            → the cart checkout (2026-12-05).
function Route() {
  const sp = useSearchParams();
  return sp.get("model") ? <AcCheckout /> : <CartCheckout />;
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <Route />
    </Suspense>
  );
}
