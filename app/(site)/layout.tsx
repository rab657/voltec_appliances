import TopChrome from "@/components/TopChrome";
import SiteFooter from "@/components/SiteFooter";
import ContactRail from "@/components/ContactRail";
import "@/styles/header.css";

// Layout for the public-facing marketing site: shared header, footer and the
// persistent contact rail. The /admin shell intentionally omits this chrome.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopChrome />
      {children}
      <SiteFooter />
      <ContactRail />
    </>
  );
}
