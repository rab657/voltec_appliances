// "Stabilizer for <machine>" pages under /industrial/stabilizer-for-*.
// WHY (2026-12-30): research showed machine searches (CNC, laser, injection moulding, printing,
// CT scan) go to Indian sites; no Pakistani seller answers them. Real Voltec leads the same week:
// injection moulding (18 + 11 + 22 kW), fiber laser cutting, CT scan hospital in Swat, X-ray,
// printing press (sold a 75 kVA). Facts and sizes follow lib/industrial-sizes.ts.

export type MachinePage = {
  slug: string;
  title: string; // social card title
  /** <title>, 60 characters or less, brand included. */
  metaTitle: string;
  /** Search description, 155 characters or less. */
  metaDescription: string;
  h1: string;
  eyebrow: string;
  lede: string;
  problems: { t: string; d: string }[];
  sizes: { load: string; kva: number }[];
  faqs: { q: string; a: string }[];
  wa: string;
  video?: { src: string; title: string; text: string };
};

export const MACHINE_PAGES: MachinePage[] = [
  {
    slug: "stabilizer-for-cnc-laser-machines",
    title: "Stabilizer for CNC & Laser Machines in Pakistan: Sizes & Price",
    metaTitle: "Stabilizer for CNC & Laser Machines in Pakistan | Voltec",
    metaDescription: "Protect your CNC or laser machine from voltage dips and spikes. Single-phase and 3-phase servo stabilizers, sizes by kW, public prices, 1-year warranty.",
    h1: "Voltage stabilizer for CNC and laser machines",
    eyebrow: "CNC routers · laser cutting · laser welding",
    lede: "A CNC or laser machine stops mid-job when the voltage dips, and its drive or laser source can burn on a spike. A Voltec servo stabilizer keeps it on steady power, single-phase for one machine or 3-phase for a whole line.",
    problems: [
      { t: "The job stops", d: "A dip stops the spindle or the laser mid-cut. The part is scrap and the machine must re-home." },
      { t: "Drives and boards burn", d: "Servo drives, VFDs and laser power supplies are sensitive to high voltage and surges when power returns." },
      { t: "Laser source damage", d: "A fiber laser source is the most expensive part of the machine. Steady voltage protects it." },
    ],
    sizes: [
      { load: "One small CNC or laser up to 6 kW, single-phase", kva: 10 },
      { load: "One fiber laser or CNC of 12–18 kW, 3-phase", kva: 30 },
      { load: "A laser line or several CNCs, 30–36 kW", kva: 60 },
      { load: "A workshop of 38–45 kW", kva: 75 },
    ],
    faqs: [
      { q: "What size stabilizer for a fiber laser cutting machine?", a: "Add the laser source, chiller and motors in kW (on the nameplate) and multiply by about 1.6–2. A 6 kW laser cutter with its chiller usually needs 15–20 kVA 3-phase; a 12 kW line about 30 kVA. A Voltec SJW-60KVA runs a laser-machine production line at a lithium battery factory today." },
      { q: "CNC aur laser machine ke liye konsa stabilizer acha hai?", a: "Servo stabilizer. Chhoti 220V machine ke liye single-phase 10 ya 15 kVA, aur 3-phase CNC ya laser ke liye 3-phase servo: 12–18 kW par 30 kVA (Rs 280,000), 30–36 kW par 60 kVA (Rs 450,000). SJW9 Series mein 9 coils hain, har phase par 3. Lahore, Faisalabad, Karachi aur poore Pakistan mein delivery." },
      { q: "Single-phase or 3-phase stabilizer for a CNC?", a: "Match the machine's supply. Small CNC routers on 220V take a single-phase servo stabilizer (10 or 15 kVA). Most industrial CNC and laser machines are 3-phase and need a 3-phase servo stabilizer." },
    ],
    wa: "Hi Voltec! CNC / laser machine ke liye stabilizer chahiye. Machine: ___ kW, single / 3-phase. City: ___",
    video: { src: "/assets/industrial/sjw60k-laser.mp4", title: "A Voltec 60 kVA on a laser line.", text: "An SJW-60KVA running a laser-machine production line at a lithium battery factory." },
  },
  {
    slug: "stabilizer-for-injection-moulding-machine",
    title: "Stabilizer for Injection Moulding Machine in Pakistan: Size & Price",
    metaTitle: "Stabilizer for Injection Moulding Machines | Voltec",
    metaDescription: "Which stabilizer does an injection moulding machine need? Sizes by kW, 30 to 200 kVA 3-phase, prices in Pakistan, solid local support, 1-year warranty.",
    h1: "3-phase stabilizer for injection moulding and plastic factories",
    eyebrow: "Injection moulding · plastic moulding · blow moulding",
    lede: "Heaters and big hydraulic motors on one machine. A weak phase overheats the motor, a dip spoils the shot, and a surge burns the controller. A Voltec 3-phase servo stabilizer corrects each phase on its own.",
    problems: [
      { t: "Bad shots", d: "Voltage dips change heater temperature and pump pressure. Parts come out short or flashed." },
      { t: "Motors overheat", d: "Low voltage or a missing phase makes the hydraulic motor pull more current and run hot." },
      { t: "Controller damage", d: "A spike when power returns can damage the machine's controller and drives." },
    ],
    sizes: [
      { load: "One small moulding machine, 12–18 kW", kva: 30 },
      { load: "One or two machines, 24–30 kW", kva: 50 },
      { load: "Several machines, 33–40 kW", kva: 65 },
      { load: "A moulding floor of 38–45 kW", kva: 75 },
      { load: "A large plant, 50–60 kW", kva: 100 },
    ],
    faqs: [
      { q: "What size stabilizer for an injection moulding machine?", a: "Add the motor and heater kW from the nameplate. For example, motors of 18 + 11 + 22 kW = 51 kW running; with start-up headroom that is about 100 kVA. A single 15–18 kW machine usually needs 30 kVA. Send the nameplate photo on WhatsApp and Voltec confirms the size." },
      { q: "Does the stabilizer handle motor start-up current?", a: "Yes, if it is sized with headroom. Voltec sizes at about 1.6–2 × the running kW so a motor's start-up current does not trip it." },
    ],
    wa: "Hi Voltec! Injection moulding machine ke liye 3-phase stabilizer chahiye. Motors: ___ kW. City: ___",
  },
  {
    slug: "stabilizer-for-printing-press",
    title: "Stabilizer for Printing Press in Pakistan: 75 kVA 3-Phase",
    metaTitle: "Stabilizer for Printing Press in Pakistan | Voltec",
    metaDescription: "A Voltec 75 kVA runs an offset printing press at full load: 365V in, 393V out. See the video, the size for your press and the price: Rs 515,000.",
    h1: "3-phase stabilizer for printing presses",
    eyebrow: "Offset · flexo · packaging presses",
    lede: "A press runs as one machine: if the voltage drops, the whole job stops and the paper is wasted. A Voltec SJW-75KVA runs an offset printing press at full load today, with the grid at 365V in and 393V out.",
    problems: [
      { t: "The run stops", d: "One dip stops the press. Paper, ink and make-ready time are lost." },
      { t: "Colour and register drift", d: "Motor speed changes with voltage, and the print goes out of register." },
      { t: "Drives burn", d: "High voltage and surges damage the press drives and control boards." },
    ],
    sizes: [
      { load: "A small offset or flexo press, 24–30 kW", kva: 50 },
      { load: "A 4-colour offset press, 38–45 kW", kva: 75 },
      { load: "A press plus finishing machines, 50–60 kW", kva: 100 },
    ],
    faqs: [
      { q: "What size stabilizer for an offset printing press?", a: "A typical 4-colour offset press runs about 38–45 kW and needs a 75 kVA 3-phase stabilizer. The Voltec SJW-75KVA (Rs 515,000) runs an offset press at full load today: 365V in, 393V out. Send the press's nameplate on WhatsApp to confirm." },
    ],
    wa: "Hi Voltec! Printing press ke liye 3-phase stabilizer chahiye. Press: ___ kW. City: ___",
    video: { src: "/assets/industrial/sjw75-press.mp4", title: "A Voltec 75 kVA on an offset press.", text: "The grid comes in at about 366V and the press gets a steady 392V on all three phases, with the whole press running." },
  },
  {
    slug: "stabilizer-for-ct-scan-x-ray",
    title: "Stabilizer for CT Scan, X-Ray & MRI Rooms in Pakistan",
    metaTitle: "Stabilizer for CT Scan, X-Ray & MRI Rooms | Voltec",
    metaDescription: "Steady 3-phase power for CT, X-ray and MRI rooms. Servo stabilizers with phase-failure cut-off, sizes by kW, prices in Pakistan, 1-year warranty.",
    h1: "Voltage stabilizer for CT scan and X-ray machines",
    eyebrow: "Hospitals · diagnostic centres · imaging rooms",
    lede: "Imaging machines need steady 3-phase power. A dip can abort a scan and a spike can damage an expensive tube or board. A Voltec servo stabilizer keeps the room at a steady voltage, with phase-failure cut-off.",
    problems: [
      { t: "Scans abort", d: "A voltage dip stops a CT scan or X-ray exposure. The patient has to be scanned again." },
      { t: "Expensive parts at risk", d: "High voltage and surges stress the X-ray tube, generator and control boards." },
      { t: "Phase failure", d: "One phase dropping can damage 3-phase equipment. The stabilizer cuts off first." },
    ],
    sizes: [
      { load: "A digital X-ray room", kva: 30 },
      { load: "A CT scan room, about 20–30 kW", kva: 50 },
      { load: "CT plus X-ray, or a hospital wing", kva: 75 },
    ],
    faqs: [
      { q: "What size stabilizer for a CT scan machine?", a: "Check the CT's power requirement in kVA on its site-planning sheet; many need 20–50 kVA 3-phase. Add the other loads in the room and headroom. Voltec sizes it from the sheet: send it on WhatsApp. See also our medical page for clinics and labs." },
    ],
    wa: "Hi Voltec! CT scan / X-ray ke liye stabilizer chahiye. Machine: ___ kVA, 3-phase. City: ___",
  },
];

export const machineBySlug = (slug: string) => MACHINE_PAGES.find((m) => m.slug === slug);
