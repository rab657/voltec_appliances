// Shared domain types for Voltec

export type CategoryId =
  | "all"
  | "stabilizers"
  | "industrial"
  | "cells"
  | "parts";

export type Tech = "IGBT" | "SCR" | "SVC" | "AVR" | "LFP" | "BMS" | "Relay" | "LED";

export type Spec = [string, string];

export interface Product {
  id: string;
  name: string;
  category: string;
  categoryId: CategoryId;
  tech: Tech;
  badge?: string;
  /** Slug of a dedicated showcase landing page family, e.g. "stabilizer". */
  showcase?: string;
  tagline: string;
  /** 3–4 word line for listing cards (Raheel, 2026-12-03: "3-4 words"). */
  short?: string;
  highlight?: [string, string];
  description: string;
  image: string;
  /** Clean product photo for listing cards when `image` is a poster with baked-in text. */
  cardImage?: string;
  specs: Spec[];
  status?: "upcoming";
  /** Hide from catalog listings/navigation (kept in data for easy re-enable). */
  hidden?: boolean;
  /** Gallery images. First entry is the primary/cover image and should match
      `image`. Set here or overridden per-product by the admin UI. */
  images?: string[];
  /** Product videos: YouTube/Vimeo links, or `assets/…` files we ship (those
      carry a sibling `-poster.webp` — see lib/video.ts). Admin-overridable. */
  videos?: string[];
  /** Plain-language "what it runs", e.g. "Small home — 1–2 ACs + basics". */
  useFor?: string;
  /** Price in PKR. Optional — when unset the UI shows "Request price". */
  price?: number;
  /** Former price in PKR — shown struck-through with a SAVE badge when > price.
      Only set this to a price the product genuinely sold at. */
  compareAt?: number;
  /** Public datasheet PDF (under /public) — shows a "View datasheet" button. */
  datasheet?: string;
  /** Product brochure shown as its own block on the product page: the PDF and
      its page images (under /public, no leading slash). */
  brochure?: { pdf: string; pages: string[] };
  /** A guide page to link from the product page, e.g. the solar-inverter overview. */
  guide?: { href: string; label: string };
  /** Key feature bullets for the description section (Alladin-style PDP). */
  features?: string[];
  /** Product page content (redesign, 2026-12-03): every field is optional and
      falls back to defaults taken from the specs. Order on the page: hero →
      full specs → key features → problem/fix → extra cards → live test → FAQ. */
  page?: ProductPageContent;
  /** Packing / logistics info for the packing table. */
  packing?: {
    productSize: string;
    packSize: string;
    nw: string;
    gw: string;
  };
  /** Rich data for lithium CELL detail pages (EVE-style). Each cell is distinct. */
  cell?: {
    format: string; // e.g. "Prismatic LFP", "Cylindrical LFP"
    capacityAh: string; // "102"
    voltageV: string; // "3.2"
    cycles: string; // "6,000+"
    weight: string; // "2.0 kg"
    size: string; // "174 × 72 × 207 mm"
    cRate: string; // "0.5C / 0.5C"
    applications: string[];
    features: string[];
    certifications: string[];
    /** Extra gallery images (beyond product.image) for the cell masthead. */
    gallery?: string[];
    /** Product videos {src, poster} shown in the gallery. */
    videos?: { src: string; poster: string }[];
    /** Cells ship in cartons of this size; sold only in whole cartons. */
    cartonSize?: number;
  };
}

export interface Category {
  id: CategoryId;
  label: string;
  count: number;
}

export interface Faq {
  q: string;
  a: string;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  cover: string;
  author: string;
  authorRole: string;
  readTime: number;
  date: string;
  published: boolean;
  body: string;
  // Optional per-post SEO/AEO overrides
  metaTitle?: string;
  metaDescription?: string;
  keywords?: string[];
  takeaways?: string[];
  faqs?: Faq[];
}

export interface PostSeo {
  keywords: string[];
  takeaways: string[];
  faqs: Faq[];
}

/** Product page content (redesign, 2026-12-03; Raheel: "specs on the top for all models"). */
export interface ProductPageContent {
  /** Big heading — the model name as printed on the unit, e.g. "SVC-10KVA (INV)". Defaults to `name`. */
  h1?: string;
  /** Plain product line under the heading, e.g. "Servo Motor Stabilizer for Solar Inverter". */
  subtitle?: string;
  /** Small red line above the heading. */
  eyebrow?: string;
  /** One benefit sentence. Defaults to `tagline`. */
  lede?: string;
  /** Small badge on the main photo, e.g. "Works from 60V". */
  photoBadge?: string;
  /** Partner logo badge on the photo (EVE "Authorised distributor"). */
  brandBadge?: { src: string; alt: string; label: string };
  /** Spec tiles [value, label] — six read best. Defaults come from `specs`. */
  tiles?: [string, string][];
  /** Price options the buyer picks, e.g. input-voltage versions. */
  versions?: { label: string; price?: number; note?: string }[];
  /** Label above the versions, e.g. "Your lowest voltage". */
  versionsLabel?: string;
  /** Pill next to the price, e.g. "Special price for solar installers & dealers". */
  priceNote?: string;
  /** Title for the key features block. */
  featuresTitle?: string;
  /** Feature cards (title + one line). Falls back to `features`. */
  featureCards?: { title: string; text: string }[];
  /** Problem → fix block. */
  problemsTitle?: string;
  problems?: { when?: string; title: string; text: string }[];
  fix?: string;
  /** An extra card block, e.g. "How many cells?" or "Made for the weakest lines". */
  extra?: { title: string; cards: { title: string; text: string }[] };
  /** Live test block next to the first video. */
  live?: { title: string; text: string; stats?: [string, string][] };
  /** A second video block next to the second video (e.g. the inside walk-around). */
  live2?: { title: string; text: string; stats?: [string, string][] };
  /** Label for the secondary hero button (jumps to the live test, or asks on WhatsApp). */
  liveCta?: string;
  /** Product questions (also FAQPage JSON-LD). Generic delivery/payment ones are added after. */
  faqs?: { q: string; a: string }[];
  /** Line under "Questions about the …?" */
  askLine?: string;
}
