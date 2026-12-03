"use client";
import { usePathname } from "next/navigation";
import ImportedBanner from "./ImportedBanner";
import UtilityStrip from "./UtilityStrip";
import SiteHeader from "./SiteHeader";

// Top-of-page chrome. On the homepage the header floats over the full-screen hero,
// so the banner and utility strip are left out there (the hero and the trust band
// below it carry the positioning line, phone and hours). Every other page keeps
// both strips above a solid header.
export default function TopChrome() {
  const pathname = usePathname() || "/";
  const home = pathname === "/";
  return (
    <>
      {!home && (
        <>
          <ImportedBanner />
          <UtilityStrip />
        </>
      )}
      <SiteHeader overlay={home} />
    </>
  );
}
