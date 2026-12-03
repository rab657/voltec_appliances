import { buildChatgptFeed } from "@/lib/chatgpt-feed";

// Product feed for ChatGPT as plain JSONL (readable in a browser). ChatGPT's hosted-URL
// option wants a compressed file: see /chatgpt-products.jsonl.gz. Built in lib/chatgpt-feed.ts.
export const dynamic = "force-dynamic";

export async function GET() {
  return new Response(await buildChatgptFeed(), {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600",
    },
  });
}
