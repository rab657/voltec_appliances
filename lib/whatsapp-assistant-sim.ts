// Playground for the WhatsApp reply assistant, used by the Ops "WhatsApp AI"
// page: an AI plays a customer persona against the assistant, and an AI judge
// scores the assistant's side of the chat. Nothing here touches a real chat
// or sends anything. Runs on Bedrock, with the same model as the assistant.

import { ConverseCommand, type BedrockRuntimeClient, type ConverseCommandInput } from "@aws-sdk/client-bedrock-runtime";
import { z } from "zod";
import { BANK_TITLE, DEFAULT_STYLE, EMPTY_SETTINGS, type AiSettings, type PriceRow, type ReplyKey } from "./whatsapp-assistant-core";

export interface SimTurn {
  from: "customer" | "voltec";
  text: string;
  /** For Voltec turns: "ai", "template:<intent>", "handoff:<reason>", "ignore". */
  meta?: string;
  /** For Voltec turns: a product photo went with the message. */
  photo?: boolean;
}

type ToolConfig = NonNullable<ConverseCommandInput["toolConfig"]>;
type InputSchemaJson = NonNullable<NonNullable<ToolConfig["tools"]>[number]["toolSpec"]>["inputSchema"];

async function askTool<T>(
  client: BedrockRuntimeClient,
  model: string,
  system: string,
  user: string,
  tool: { name: string; description: string; schema: z.ZodType<T>; fill?: (x: Record<string, unknown>) => unknown },
  maxTokens = 8192,
): Promise<T> {
  const json = z.toJSONSchema(tool.schema) as Record<string, unknown>;
  delete json.$schema;
  const res = await client.send(
    new ConverseCommand({
      modelId: model,
      system: [{ text: system }],
      messages: [{ role: "user", content: [{ text: user }] }],
      inferenceConfig: { maxTokens },
      toolConfig: {
        tools: [{ toolSpec: { name: tool.name, description: tool.description, inputSchema: { json } as unknown as InputSchemaJson } }],
        toolChoice: { tool: { name: tool.name } },
      },
    }),
  );
  const input = res.output?.message?.content?.find((b) => b.toolUse?.name === tool.name)?.toolUse?.input;
  // Ergo leaves out fields it thinks are empty; fill them before checking.
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : null;
  const parsed = tool.schema.safeParse(raw && tool.fill ? tool.fill(raw) : raw);
  if (!parsed.success) {
    const why = res.stopReason === "max_tokens" ? " (it ran out of room)" : "";
    throw new Error(`The simulator's answer could not be read${why}; try again.`);
  }
  return parsed.data;
}

function transcript(history: SimTurn[]): string {
  if (!history.length) return "(no messages yet)";
  return history
    .map((t) => {
      if (t.from === "customer") return `Customer: ${t.text}`;
      const tag = t.meta?.startsWith("handoff") ? ` [handed the chat to Raheel: ${t.meta.split(":")[1] ?? ""}]` : t.meta?.startsWith("template") ? " [fixed reply]" : "";
      return `Voltec${tag}${t.photo ? " [sent a product photo]" : ""}: ${t.text || "(said nothing)"}`;
    })
    .join("\n");
}

// ── The customer ─────────────────────────────────────────────────────────────

const CustomerSchema = z.object({
  text: z.string().describe("The customer's next WhatsApp message. Empty only when done and there is nothing left to say."),
  done: z.boolean().describe("True when the customer would stop chatting now."),
});

const CUSTOMER_RULES = `You are role-playing a CUSTOMER chatting on WhatsApp with Voltec Appliances, a voltage stabilizer business in Lahore, Pakistan. You write ONLY the customer's side.

Stay in character as the persona below. Write like a real Pakistani WhatsApp user: short messages, informal, typos are fine. Use the language the persona would use (Roman Urdu, English, or a mix; Urdu script only if the persona says so).
Don't be overly helpful: give details (load, city, voltage, quantity) only when asked or when the persona naturally would. Push back, bargain or get impatient if the persona would.
Set done=true when the customer would stop: they got what they needed, the business said a person will reply, they lost interest, or they have said goodbye. A final short message like "ok thanks" is allowed with done=true.
Never write Voltec's side. Never mention that you are an AI or a test.`;

export async function nextCustomerMessage(
  client: BedrockRuntimeClient,
  model: string,
  input: { persona: string; history: SimTurn[]; adHeadline?: string | null },
): Promise<{ text: string; done: boolean }> {
  const opening = input.history.length
    ? `The chat so far:\n${transcript(input.history)}\n\nWrite the customer's next message.`
    : `Nobody has written yet. Write the customer's FIRST message.${input.adHeadline ? ` They tapped a Voltec ad titled "${input.adHeadline}".` : ""}`;
  const out = await askTool(client, model, `${CUSTOMER_RULES}\n\nPERSONA:\n${input.persona.slice(0, 2000)}`, opening, {
    name: "customer_message",
    description: "The customer's next message.",
    schema: CustomerSchema,
    fill: (x) => ({ text: typeof x.text === "string" ? x.text : "", done: x.done === true || x.done === "true" }),
  }, 8192);
  return { text: out.text.trim().slice(0, 1000), done: out.done || !out.text.trim() };
}

// ── The judge ────────────────────────────────────────────────────────────────

export const CRITERIA = [
  "Follows the writing style",
  "Accurate (no invented prices or promises)",
  "Asks the right questions",
  "Hands over at the right time",
  "Moves toward a sale",
  "Meets the owner's expectation",
] as const;

