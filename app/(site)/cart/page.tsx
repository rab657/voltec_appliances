import type { Metadata } from "next";
import CartPage from "./CartPage";
import "@/styles/shop.css";

export const metadata: Metadata = { title: "Your cart — Voltec", robots: { index: false, follow: false } };

export default function Page() {
  return <CartPage />;
}
