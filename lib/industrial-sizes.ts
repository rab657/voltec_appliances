// 3-phase servo stabilizers for factories: one landing page per size.
//
// WHY (2026-12-30, Raheel): "when someone searches voltage stabilizer for industry, factory,
// 3 phase servo motor, 65kva, 75kva, 100kva = we should come up" + "we need to be better than
// powerage/titan". These pages answer the size search directly (what it runs, input range,
// price where public, how to size), and carry the origin story below on every page.
//
// Owner facts (do not change without Raheel):
// - Origin (2026-12-30, "super critical"): raw material imported from China, customised for the
//   Pakistani grid, made in Voltec's own factory at imported quality ("manufacturer & importer", 2027-01-01; large 3-phase units too). Say
//   "solid local support", never "fixed/repaired locally", and never argue against imports
//   (2027-01-01). 1-year warranty. Voltec imports itself, so it can import to a custom
//   requirement. Never "assembled/made in Lahore".
// - Public prices: SJW 50 kVA Rs 340,000 · SJW 60 kVA Rs 450,000 · SJW 75 kVA Rs 515,000 (2026-12-30). Every other size: WhatsApp.
// - Proof on record: SJW-60KVA on a laser-machine line (380V ±3% out);
//   SJW-75KVA at an offset printing press (365V in → 393V out, full press load, 15 Dec 2026).
// - SJW9 Series = 50/60/75/100 kVA (150 hidden for now): 6 compensator + 3 regulator coils, input 220–490V
//   (customizable), output 380–400V ±3% adjustable, 30–60 V/s, ≥96%, IP21, −20 to +50 °C (spec sheet, 2026-12-31).
//   Other sizes: set to the site.
// - Output ±3% (never ±1%). No "pure/100% copper". No false superlatives.
// - Sizing rule = the WhatsApp AI's 3-phase table: kVA ≈ 1.6–2 × running kW
//   (power factor ~0.8 + motor start-up headroom). Typical loads below follow it.

export type IndustrialSize = {
  kva: number;
  slug: string;
  /** Typical total running load it suits, kW (3-phase). */
  kwUpTo: number;
  kwFrom: number;
  /** Public price, Rs, when Raheel has published one. */
  price?: number;
  /** Product page when the model has one. */
  productId?: string;
  model: string;
  /** Named range this size belongs to (50–100 kVA = SJW9 Series). */
  series?: string;
  input?: string;
  output?: string;
  uses: string[];
  proof?: string;
  /** A clip of this unit working (self-hosted MP4 with a -poster.webp sibling). */
  video?: string;
  /** Studio photo of this exact unit; pages fall back to the SJW-60 photo. */
  image?: string;
};

const s = (kva: number, kwFrom: number, kwUpTo: number, rest: Partial<IndustrialSize>): IndustrialSize => ({
  kva,
  slug: `${kva}-kva-stabilizer`,
  kwFrom,
  kwUpTo,
  model: `SJW-${kva}KVA`,
  uses: [],
  ...rest,
});

const SJW9 = {
  series: "SJW9 Series",
  input: "220–490V 3-phase (customizable)",
  output: "380–400V ±3% (adjustable)",
} satisfies Partial<IndustrialSize>;

/** Spec-sheet facts every SJW9 size shares (creatives/brochures/sjw-3phase). */
export const SJW9_FACTS: [string, string][] = [
  ["Coils", "9 coils: 6 compensator + 3 regulator (double boost)"],
  ["Correction speed", "30–60V per second"],
  ["Efficiency", "96% or higher"],
  ["Working temperature", "−20°C to +50°C"],
  ["Protection class", "IP21"],
];

