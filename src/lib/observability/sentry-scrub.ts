// ============================================================
// Sentry scrubbing — beforeSend / beforeBreadcrumb hooks shared by
// sentry.client.config.ts, sentry.server.config.ts and
// sentry.edge.config.ts.
//
// What never leaves for Sentry:
//   - URL query strings (sign-in tickets, invite tokens, webhook
//     ?token= secrets, search terms) — the path is kept.
//   - Email addresses, anywhere in the text — replaced by "[email]".
//   - The secret in an address that is itself a key (a parent's or student's invite, a
//     family's payment link, hours that wait for a student, a calendar feed, a Page Studio invite), replaced by "[secret]".
//   - The sign-in, cookie and address headers of a request.
// Errors go through scrubEvent; the one page load in ten that is timed goes through
// scrubTransaction (Sentry sends those apart, and beforeSend never sees them).
// ============================================================

import type { Breadcrumb, ErrorEvent, init } from "@sentry/nextjs";

/** The timed page loads, as Sentry's own beforeSendTransaction hook hands them over. */
type TransactionHook = NonNullable<
  NonNullable<Parameters<typeof init>[0]>["beforeSendTransaction"]
>;
export type TransactionEvent = Parameters<TransactionHook>[0];

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// A URL (absolute, or a path starting with "/") followed by "?query".
const URL_QUERY = /((?:\bhttps?:\/\/|\/)[^\s?#"'<>]*)\?[^\s#"'<>]*/gi;

// Addresses whose next part is a secret: a Page Studio invite (src/lib/page-studio/token.ts), a family's
// invites (src/lib/parent/invite-core.ts), its payment link and its students' hours (src/lib/private-orders), a
// calendar feed (src/lib/calendar-feed). A route's own name for
// it ("[token]") stays readable.
const INVITE_SECRET =
  /(\/(?:studio\/join|join\/(?:parent|student|pay|hours)|family|api\/calendar\/feed|api\/lessons\/film)\/)(?!\[)[^\s/?#"'<>]+/gi;

/** Values kept under these names are a URL's query by itself, or say who is asking. */
const SECRET_KEYS =
  /^(?:(?:http|url)\.(?:query|fragment)|authorization|cookie|set-cookie|cf-connecting-ip|x-forwarded-for|x-real-ip|stripe-signature)$/i;

/** Free text: drop the query string of any URL in it, hide invite secrets, and mask emails. */
export function scrubText(text: string): string {
  return text
    .replace(URL_QUERY, "$1")
    .replace(INVITE_SECRET, "$1[secret]")
    .replace(EMAIL, "[email]");
}

/** A single URL: keep everything before "?" (and the #fragment), hide invite secrets, mask emails. */
export function scrubUrl(url: string): string {
  return url
    .replace(/\?[^#]*/, "")
    .replace(INVITE_SECRET, "$1[secret]")
    .replace(EMAIL, "[email]");
}

function scrubRecord<T extends Record<string, unknown>>(data: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    out[key] = typeof value === "string" ? scrubText(value) : value;
  }
  return out as T;
}

/** The same, for values inside values (what an error or a timed page load carries beside its text). */
function scrubDeep(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return scrubText(value);
  if (!value || typeof value !== "object" || depth > 6) return value;
  if (Array.isArray(value)) return value.map((v) => scrubDeep(v, depth + 1));
  // only plain records are rebuilt: anything else (a date, an error) is left as it is
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !SECRET_KEYS.test(key))
      .map(([key, v]) => [key, scrubDeep(v, depth + 1)])
  );
}

/** What errors and timed page loads have in common: the request, the user, the breadcrumbs, the rest. */
function scrubCommon(event: ErrorEvent | TransactionEvent): void {
  if (event.transaction) event.transaction = scrubText(event.transaction);
  if (event.request) {
    if (event.request.url) event.request.url = scrubUrl(event.request.url);
    delete event.request.query_string;
    delete event.request.cookies;
    if (event.request.headers)
      event.request.headers = scrubDeep(event.request.headers) as Record<string, string>;
  }
  if (event.user?.email) event.user.email = "[email]";
  if (event.contexts) event.contexts = scrubDeep(event.contexts) as typeof event.contexts;
  if (event.extra) event.extra = scrubDeep(event.extra) as typeof event.extra;
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(scrubBreadcrumb);
}

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb {
  if (crumb.message) crumb.message = scrubText(crumb.message);
  if (crumb.data) crumb.data = scrubRecord(crumb.data);
  return crumb;
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.message) event.message = scrubText(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
  }
  scrubCommon(event);
  return event;
}

export function scrubTransaction(event: TransactionEvent): TransactionEvent {
  scrubCommon(event);
  for (const span of event.spans ?? []) {
    if (span.description) span.description = scrubText(span.description);
    if (span.data) span.data = scrubDeep(span.data) as typeof span.data;
  }
  return event;
}
