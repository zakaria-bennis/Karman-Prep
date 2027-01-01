import "server-only";
/* What every list on Today is read with (./needs.ts, ./needs-work.ts). */
import { readAllCounted, readByIds } from "@/lib/db/read-all";
import { adb, DAY } from "./db";
import type { InboxTriage } from "./inbox";
import type { Fact } from "./needs-types";
import { yearOf } from "./year";

export const TZ = "America/Chicago";
export const day = (iso: string) => {
  const at = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  return at.toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    ...yearOf(at),
  });
};
/** How far back a tutor's session that was not written up is still asked about. */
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
  const found = await readByIds(all, (part) =>
    must<Person>(adb().from("users").select(PERSON).in(column, part))
  );
  return new Map(found.map((u) => [u[column], u]));
}

/** The assistant's reading of every parent conversation. */
export const readTriage = () =>
  readAllCounted<InboxTriage>((from, to, count) =>
    adb()
      .from("family_message_triage")
      .select("parent_user_id, student_user_id, state, summary, asking, updated_at", count)
      .order("parent_user_id")
      .order("student_user_id")
      .range(from, to)
  );
