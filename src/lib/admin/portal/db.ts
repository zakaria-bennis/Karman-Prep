import "server-only";
/*
 * The admin portal's reads. Service-role client without the generated types (most of the tables the
 * admin reads are newer than src/types/supabase.ts). Every caller has already checked that the viewer
 * is a real admin (guard.ts). Small helpers that never throw: a table that is missing or a read that
 * fails gives an empty answer, so one broken table never takes the whole portal down.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { isErased } from "@/lib/account/erased";
import { createAdminClient } from "@/lib/supabase/server";
import { tellApart } from "./apart";

export type Row = Record<string, unknown>;

export const adb = (): SupabaseClient => createAdminClient() as unknown as SupabaseClient;

/** Rows from a query, or [] when it fails. */
export async function rows<T = Row>(
  query: PromiseLike<{ data: unknown; error: unknown }>
): Promise<T[]> {
  try {
    const { data, error } = await query;
    return error || !Array.isArray(data) ? [] : (data as T[]);
  } catch {
    return [];
  }
}

/** A head-only count, or null when it cannot be read (shown as a dash, never as 0). */
export async function count(
  query: PromiseLike<{ count: number | null; error: unknown }>
): Promise<number | null> {
  try {
    const { count: n, error } = await query;
    return error ? null : (n ?? 0);
  } catch {
    return null;
  }
}

export const DAY = 86_400_000;

export function fullName(
  u: { first_name?: unknown; last_name?: unknown; email?: unknown } | null | undefined
): string {
  if (!u) return "Someone";
  if (typeof u.email === "string" && isErased(u.email)) return "Deleted person";
  const n = [u.first_name, u.last_name].filter((p) => typeof p === "string" && p).join(" ");
  return n || (typeof u.email === "string" ? u.email : "Someone");
}

/** What each of these people is called on one page, by their id, however many of its lists they are in. */
export function namesApart(people: Iterable<Parameters<typeof fullName>[0] & { id: string }>) {
  const each = new Map([...people].map((p) => [p.id, p]));
  const named = [...each.values()].map((p) => ({ id: p.id, name: fullName(p), email: p.email }));
  const told = tellApart(named, (p) => (typeof p.email === "string" ? p.email : null));
  return new Map(told.map((p) => [p.id, p.name]));
}
