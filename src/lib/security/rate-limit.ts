// App-level rate limits for the calls that cost something when flooded: the public forms (each one
// writes a lead and may email the founder), a typed code (so nobody can try them one after another), the
// signed-in calls that ask an AI model (chat messages go through moderation, a score report is read by
// Claude) and a visitor's own usage records.
//
// The counting is done by the Worker's Rate Limiting bindings (FORM_LIMITER, AI_LIMITER and
// TRACK_LIMITER in wrangler.toml), which Cloudflare shares across its machines in a location. Outside a Worker (local
// development, tests) nothing is counted.
//
// A limiter that cannot answer lets the request through: an outage of the counter must never take
// the forms or the chat down with it. The site-wide limit on every request (and the stricter one on
// sign-in, which Clerk serves) belongs in a Cloudflare dashboard rule, not here.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { networkOf } from "./network";

export type LimitKind = "form" | "ai" | "track";

/** Calls allowed per key per minute. Keep in step with the [[ratelimits]] blocks in wrangler.toml.
 *  Set to stop a flood, not a person: a school sends its forms from one address, and a tutor answering a
 *  class sends messages and photos quickly (both count here), and a whole classroom may read the site at
 *  once from one address (track). */
export const LIMITS: Record<LimitKind, number> = { form: 10, ai: 60, track: 600 };

/** What someone reads when they have tried a code too many times in a minute. */
export const TOO_MANY_TRIES = "You've tried a few times. Wait a minute, then try again.";

const BINDING: Record<LimitKind, string> = {
  form: "FORM_LIMITER",
  ai: "AI_LIMITER",
  track: "TRACK_LIMITER",
};

type Limiter = { limit: (options: { key: string }) => Promise<{ success: boolean }> };

async function binding(kind: LimitKind): Promise<Limiter | null> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const found = (ctx?.env as Record<string, unknown> | undefined)?.[BINDING[kind]];
    return found && typeof (found as Limiter).limit === "function" ? (found as Limiter) : null;
  } catch {
    // not running inside a Worker
    return null;
  }
}

/** True when this caller may go on; false when they have used up this minute's calls. */
export async function withinLimit(kind: LimitKind, key: string): Promise<boolean> {
  const limiter = await binding(kind);
  if (!limiter) return true;
  try {
    return (await limiter.limit({ key: `${kind}:${key}` })).success;
  } catch {
    return true;
  }
}

/** The visitor's address as Cloudflare saw it. Behind Cloudflare the header cannot be forged; with
 *  no header (local development) every visitor shares one key. */
export function clientAddress(from: Headers | undefined): string {
  return from?.get("cf-connecting-ip")?.trim() || "unknown";
}

/** The name a visitor is counted under: their address, or its network (network.ts). */
export function clientIp(from: Headers | undefined): string {
  return networkOf(clientAddress(from));
}

/** The same, for a server action (it has no request object): "unknown" outside a request. */
export async function actionIp(): Promise<string> {
  try {
    return clientIp(await headers());
  } catch {
    return "unknown";
  }
}
