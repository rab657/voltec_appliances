"use client";
import { useEffect } from "react";
import { track } from "@/lib/analytics";

// Fires a view_item / ViewContent event once per product page mount. With a price it carries
// the fields Meta needs to match AddToCart / checkout events to the same product (2026-12-05).
export default function ViewItemTracker({
  id,
  name,
  category,
  price,
}: {
  id: string;
  name: string;
  category: string;
  price?: number;
}) {
  useEffect(() => {
    track("view_item", {
      id,
      name,
      category,
      content_ids: [id],
      content_name: name,
      content_category: category,
      content_type: "product",
      ...(price ? { value: price, currency: "PKR" } : {}),
    });
  }, [id, name, category, price]);
  return null;
}
