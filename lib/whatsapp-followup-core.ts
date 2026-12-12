// One follow-up message for buyers who go quiet after we quote a price (Raheel, 2026-12-12:
// "Yes, build it"). 40% of the chats that got a stabilizer price since 20 Nov never answered again,
// and nobody followed up. Pure logic only (tested in scripts/assistant-sim.mts); the runner that
// reads the chats and sends lives in lib/whatsapp-followup.ts.
//
// WhatsApp lets us write freely for 24 hours after the customer's last message. So when a customer
// goes quiet, we write once between hour 20 and 23, before that window closes; if they answer, the
// window opens again for another 24 hours (Raheel: "we reach out to them before 24 hours are over and
// if they reply back, we get extra 24 hours to continue staying in touch").
//
// Who gets one: the customer's last message was 20–23 hours ago, we answered it, they haven't written
// since, and in that time nobody handed the chat over, Raheel didn't type in it, and the AI isn't
// switched off for it. One follow-up per customer message: if they never answer it, nothing more
// goes out (the window closes anyway).

export interface FollowupRow {
  wa_id: string;
  direction: string; // "in" | "out"
  type: string | null;
  body: string | null;
  created_at: string;
  sent_at: string | null;
  message_id?: string | null;
}

export interface FollowupSettings {
  on: boolean;
  /** After we quoted a price. {product} becomes the model we quoted (or "stabilizer"). */
  text: string;
  /** After any other answer from us. */
  textPlain: string;
  /** Same, when the chat is about lithium cells. */
  textCells: string;
  minHours: number;
  maxHours: number;
}

export const FOLLOWUP_DEFAULT: FollowupSettings = {
  on: false,
  text:
    "Assalam o Alaikum! Kal aap ne {product} ke baare mein poocha tha. Koi sawal ho to yahin batayein. " +
    "Chahein to chalta hua live test ki video bhej doon? 1 saal warranty, delivery poore Pakistan mein.",
  textPlain:
    "Assalam o Alaikum! Koi aur sawal ho to yahin batayein, main jawab deta hoon. " +
    "Size ya price ke liye apne inverter ka kW ya load bhej dein.",
  textCells:
    "Assalam o Alaikum! Koi aur sawal ho to yahin batayein. EVE cells ke liye bas itna bata dein ke kitne cells chahiye.",
  minHours: 20,
  maxHours: 23,
};

export interface DueFollowup {
  waId: string;
  /** The customer message the follow-up belongs to (its id keeps it to one per message). */
  inboundId: string;
  quote: string;
  product: string;
  text: string;
}

const PRICE = /Rs\.?\s?\d{1,3}(?:,\d{3})+|Rs\.?\s?\d{4,7}/i;
const HOUR = 3_600_000;
const CELLS = /\bcells?\b|lithium|\bEVE\b|LF100|battery|بیٹری|سیل/i;

/** The model named in our quote, in the words a buyer knows. */
export function productOf(quote: string): string {
  const model = quote.match(/\b(SVC-\d{1,3}\s?KVA(?:\s?\(INV\))?|SJW[- ]?\d{2,3}\s?KVA|TND-30\s?KVA)/i);
  if (model) return model[1].replace(/\s+/g, " ").toUpperCase().replace("(INV)", "(INV)");
  const size = quote.match(/\b(\d{1,3})\s?kVA\b/i);
  if (size) return `${size[1]} kVA stabilizer`;
  if (/\bcells?\b|EVE|LF100/i.test(quote)) return "EVE lithium cells";
  return "stabilizer";
}

export function dueFollowups(
  rows: FollowupRow[],
  now: number,
  s: FollowupSettings,
  skip: { handlers?: Record<string, string | null | undefined>; numbers?: (waId: string) => boolean } = {},
): DueFollowup[] {
  const by = new Map<string, FollowupRow[]>();
  for (const r of rows) {
    const list = by.get(r.wa_id) ?? [];
    list.push(r);
    by.set(r.wa_id, list);
  }
  const out: DueFollowup[] = [];
  for (const [waId, list] of by) {
    if (skip.numbers?.(waId)) continue;
    if (skip.handlers?.[waId] === "human") continue; // AI switched off for this chat
    list.sort((a, b) => a.created_at.localeCompare(b.created_at));
    const lastIn = [...list].reverse().find((r) => r.direction === "in");
    if (!lastIn) continue;
    const age = now - Date.parse(lastIn.created_at);
    if (age < s.minHours * HOUR || age > s.maxHours * HOUR) continue;
    const after = list.filter((r) => r.created_at > lastIn.created_at && r.direction === "out");
    if (after.some((r) => (r.type ?? "").startsWith("human:"))) continue; // Raheel is talking
    if (after.some((r) => /handoff/.test(r.type ?? ""))) continue; // handed over: his to answer
    // One per customer message: already followed up since they last wrote.
    if (after.some((r) => r.type === "assistant:followup")) continue;
    const answered = after.filter((r) => r.sent_at && (r.body ?? "").trim());
    if (!answered.length) continue; // we never answered: that's a "needs reply", not a follow-up
    const quote = [...answered].reverse().find((r) => PRICE.test(r.body ?? ""));
    const product = quote ? productOf(quote.body ?? "") : "";
    out.push({
      waId,
      inboundId: lastIn.message_id ?? `${waId}:${lastIn.created_at}`,
      quote: quote?.body ?? "",
      product,
      text: quote ? s.text.replaceAll("{product}", product) : CELLS.test(list.map((r) => r.body ?? "").join(" ")) ? s.textCells : s.textPlain,
    });
  }
  return out;
}
