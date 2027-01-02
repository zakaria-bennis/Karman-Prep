/* A person's name from their account, as anyone but the founder reads it: with none on file they are called what
 * they are to the reader ("Student", "Your tutor"). Pure. */

interface Named {
  first_name?: string | null;
  last_name?: string | null;
}

/** First and last name, or `none`. */
export const fullNameOr = (u: Named | null | undefined, none: string): string =>
  [u?.first_name, u?.last_name]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ") || none;

/** The first name, the last name when that is all there is, or `none`. */
export const firstNameOr = (u: Named | null | undefined, none: string): string =>
  u?.first_name?.trim() || fullNameOr(u, none);
