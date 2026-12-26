import "server-only";
/* What every list on Today is read with (./needs.ts, ./needs-work.ts). */
import { adb, DAY } from "./db";
import type { Fact } from "./needs-types";

export const TZ = "America/Chicago";
export const day = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
  });
/** Longer than this and a call or a payment has been dealt with some other way. */
export const LOOK_BACK = 30 * DAY;
export async function must<T>(
  q: PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<T[]> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}
export const text = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null;
export const facts = (all: Array<[string, unknown]>): Fact[] =>
  all.flatMap(([name, v]) =>
    v === null || v === undefined || v === "" ? [] : [[name, String(v)]]
  );

export type Person = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  role: string;
};
const PERSON = "id, clerk_id, first_name, last_name, email, role";

export async function peopleBy(
  column: "id" | "clerk_id",
  keys: string[]
): Promise<Map<string, Person>> {
  const all = [...new Set(keys)].filter(Boolean);
  const out = new Map<string, Person>();
  for (let i = 0; i < all.length; i += 200)
    for (const u of await must<Person>(
      adb()
        .from("users")
        .select(PERSON)
        .in(column, all.slice(i, i + 200))
    ))
      out.set(u[column], u);
  return out;
}
