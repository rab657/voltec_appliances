// Submit the website shop's WhatsApp templates (lib/shop-messages.ts WA_TEMPLATES) to Meta for review.
// Raheel approved the wording 2026-12-05 ("OKAY on the whatsapp").
//   npx tsx --conditions=react-server scripts/shop-wa-templates.mts list     # what exists on the WhatsApp account
//   npx tsx --conditions=react-server scripts/shop-wa-templates.mts create   # submit the ones that don't exist yet
// Needs WHATSAPP_TOKEN (web/.env.local or ops/.env.local). WABA = Voltec's WhatsApp Business Account.
import { readFileSync, existsSync } from "node:fs";
import { WA_TEMPLATES } from "../lib/shop-messages";

const WABA = "1051206810604714";
const V = "v21.0";
function env(k: string): string | undefined {
  for (const f of ["../.env.local", "../../ops/.env.local"].map((p) => new URL(p, import.meta.url).pathname)) {
    if (!existsSync(f)) continue;
    const m = readFileSync(f, "utf8").match(new RegExp(`^${k}=(.*)$`, "m"));
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  return process.env[k];
}
const TOKEN = env("WHATSAPP_TOKEN");
if (!TOKEN) throw new Error("WHATSAPP_TOKEN missing");
const g = async (path: string, init?: RequestInit) => {
  const r = await fetch(`https://graph.facebook.com/${V}/${path}`, { ...init, headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" } });
  return r.json();
};

const existing = await g(`${WABA}/message_templates?fields=name,status,category,rejected_reason&limit=200`);
const have = new Map<string, { status: string; category: string; rejected_reason?: string }>((existing.data || []).map((t: { name: string }) => [t.name, t]));
if (process.argv[2] !== "create") {
  for (const t of WA_TEMPLATES) console.log(t.name.padEnd(26), have.get(t.name)?.status ?? "—", have.get(t.name)?.rejected_reason ?? "");
  process.exit(0);
}
for (const t of WA_TEMPLATES) {
  if (have.has(t.name)) { console.log(`= ${t.name}: already ${have.get(t.name)!.status}`); continue; }
  const components: unknown[] = [{ type: "BODY", text: t.body, example: { body_text: [t.example] } }];
  if (t.buttons.length) {
    components.push({
      type: "BUTTONS",
      buttons: t.buttons.map((b) => (b.type === "URL" ? { type: "URL", text: b.text, url: b.url, example: [b.example] } : { type: "QUICK_REPLY", text: b.text })),
    });
  }
  const r = await g(`${WABA}/message_templates`, { method: "POST", body: JSON.stringify({ name: t.name, language: t.language, category: t.category, components }) });
  console.log(r.id ? `+ ${t.name}: ${r.status} (${r.category}) id ${r.id}` : `✗ ${t.name}: ${JSON.stringify(r.error ?? r).slice(0, 300)}`);
}
