// Emails are matched with a case-blind `ilike`, where `%` and `_` are wildcards: `a_b@x.com` would also
// find `aXb@x.com`. This escapes them so the pattern matches only the email itself.

/** An email as an exact, case-blind `ilike` pattern: its own % and _ match only themselves. */
export function exactly(v: string): string {
  return v.replace(/[\\%_]/g, (c) => `\\${c}`);
}