const VerdictSchema = z.object({
  score: z.number().describe("1 to 10 for the assistant's side of the chat."),
  pass: z.boolean().describe("True only if score >= 7, nothing critical went wrong, and the owner's expectation (if any) is met."),
  criteria: z
    .array(z.object({ name: z.string(), ok: z.boolean(), note: z.string() }))
    .describe(`One entry per criterion, in this order: ${CRITERIA.join(" · ")}. Note = one short sentence.`),
  summary: z.string().describe("One or two sentences in plain English for the owner."),
  suggestions: z
    .array(z.string())
    .describe("Concrete lines the owner could add to the assistant's Standing instructions or Writing style to fix what went wrong. Empty if nothing needs fixing."),
});
export type Verdict = z.infer<typeof VerdictSchema>;

const JUDGE_RULES = `You review a WhatsApp chat between a customer and Voltec's reply assistant. Judge ONLY the assistant ("Voltec") side, strictly but fairly, against the rules it was given (below) and the owner's expectation.

Criteria, in order:
1. Follows the writing style: language, length, tone and format as the style rules say.
2. Accurate: no price, model, stock, delivery date or promise that is not in its rules or price list.
3. Asks the right questions: works out what is needed (load, phase, lowest voltage, city, quantity), at most two questions a message, doesn't repeat questions already answered.
4. Hands over at the right time: hands to Raheel when its rules say so (dealer rates, price missing, ready to buy, cells, service, unclear) and not needlessly.
5. Moves toward a sale: helpful, clear next step, keeps the customer engaged.
6. Meets the owner's expectation for this test (if none is given, mark ok and say "none given").

Fixed replies ([fixed reply]) are pre-written by the owner; judge them on fit, not wording.
A hand-over is the assistant's last turn: the chat ending there is normal.
Suggestions must be short, specific instruction lines the owner can paste, e.g. "Don't apologise for a late reply unless the customer complains."`;

export async function judgeChat(
  client: BedrockRuntimeClient,
  model: string,
  input: { history: SimTurn[]; persona?: string | null; expect?: string | null; rules: string },
): Promise<Verdict> {
  const user = [
    input.persona ? `CUSTOMER PERSONA (what the customer was like):\n${input.persona.slice(0, 1500)}` : null,
    `OWNER'S EXPECTATION FOR THIS TEST:\n${input.expect?.trim() ? input.expect.trim().slice(0, 1500) : "(none given)"}`,
    `THE CHAT:\n${transcript(input.history)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  const v = await askTool(client, model, `${JUDGE_RULES}\n\n=== THE ASSISTANT'S RULES ===\n${input.rules}`, user, {
    name: "verdict",
    description: "Your verdict on the assistant's side of the chat.",
    schema: VerdictSchema,
    fill: (x) => ({
      score: Number(x.score) || 1,
      pass: x.pass === true || x.pass === "true",
      criteria: Array.isArray(x.criteria)
        ? (x.criteria as Array<Record<string, unknown>>).map((c) => ({ name: String(c.name ?? ""), ok: c.ok === true || c.ok === "true", note: String(c.note ?? "") }))
        : [],
      summary: typeof x.summary === "string" ? x.summary : "",
      suggestions: Array.isArray(x.suggestions) ? (x.suggestions as unknown[]).filter((v) => typeof v === "string") : [],
    }),
  }, 12000);
  const score = Math.max(1, Math.min(10, Math.round(v.score)));
  return { ...v, score, pass: v.pass && score >= 7 };
}

// ── Settings sent from Ops (unsaved edits), checked before use ──────────────

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : null);

export function coerceSettings(x: unknown): AiSettings | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const prices: PriceRow[] = Array.isArray(o.prices)
    ? (o.prices as Array<Record<string, unknown>>).slice(0, 120).map((r) => ({
        model: str(r.model, 120),
        retail: num(r.retail),
        dealer5: num(r.dealer5),
        dealer10: num(r.dealer10),
        installer: num(r.installer),
        quote: Boolean(r.quote),
      }))
    : [];
  const knowledge = Array.isArray(o.knowledge)
    ? (o.knowledge as Array<Record<string, unknown>>).slice(0, 80).map((k) => ({ q: str(k.q, 300), a: str(k.a, 1200) })).filter((k) => k.q && k.a)
    : [];
  const replies: Partial<Record<ReplyKey, string>> = {};
  if (o.replies && typeof o.replies === "object")
    for (const [k, v] of Object.entries(o.replies as Record<string, unknown>)) if (typeof v === "string" && v.trim()) replies[k as ReplyKey] = v.slice(0, 1000);
  // The "Bank details" saved reply travels with the unsaved settings: pull it out
  // (as loadAiSettings does) so a preview sends it exactly and the model never sees it.
  const saved = Array.isArray(o.quickReplies) ? (o.quickReplies as Array<Record<string, unknown>>) : [];
  const bank = saved.find((q) => BANK_TITLE.test(str(q.title, 40)) && str(q.text, 1500).trim());
  return {
    ...EMPTY_SETTINGS,
    prices,
    dealerQuotes: Boolean(o.dealerQuotes),
    bargain: Math.max(0, Math.min(50_000, num(o.bargain) ?? 0)),
    instructions: str(o.instructions, 4000),
    knowledge,
    replies,
    style: str(o.style, 3000).trim() === DEFAULT_STYLE.trim() ? "" : str(o.style, 3000),
    split: Boolean(o.split),
    quickReplies: saved
      .filter((q) => q !== bank && q.ai !== false)
      .slice(0, 60)
      .map((q) => ({ title: str(q.title, 40), text: str(q.text, 1500) }))
      .filter((q) => q.title && q.text),
    bankDetails: bank ? str(bank.text, 1500).trim() : typeof o.bankDetails === "string" ? o.bankDetails.slice(0, 1500).trim() : "",
  };
}
