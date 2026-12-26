// Whether a request came from our own scheduled jobs: it carries `Authorization: Bearer <CRON_SECRET>`.
// Closed when the secret is not set. The two are compared as digests in constant time, so how long the
// answer takes says nothing about how much of a guess was right.
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (text: string) => createHash("sha256").update(text).digest();

export function fromOurCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return timingSafeEqual(
    digest(req.headers.get("authorization") ?? ""),
    digest(`Bearer ${secret}`)
  );
}
