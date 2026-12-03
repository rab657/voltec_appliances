"use client";
import { usePathname } from "next/navigation";
import UtilityStrip from "./UtilityStrip";
import SiteHeader from "./SiteHeader";

// Top-of-page chrome. On the homepage the header floats over the full-screen hero,
// so the utility strip is left out there (the hero and the trust band below it
// carry the phone and hours). Every other page keeps the strip above a solid
// header. The maroon "Since 1995" banner was removed (Raheel, 2026-12-03: "no value").
export default function TopChrome() {
  const pathname = usePathname() || "/";
  const home = pathname === "/";
  return (
    <>
      {!home && <UtilityStrip />}
      <SiteHeader overlay={home} />
    </>
  );
}
