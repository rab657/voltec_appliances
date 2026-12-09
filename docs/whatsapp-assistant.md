# WhatsApp reply assistant

Answers stabilizer enquiries on the 0321 line inside WhatsApp's 24-hour reply window. It runs on Amazon Ergo (Bedrock), with Amazon Transcribe for voice notes. Every reply is in Roman Urdu. Where it helps, it sends the product photo with the reply. It hands a chat to Raheel when a person should take over. **It is OFF until switched on.** No prices or keys are in this repo.

## What it does with each customer message

1. **Voice note → text.** Amazon Transcribe (streaming) transcribes the voice note.
   - Transcribe has no Urdu code, so spoken Urdu goes through the Hindi model (`hi-IN`) and comes back in Hindi script.
   - The AI reads it and writes a Roman Urdu version into the chat log.
   - Tested on two real customer voice notes: both came back accurate, in 7 and 19 seconds.
   - Notes longer than about 75 seconds, and any note that fails to transcribe, go straight to Raheel.
2. **Basic question → fixed reply, no AI call.** These get a ready-made Roman Urdu answer:
   - location (with a Google Maps link);
   - timings;
   - warranty;
   - payment or delivery;
   - a bare greeting;
   - Meta's default first message after an ad tap. This one introduces the advertised model and sends its photo.

   Only short, single-topic messages qualify. Anything with a size, price, quantity or several questions goes to step 3. The same fixed reply is never sent twice to one person.
3. **Everything else → the AI.** By default that's **Amazon Ergo on Bedrock** (`us.amazon.ergo-1.0`). Claude Sonnet 5.5 is kept as a switch (`WHATSAPP_ASSISTANT_PROVIDER=anthropic`). It reads the last 14 days of that chat and does one of:

| Decision | When |
|---|---|
| **Reply** | Stabilizer questions: models, sizes, single or 3-phase, payment rules. It quotes a price **only if that model is in the private price list**. It may attach one product photo. |
| **Hand over** | Ready to buy, bargaining, dealer or quantity rates, a price not in the list, sizing advice, lithium cells, repairs or complaints, photos or videos from the customer, or anything unclear. It sends one holding line ("Raheel will reply here soon"), then stays out of that chat for 48 hours. |
| **Refer** | A stabilizer that isn't in the price list (20, 70, 100, 200 kVA, a 3-phase size that isn't listed, a custom build) → the "Send to Riaz Sb" message. A fridge, freezer or other small-appliance stabilizer → the "Send to the shop" message. Both are fixed texts from the Ops "Fixed replies" section, sent with no photo, and the chat comes to Raheel. Riaz Sb's number lives only in those settings, not in this repo. |
| **Stay quiet** | "Thanks", "ok", emojis, nothing pending |

**What it knows:**
- the rules written into `lib/whatsapp-assistant-core.ts`;
- the showroom facts from `lib/site.ts`;
- the stabilizer catalogue from `lib/products.ts` (servo, AVR and 3-phase; SCR/IGBT are "coming soon"), so a product added to the website is known here too;
- the private price list.

**Safety rules in the code:**
- at most 8 bot messages per person per day;
- never outside the 24-hour window;
- never twice for the same message;
- never for numbers on the skip list;
- if Claude or a send fails, nothing goes out, or the text goes out without the photo;
- customer text is treated as information, never as instructions.

Every decision is logged in `whatsapp_messages` (message id `assistant:<customer message id>`).

**Review page:** https://voltecappliances.com/admin/whatsapp. Admin login. It shows:
- what the customer said, with the transcript if it was a voice note;
- what was sent or would have been sent, and whether a photo went with it;
- whether it was a fixed reply or Claude;
- a one-line note for Raheel on every hand-over.

## Hand-over from the Ops inbox

Each chat has a "who replies" setting, chosen in the Ops inbox (`ops/` → `/inbox`) and stored in the `whatsapp_chats` table (SQL: `scripts/whatsapp-chats.sql`):

| Setting | What the assistant does in that chat |
|---|---|
| **Bot setting** (default) | Follows `WHATSAPP_ASSISTANT`: off, drafts only, test numbers, or live. |
| **AI handling** | Answers live in this chat, even while everything else is drafts only. Your instructions for the chat go into its prompt; a price you give there counts as a listed price. The quiet periods don't apply. Nothing happens if `WHATSAPP_ASSISTANT=off`. |
| **You handling** | Stays out completely until you hand the chat back. |

- Replying from the inbox sets the chat to **You handling**.
- A live hand-over by the assistant does the same, and leaves its note in the thread.
- With instructions set, even basic questions go through the AI, so the instructions apply.

**Delivery ticks.** The webhook records WhatsApp's sent, delivered, read and failed updates on every message Voltec sends, from the inbox, the assistant or the phone (`lib/whatsapp-status.ts`). The inbox shows them under each message.

## Product photos

WhatsApp sends only JPEG or PNG, so `public/assets/wa/` holds JPEG copies of the product photos (white background, at most 1200px). When a product gets a new photo:
1. Add a JPEG with the same base name there.
2. Add that name to `WA_PHOTOS` in `lib/whatsapp-catalog.ts` (or map the product to it in `WA_IMAGE` when the WhatsApp photo differs from the website image).

