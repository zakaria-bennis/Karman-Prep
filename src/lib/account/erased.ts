// A person whose data was deleted (erase.ts) leaves an empty row behind for their old payments. This is the
// address on it, so nothing is ever mailed to it and no list shows it.
export const ERASED_DOMAIN = "@deleted.invalid";
/** For a query: `.not(...NOT_ERASED)` leaves those rows out. */
export const NOT_ERASED = ["email", "like", `%${ERASED_DOMAIN}`] as const;
export const isErased = (email: string | null | undefined) => !!email?.endsWith(ERASED_DOMAIN);
