import type { Product } from "./types";
import { familySlugOf } from "./showcase-data";

// Background tint for a product's card photo, matching its product line on
// /products and in the header menu (classes .t-servo/.t-ind/.t-cell/.t-avr/.t-part).
const BY_FAMILY: Record<string, string> = {
  svc: "servo",
  industrial: "ind",
  cells: "cell",
  avr: "avr",
  relay: "part",
  led: "part",
};

export function tintOf(p: Product): string {
  const fam = familySlugOf(p);
  if (fam && BY_FAMILY[fam]) return BY_FAMILY[fam];
  if (p.categoryId === "cells") return "cell";
  if (p.categoryId === "industrial") return "ind";
  if (p.categoryId === "parts") return "part";
  return "servo";
}
