// ============================================================
// Sentry scrubbing — beforeSend / beforeBreadcrumb hooks shared by
// sentry.client.config.ts, sentry.server.config.ts and
// sentry.edge.config.ts.
//
// Two things never leave for Sentry:
//   - URL query strings (sign-in tickets, invite tokens, webhook
//     ?token= secrets, search terms) — the path is kept.
//   - Email addresses, anywhere in the text — replaced by "[email]".
//   - The secret in a Page Studio invite's path (/studio/join/<secret>), replaced by "[secret]".
// ============================================================

import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// A URL (absolute, or a path starting with "/") followed by "?query".
const URL_QUERY = /((?:\bhttps?:\/\/|\/)[^\s?#"'<>]*)\?[^\s#"'<>]*/gi;

// A Page Studio invite: the secret is the last part of the path (src/lib/page-studio/token.ts).
const INVITE_SECRET = /(\/studio\/join\/)[^\s/?#"'<>]+/gi;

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

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb {
  if (crumb.message) crumb.message = scrubText(crumb.message);
  if (crumb.data) crumb.data = scrubRecord(crumb.data);
  return crumb;
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.message) event.message = scrubText(event.message);
  if (event.transaction) event.transaction = scrubText(event.transaction);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
  }
  if (event.request) {
    if (event.request.url) event.request.url = scrubUrl(event.request.url);
    delete event.request.query_string;
    if (event.request.headers) event.request.headers = scrubRecord(event.request.headers);
  }
  if (event.user?.email) event.user.email = "[email]";
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(scrubBreadcrumb);
  return event;
}
