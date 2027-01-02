// Tells a mistyped address from a real one, for the middleware (src/middleware.ts). A signed-out
// visitor on an address the app does not have should see the not-found page, not the sign-in page.
// Everything else stays as it was: every real address goes through Clerk unless the middleware lists it
// as public (default deny).
//
// It fails closed. An address counts as unknown only when all of this holds; anything else, including an
// error, counts as known and goes through Clerk:
//   - it is plain: no percent-encoding, no empty segment (// or a trailing slash), only the characters a
//     path may hold unencoded
//   - no segment holds a dot: Next.js (and OpenNext, which runs it on the Worker) may strip a suffix such
//     as .rsc or .segment.rsc and draw the page underneath, so /admin.rsc could reach /admin (found in the
//     access review, 2026-12-07). The dotted addresses the app serves (sitemap.xml, robots.txt,
//     favicon.ico) are known in any case; a file in public/ with a dot goes through Clerk, as before
//   - its first segment, with any suffix taken off as well, is not under the backstop (below)
//   - it matches no pattern in APP_ROUTES (generated from src/app), compared without regard to case
import { APP_ROUTES } from "./app-routes";

/** What the middleware tells the not-found page ((site)/[...missing]): this address is surely unknown, and the answer
 *  already says 404. It holds the address, so one a visitor sends with another address changes nothing. */
export const LOST_HEADER = "x-kp-lost";

type Part = { kind: "word"; word: string } | { kind: "one" } | { kind: "many" } | { kind: "any" };

function compile(pattern: string): Part[] {
  return pattern
    .split("/")
    .filter(Boolean)
    .map((seg): Part => {
      if (/^\[\[\.\.\.[^\]]+\]\]$/.test(seg)) return { kind: "any" };
      if (/^\[\.\.\.[^\]]+\]$/.test(seg)) return { kind: "many" };
      if (/^\[[^\]]+\]$/.test(seg)) return { kind: "one" };
      return { kind: "word", word: seg.toLowerCase() };
    });
}

function matches(parts: Part[], segs: string[]): boolean {
  const [head, ...rest] = parts;
  if (!head) return segs.length === 0;
  if (head.kind === "any") return true;
  if (head.kind === "many") return segs.length > 0;
  if (!segs.length) return false;
  if (head.kind === "word" && head.word !== segs[0]) return false;
  return matches(rest, segs.slice(1));
}

const PATTERNS = APP_ROUTES.map(compile);

/** The first segment of each address pattern, lowercased. */
export const TOP_SEGMENTS: readonly string[] = [
  ...new Set(APP_ROUTES.map((r) => r.split("/")[1]?.toLowerCase()).filter(Boolean)),
];

/** The backstop: first segments under which even an unknown address goes through Clerk, as before. It is
 *  every first segment the app has, except those whose addresses are all marketing pages that skip Clerk
 *  (the middleware's CLERK_SKIP_PATHS, passed in). So a new folder of pages is under the backstop from
 *  the start, and only a marketing page added to CLERK_SKIP_PATHS can leave it. */
export function backstopFrom(skip: readonly string[]): readonly string[] {
  const open = new Set(skip.map((p) => p.toLowerCase()));
  return TOP_SEGMENTS.filter(
    (top) =>
      !APP_ROUTES.filter((r) => r.split("/")[1]?.toLowerCase() === top).every((r) =>
        open.has(r.toLowerCase())
      )
  );
}

/** A path that holds only unencoded path characters, one or more non-empty segments, no trailing slash. */
const PLAIN = /^(\/[A-Za-z0-9\-._~!$&'()*+,;=:@]+)+$/;

/** True only when the address is surely not one the app has: then the middleware may let Next.js draw
 *  the not-found page without Clerk. False on any doubt. */
export function isUnknownAddress(pathname: string, backstop: readonly string[]): boolean {
  try {
    if (typeof pathname !== "string" || !PLAIN.test(pathname)) return false;
    const segs = pathname.slice(1).toLowerCase().split("/");
    if (segs.some((s) => s.includes("."))) return false;
    if (backstop.includes(segs[0]) || backstop.includes(segs[0].split(".")[0])) return false;
    return !PATTERNS.some((parts) => matches(parts, segs));
  } catch {
    return false;
  }
}