export const INDUSTRIAL_SIZES: IndustrialSize[] = [
  s(30, 12, 18, {
    productId: "vt-ind-30k",
    image: "/assets/cards/sjw30-studio.webp",
    price: 280000, // Raheel 2027-01-01 (was 295,000 for a day): 3-phase 30 kVA (the 60V single-phase 30 kVA is a different unit)
    uses: ["Small workshops and machine shops", "A single CNC router or lathe line", "Small cold rooms and bakeries", "3-phase solar inverters of 12–18 kW"],
  }),
  s(40, 18, 24, {
    uses: ["Workshops with a few motors", "Injection moulding machine (small)", "Commercial buildings and small plazas", "3-phase solar inverters of 20–25 kW"],
  }),
  s(50, 24, 30, {
    price: 340000,
    productId: "vt-ind-50k",
    ...SJW9,
    image: "/assets/cards/sjw50-studio.webp",
    uses: ["Factories and workshops", "Cold storage compressors", "Plazas, clinics and diagnostic centres", "3-phase solar inverters of 25–30 kW"],
  }),
  s(60, 30, 36, {
    price: 450000,
    productId: "vt-ind-60k",
    ...SJW9,
    image: "/assets/cards/sjw60-studio.webp",
    video: "/assets/industrial/sjw60k-laser.mp4",
    uses: ["Laser cutting and laser welding lines", "CNC machines", "Lithium battery assembly lines", "Injection moulding machines"],
    proof: "Running a laser-machine production line at a lithium battery factory.",
  }),
  s(65, 33, 40, {
    uses: ["Injection moulding and plastic moulding factories", "Fiber laser cutting machines", "Textile power looms", "Hospital wings with CT or X-ray"],
  }),
  s(75, 38, 45, {
    price: 515000,
    productId: "vt-ind-75k",
    ...SJW9,
    image: "/assets/cards/sjw9-studio.webp",
    video: "/assets/industrial/sjw75-press.mp4",
    uses: ["Offset printing presses", "Factories with several large motors", "Flour and rice mills (small)", "Hospitals: CT scan and X-ray rooms"],
    proof: "Installed at an offset printing press: grid at 365V in, 393V out to the press, full load (December 2026).",
  }),
  s(100, 50, 60, {
    price: 850000, // Raheel 2027-01-01: "850,000, that's it, max"
    productId: "vt-ind-100k",
    ...SJW9,
    image: "/assets/cards/sjw100-studio.webp",
    uses: ["Mid-size factories and mills", "Textile and food processing units", "Cold storage plants", "Commercial buildings"],
  }),
  // 150 kVA hidden for now (Raheel, 2027-01-01: "hide and deprioritize 150kva… showcase 50-100kva max"); /industrial/150-kva-stabilizer redirects to the hub.
  s(200, 100, 120, {
    uses: ["Heavy industrial lines", "Textile mills", "Large hospitals and institutions", "Industrial estates"],
  }),
];

/** The SJW9's difference (Raheel, 2027-01-01: "mention our 9 coils… this is a clear differentiator"). 50–100 kVA only. */
export const COIL_POINTS: { t: string; d: string }[] = [
  {
    t: "Stronger on low voltage",
    d: "Two compensator coils share the boosting on every phase. That is how it can take a line as low as 220V and still give your machines 380–400V.",
  },
  {
    t: "High voltage too",
    d: "The same coils bring high voltage down, up to 490V input. Boost at night, cut at midday, with no switch to change.",
  },
  {
    t: "Every phase on its own",
    d: "Three coils and one control board for each phase. One weak phase gets corrected without disturbing the other two.",
  },
];

/** Rated current per phase at 380V, as on the SJW9 spec sheet: 50 kVA 76A, 60 91A, 75 114A, 100 152A. */
export const ampsOf = (kva: number) => Math.round(kva / (Math.sqrt(3) * 0.38));

/** Sizes with a public price, and the same list as text: "30 kVA Rs 280,000 · 50 kVA …". */
export const PRICED_SIZES = INDUSTRIAL_SIZES.filter((x) => x.price);
export const UNPRICED_KVA = INDUSTRIAL_SIZES.filter((x) => !x.price).map((x) => x.kva).join(", ");
export const priceLine = (sep = " · ") => PRICED_SIZES.map((x) => `${x.kva} kVA ${rs(x.price!)}`).join(sep);
/** When the public prices were last confirmed. */
export const PRICES_AS_OF = "January 2027";

export const sizeBySlug = (slug: string) => INDUSTRIAL_SIZES.find((x) => x.slug === slug);

export const HUB_PATH = "/industrial/3-phase-servo-stabilizer";
export const sizePath = (x: IndustrialSize) => `/industrial/${x.slug}`;

export function rs(n: number) {
  return `Rs ${n.toLocaleString("en-PK")}`;
}

/** The origin story, as short points (Raheel, 2026-12-30). Used on every industrial page. */
export const ORIGIN_POINTS: { t: string; d: string }[] = [
  {
    t: "Imported quality, made in our own factory",
    d: "We are a manufacturer and importer. We import the raw material from China, customised for Pakistan's grid, and make the stabilizer in our own factory in Pakistan. Large 3-phase units too. That work stays in the local economy.",
  },
  {
    t: "Solid local support",
    d: "Our own team helps you choose the right size before you buy, and our own service team supports you after.",
  },
  {
    t: "Built for Pakistan's grid",
    d: "We have worked with Pakistan's voltage since 1995. The SJW9 Series takes 220–490V in and keeps your machines at 380–400V.",
  },
  {
    t: "Custom requirement? We import it",
    d: "We are importers ourselves. A special input range, a bigger size or a custom cabinet: we can import the parts and build it to your requirement.",
  },
  {
    t: "1-year warranty",
    d: "Every unit comes with a 1-year warranty, backed by Voltec's own service team.",
  },
  {
    t: "Trusted since 1995",
    d: "Supplying government and defence institutions and Pakistani industry since 1995, including K&N's and Fauji.",
  },
];

/** Sizing explanation shared by the hub and size pages. */
export const SIZING_STEPS: string[] = [
  "Add up the running load of every machine on the line in kW (from the nameplate). 1 HP ≈ 0.75 kW.",
  "Divide by about 0.8 (power factor) to get kVA.",
  "Add 25% or more for motor start-up. A motor can pull several times its running current for a few seconds.",
  "Check your lowest and highest voltage on every phase. The stabilizer's input range must cover both.",
];
