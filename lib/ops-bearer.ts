import { timingSafeEqual } from "node:crypto";

/**
 * Routes called by the Ops app (not by browsers): the caller must present this
 * site's Supabase service-role key as a bearer token. Ops already holds it
 * (WHATSAPP_DB_SERVICE_KEY), so no new secret exists; anyone else gets a 401.
 */
export function opsAuthorised(req: Request): boolean {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!key || !got) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}
