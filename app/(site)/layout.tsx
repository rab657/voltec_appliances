import TopChrome from "@/components/TopChrome";
import SiteFooter from "@/components/SiteFooter";
import ContactRail from "@/components/ContactRail";
import AdRefTracker from "@/components/AdRefTracker";
import { CartProvider } from "@/components/cart/CartProvider";
import CartDrawer from "@/components/cart/CartDrawer";
import FitQuiz from "@/components/cart/FitQuiz";
import "@/styles/header.css";
import "@/styles/shop.css";

// Layout for the public-facing marketing site: shared header, footer and the
// persistent contact rail. The /admin shell intentionally omits this chrome.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <TopChrome />
      {children}
      <SiteFooter />
      <ContactRail />
      <AdRefTracker />
      <CartDrawer />
      <FitQuiz />
    </CartProvider>
  );
}