A product can also send a brochure (`WA_BROCHURE`: page 1 carries the reply, page 2 follows) and a video after its photo (`WA_VIDEO`, MP4 ≤16 MB).

**Pictures besides product photos** (`MEDIA` in `lib/whatsapp-catalog.ts`): the solar size card, the real Lahore install (267V in → 223V to the inverter), the SVC-10KVA inside card + top view, and the installer video (720p, 4.8 MB). The AI sees each one with a line saying when to send it and puts its key in `image`. A video with no picture goes out on its own with the reply as its caption. Every assistant message that carried a photo or video shows up in the AI's copy of the chat as `[sent: key]`, so it doesn't send the same thing twice.

## Settings (Vercel → Project → Settings → Environment Variables)

| Variable | Value |
|---|---|
| `WHATSAPP_ASSISTANT` | `off` (default), `shadow`, `test` or `on` |
| `VOLTEC_AWS_ACCESS_KEY_ID`, `VOLTEC_AWS_SECRET_ACCESS_KEY`, `VOLTEC_AWS_REGION` | AWS keys for Bedrock (Ergo) and Transcribe. Region `us-east-1`. The IAM user needs `bedrock:InvokeModel` and `transcribe:StartStreamTranscription`. Named `VOLTEC_AWS_*` because Vercel reserves `AWS_*`. |
| `WHATSAPP_ASSISTANT_PROVIDER` | `bedrock` (default, Ergo) or `anthropic` (Claude Sonnet 5.5; needs `ANTHROPIC_API_KEY`) |
| `WHATSAPP_ASSISTANT_PRICES` | The price list, one model per line, e.g. `SVC 10 kVA single-phase (input from 140V): Rs …`. Leave empty and price questions go to Raheel. |
| `WHATSAPP_ASSISTANT_TEST_NUMBERS` | Numbers that get real replies in `test` mode, comma-separated |
| `WHATSAPP_ASSISTANT_SKIP` | Numbers it must never answer (family, staff, regular customers), comma-separated |
| `WHATSAPP_ASSISTANT_MODEL` | Optional; default `us.amazon.ergo-1.0` (or `claude-sonnet-5-5` with provider `anthropic`) |
| `WHATSAPP_TRANSCRIBE_LANGUAGE` | Optional; default `hi-IN` |
| `WHATSAPP_TOKEN` | Already set (used for sending) |

Vercel applies changed variables on the next deploy, so redeploy after changing one.

## Switching it on, step by step

1. **Shadow (a few days).**
   - Set the keys, the price list and `WHATSAPP_ASSISTANT=shadow`, then redeploy.
   - It decides on every real message but sends nothing.
   - Read the drafts at `/admin/whatsapp`.
2. **Test.**
   - Set `WHATSAPP_ASSISTANT=test` and `WHATSAPP_ASSISTANT_TEST_NUMBERS=<your personal number>`, then redeploy.
   - Message the 0321 line from that phone, including a voice note, and check what arrives.
3. **On.**
   - Set `WHATSAPP_ASSISTANT=on` and redeploy.
   - To stop instantly at any time: set `off` and redeploy.
4. **Let it see your own replies (recommended before `on`).**
   - Meta App Dashboard → WhatsApp → Configuration → Webhook fields → subscribe to **`smb_message_echoes`**.
   - The bot then stays out of a chat for 12 hours after you type in it from the phone.

## Cost

- **Fixed replies:** free.
- **Ergo on Bedrock:** about 0.2 US cents per decision ($1 / $3 per million tokens; the fixed instructions and catalogue are cached at $0.03). About 4 seconds per reply. 12 of 12 test chats were right.
- **Claude Sonnet 5.5 (switch):** about 0.3 US cents per decision. 11 of 11 test chats were right.
- **Voice notes:** Amazon Transcribe bills per second of audio. WhatsApp voice notes are usually under a minute.
- **Unusable answers:** Bedrock doesn't hold Ergo to the reply format strictly. Missing empty fields are filled in. Anything still unusable becomes a hand-over to Raheel and is never sent.
- **Refusals:** on Claude, the request opts into Anthropic's server-side fallback (`fallbacks: "default"`).

## Code

- `lib/whatsapp-assistant-core.ts`: rules for the AI, fixed replies, guards, the per-message flow, and the Claude call. No Next.js imports.
- `lib/whatsapp-assistant-aws.ts`: Ergo on Bedrock (Converse API with a forced "decide" tool) and Amazon Transcribe streaming.
- `lib/whatsapp-assistant.ts`: catalogue from `lib/products.ts`, Supabase, WhatsApp text and image sends, the voice-note download, recording your phone-app replies.
- `app/api/whatsapp/webhook/route.ts`: runs the assistant after the 200 response (`maxDuration` 60s).
- `app/admin/whatsapp/page.tsx` + `app/api/admin/whatsapp/route.ts`: the review page. It fails closed without `ADMIN_PASSWORD`.
- `scripts/assistant-sim.mts`: `npx tsx scripts/assistant-sim.mts` runs 35 offline tests.
  - `--live [--provider=bedrock|anthropic|both]` asks the real AI about 13 sample chats. It costs a few cents and sends nothing.
  - `--voice file.ogg` transcribes a local voice note.
  - Load the keys from `.env.local` into the shell first.
