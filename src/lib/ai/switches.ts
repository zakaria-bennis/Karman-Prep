import "server-only";
/*
 * The founder's switches for the AI (admin_switches, migration 20261224150000), read fresh each time so a
 * press at /admin/ai counts at once. A switch that is missing or cannot be read is off: these parts cost
 * money, and speak to students.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { untypedAdmin } from "@/lib/school/db";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { AI_PARTS, ALL_OFF, keyOf, partsOf, type AiPart, type Switches, type Who } from "./parts";

type Row = { key: string; on_value: boolean; staff_only: boolean };

/** Null when they could not be read, which the admin page must not show as "off". */
export async function readSwitches(
  db: () => SupabaseClient = untypedAdmin
): Promise<Switches | null> {
  try {
    const { data, error } = await db()
      .from("admin_switches")
      .select("key, on_value, staff_only")
      .in("key", AI_PARTS.map(keyOf));
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as Row[];
    const whoOf = (part: AiPart): Who => {
      const row = rows.find((r) => r.key === keyOf(part));
      return row?.on_value !== true ? "off" : row.staff_only === false ? "everyone" : "staff";
    };
    return Object.fromEntries(AI_PARTS.map((p) => [p, whoOf(p)])) as Switches;
  } catch (error) {
    console.error("[ai] the switches could not be read:", (error as Error).message);
    return null;
  }
}

/** The parts this account has. Whether it is staff is asked only while a part is on for staff alone. */
export async function partsFor(
  clerkId: string,
  db: () => SupabaseClient = untypedAdmin
): Promise<ReadonlySet<AiPart>> {
  const switches = (await readSwitches(db)) ?? ALL_OFF;
  const staff =
    Object.values(switches).includes("staff") &&
    (await fetchUserRole(clerkId).catch(() => null)) === "admin";
  return partsOf(switches, staff, process.env);
}

export const aiOn = async (part: AiPart, clerkId: string): Promise<boolean> =>
  (await partsFor(clerkId)).has(part);

/** On for every student, not only for staff trying it. */
export const everyoneHas = async (part: AiPart, db?: () => SupabaseClient): Promise<boolean> =>
  partsOf((await readSwitches(db)) ?? ALL_OFF, false, process.env).has(part);

/** Reading transcripts, which is nobody's in particular. */
export const sessionsRead = (db?: () => SupabaseClient): Promise<boolean> =>
  everyoneHas("session", db);

/** The caller has checked that it is an admin. */
export async function setSwitch(
  part: AiPart,
  who: Who,
  by: string,
  db: () => SupabaseClient = untypedAdmin
): Promise<void> {
  const { error } = await db()
    .from("admin_switches")
    .upsert({
      key: keyOf(part),
      on_value: who !== "off",
      staff_only: who !== "everyone",
      updated_by: by,
      updated_at: new Date().toISOString(),
    });
  if (error) throw new Error(error.message);
}
