import "server-only";
/* What every email's reader in this folder shares: people, families, links, and the hour where the reader is. */
import { NOT_ERASED } from "@/lib/account/erased";
import { dayKeyIn, safeTimeZone } from "@/lib/daily-ten/day";
import { localMinutes } from "@/lib/parent/daily-email-schedule";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { atOnce } from "../at-once";
import type { Mail } from "../mail";
import type { Post } from "../post";

export interface Run {
  db: UntypedAdmin;
  now: Date;
  /** ISO. Nothing older is written about: when the switch was turned on, or a day ago, whichever is later. */
  since: string;
}
/** Everyone one email is due to now. What was sent before may come again: the run drops it. */
export type Due = Omit<Post, "id">;
export type Reader = (run: Run) => Promise<Due[]>;
/** The same, for an email that takes reads of its own to write: written only for someone who has not had it. Null is
 *  nothing to say. */
export type DueLater = Omit<Post, "id" | "mail"> & { write: () => Promise<Mail | null> };
export type LateReader = (run: Run) => Promise<DueLater[]>;

export interface Person {
  id: string;
  clerk_id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  role: string;
  time_zone: string | null;
  goal_sat_score: number | null;
  created_at: string;
}
const PERSON =
  "id, clerk_id, email, first_name, last_name, role, time_zone, goal_sat_score, created_at";

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
export const ago = (now: Date, ms: number) => new Date(now.getTime() - ms).toISOString();
export const later = (a: string, b: string) => (a > b ? a : b);

/** The rows of a read; a failed one throws, so an email never goes out on half the facts. */
export async function rows<T>(
  read: PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<T[]> {
  const { data, error } = await read;
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

/** Every row of a read that may pass the database's thousand a time. The read must have a fixed order. */
export async function pages<T>(
  read: (
    from: number,
    to: number
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await rows<T>(read(from, from + 999));
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

export const slices = <T>(all: readonly T[], n = 150): T[][] =>
  Array.from({ length: Math.ceil(all.length / n) }, (_, i) => all.slice(i * n, (i + 1) * n));

/** Every row about any of these ids, however many: a hundred ids to a read, as an address only holds so many.
 *  The read must have a fixed order. */
export async function rowsOf<T>(
  ids: readonly string[],
  read: (part: string[], from: number, to: number) => Parameters<typeof rows>[0]
): Promise<T[]> {
  const parts = slices([...new Set(ids)], 100);
  const got: T[][] = parts.map(() => []);
  await atOnce([...parts.entries()], 5, async ([i, part]) => {
    got[i] = await pages<T>((from, to) => read(part, from, to));
  });
  return got.flat();
}

export async function people(
  db: UntypedAdmin,
  ids: readonly string[],
  by: "id" | "clerk_id" = "id"
): Promise<Map<string, Person>> {
  const all = await rowsOf<Person>(ids, (part, from, to) =>
    db.from("users").select(PERSON).in(by, part).order("id").range(from, to)
  );
  return new Map(all.map((p) => [p[by], p]));
}

export const newPeople = (db: UntypedAdmin, role: string, after: string, before: string) =>
  pages<Person>((from, to) =>
    db
      .from("users")
      .select(PERSON)
      .eq("role", role)
      .not(...NOT_ERASED)
      .gte("created_at", after)
      .lt("created_at", before)
      .order("id")
      .range(from, to)
  );

/** What a parent typed for a student who gave no name of their own yet, by "<parent> <student>": without it, two such
 *  children read the same in the parent's emails. */
export async function typedNames(
  db: UntypedAdmin,
  links: readonly { parent_user_id: string; student_user_id: string }[],
  students: ReadonlyMap<string, Person>
): Promise<Map<string, string>> {
  const nameless = links.filter((l) => !students.get(l.student_user_id)?.first_name?.trim());
  const typed = await rowsOf<{
    parent_user_id: string;
    accepted_by_user_id: string;
    student_label: string;
  }>(
    nameless.map((l) => l.student_user_id),
    (part, from, to) =>
      db
        .from("student_invites")
        .select("parent_user_id, accepted_by_user_id, student_label")
        .in("accepted_by_user_id", part)
        .not("student_label", "is", null)
        .order("created_at")
        .order("id")
        .range(from, to)
  );
  return new Map(
    typed.map((i) => [`${i.parent_user_id} ${i.accepted_by_user_id}`, i.student_label])
  );
}

/** A student's parent, and what they call a child who gave no name of their own. */
export type ParentOf = Person & { calls?: string };

/** Each student's connected parents. */
export async function parentsOf(
  db: UntypedAdmin,
  studentIds: readonly string[]
): Promise<Map<string, ParentOf[]>> {
  const links = await rowsOf<{ parent_user_id: string; student_user_id: string }>(
    studentIds,
    (part, from, to) =>
      db
        .from("parent_student_links")
        .select("parent_user_id, student_user_id")
        .in("student_user_id", part)
        .order("parent_user_id")
        .order("student_user_id")
        .range(from, to)
  );
  const who = await people(
    db,
    links.flatMap((l) => [l.parent_user_id, l.student_user_id])
  );
  const typed = await typedNames(db, links, who);
  const out = new Map<string, ParentOf[]>();
  for (const l of links) {
    const p = who.get(l.parent_user_id);
    const calls = typed.get(`${l.parent_user_id} ${l.student_user_id}`);
    if (p) out.set(l.student_user_id, [...(out.get(l.student_user_id) ?? []), { ...p, calls }]);
  }
  return out;
}

export const nameOf = (p: Person | undefined, none = "Your student") =>
  p?.first_name?.trim() || none;

/** True from `from` o'clock until `to` where they are. */
export const between = (now: Date, zone: string | null, from: number, to: number) => {
  const at = localMinutes(now, safeTimeZone(zone));
  return at >= from * 60 && at < to * 60;
};
export const today = (now: Date, zone: string | null) => dayKeyIn(now, safeTimeZone(zone));
export const isSunday = (now: Date, zone: string | null) =>
  new Date(`${today(now, zone)}T12:00:00Z`).getUTCDay() === 0;

/** "Tuesday, January 5" for a moment, or for a day key. */
export const dayOf = (at: string, zone: string | null = null) =>
  at.length === 10
    ? new Date(`${at}T12:00:00Z`).toLocaleDateString("en-US", { ...LONG, timeZone: "UTC" })
    : new Date(at).toLocaleDateString("en-US", { ...LONG, timeZone: safeTimeZone(zone) });
const LONG = { weekday: "long", month: "long", day: "numeric" } as const;

const url = (path: string) => `${appUrl()}${path}`;
export const links = {
  student: (page?: string) => url(`/dashboard/student${page ? `?page=${page}` : ""}`),
  /** A skill's own page in the Library. */
  skill: (id: string) => url(`/dashboard/student?page=library&skill=${encodeURIComponent(id)}`),
  levelCheck: () => url("/learn/diagnostic"),
  parent: (studentId: string, page?: string) =>
    url(`/dashboard/parent?child=${studentId}${page ? `&page=${page}` : ""}`),
  parentAccount: () => url("/dashboard/parent?page=account"),
  tutor: (q = "") => url(`/tutor${q}`),
  join: () => url("/join"),
};
export const db = untypedAdmin;
