import { gzipSync } from "node:zlib";
import { buildChatgptFeed } from "@/lib/chatgpt-feed";

// The ChatGPT product feed, gzipped. Business Hub → Products → "Use a hosted URL" accepts
// .parquet, .jsonl.gz, .csv.gz or .tsv.gz (not plain .jsonl). Same rows as /chatgpt-products.jsonl.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const gz = gzipSync(Buffer.from(await buildChatgptFeed(), "utf-8"));
  return new Response(new Uint8Array(gz), {
    headers: {
      "content-type": "application/gzip",
      "content-disposition": 'attachment; filename="voltec-chatgpt-products.jsonl.gz"',
      "cache-control": "public, max-age=0, s-maxage=3600",
    },
  });
}
