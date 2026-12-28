/*
 * Variant separation (founder, 2026-12-02: "Pure math questions that keep a real question's wording
 * but have new numbers are actually good"). A generated variant keeps a real question's wording, so a
 * student must never meet it in the same set as the real question it came from, or beside another
 * variant of that question.
 *
 * A generated row (origin "generated") names its family in its generator record: generator.checks.variant_family is
 * "vf:<real question id>" (absent on a row graded new). A real question counts as a member of the
 * family named after it. So each question holds two keys, its own family and "vf:<its id>"; two
 * questions whose keys meet belong to one variant family.
 *
 * The guard runs where a set's questions are loaded (bank.ts loadAdmittedBank): one member of each
 * variant family is kept, so every set built from that load holds at most one. Which one: one the
 * student has never answered, when the load knows the student; among those the real question; and
 * only between equal variants at random. So a real question is never crowded out by its variants, and
 * a student who has done the real one gets a fresh sibling. A load with no generated variants is
 * returned exactly as it was. Pure.
 */

import { stableHash } from "@/lib/catalog-practice/picker";

export const VARIANT_PREFIX = "vf:";

type Checks = {
  variant_family?: unknown;
  source_id?: unknown;
  graders?: { similarity?: { verdict?: unknown } };
};

/** A generated row's variant family ("vf:<real question id>"), or null (a real row, a row graded
 *  new, or a template question made on demand). A row stored before the loader wrote variant_family
 *  (the key absent, not null) falls back to its checks.source_id, the way the loader's backfill does
 *  (scripts/generator/load-v2.ts): unless the similarity grader called it new. */
export function variantFamilyOf(row: unknown): string | null {
  // only a generated row is ever a variant: an original row's generator field means nothing here
  if ((row as { origin?: unknown } | null)?.origin !== "generated") return null;
  const generator = (row as { generator?: unknown } | null)?.generator;
  const checks = (generator as { checks?: unknown } | null | undefined)?.checks as
    | Checks
    | null
    | undefined;
  if (!checks || typeof checks !== "object") return null;
  const family = checks.variant_family;
  if (typeof family === "string" && family.startsWith(VARIANT_PREFIX))
    return family.length > VARIANT_PREFIX.length ? family : null;
  // null: graded new by the loader. Any other value (no "vf:" prefix) is read from source_id
  if (family === null) return null;
  const source = checks.source_id;
  if (typeof source !== "string" || !source) return null;
  if (checks.graders?.similarity?.verdict === "new") return null;
  return `${VARIANT_PREFIX}${source}`;
}

/** What the student has answered, when the load knows the student. */
export type Answered = { has(id: string): boolean };

/** The variant family a question belongs to: its own when it is a variant, else the one named after
 *  it (a real question, possibly with no variants at all). */
export function variantGroup(item: { id: string; family: string }): string {
  return item.family.startsWith(VARIANT_PREFIX) ? item.family : `${VARIANT_PREFIX}${item.id}`;
}

/** The question a variant's place is judged by: its real question for a variant (its sub-skill and
 *  Library skill are the real one's, so the family is never split across scopes), else itself. */
export function sourceOf(item: { id: string; family: string }): string {
  return item.family.startsWith(VARIANT_PREFIX)
    ? item.family.slice(VARIANT_PREFIX.length)
    : item.id;
}

/** The variants among `ids` and the real question each counts for, added to `kept`, for a run to
 *  keep in its form (RunForm.sources); undefined when there are none. */
export function variantSourcesOf(
  items: readonly { id: string; family: string }[],
  ids: Iterable<string>,
  kept?: Readonly<Record<string, string>>
): Record<string, string> | undefined {
  const want = new Set(ids);
  const out: Record<string, string> = { ...kept };
  for (const item of items) {
    const source = sourceOf(item);
    if (want.has(item.id) && source !== item.id) out[item.id] = source;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Whether a question shares a variant family with any of `taken`'s groups. */
export function inTakenGroup(
  item: { id: string; family: string },
  taken: ReadonlySet<string>
): boolean {
  return taken.has(variantGroup(item));
}

/** The real question of its family (not a variant). */
const isReal = (item: { id: string; family: string }) => !item.family.startsWith(VARIANT_PREFIX);

/** The member a family keeps: never answered first (when known), then the real question, then any
 *  of the equal variants at random. */
function keeper<T extends { id: string; family: string }>(
  members: readonly T[],
  answered: Answered | undefined,
  random: () => number,
  seed: string | undefined
): T {
  const fresh = answered ? members.filter((m) => !answered.has(m.id)) : [];
  const pool = fresh.length ? fresh : members;
  const real = pool.find(isReal);
  if (real) return real;
  // a seeded build (the diagnostic) picks the same variant every time
  if (seed !== undefined)
    return [...pool].sort(
      (a, b) =>
        stableHash(`${seed}:${a.id}`) - stableHash(`${seed}:${b.id}`) || (a.id < b.id ? -1 : 1)
    )[0];
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

/**
 * One member of each variant family (see `keeper`); everything else in the order given. Items in no
 * shared family (every question of a bank with no variants) are all kept, untouched.
 */
export function oneOfEachVariantFamily<T extends { id: string; family: string }>(
  items: readonly T[],
  options: { answered?: Answered; random?: () => number; seed?: string } = {}
): T[] {
  const random = options.random ?? Math.random;
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = variantGroup(item);
    const members = groups.get(group);
    if (members) members.push(item);
    else groups.set(group, [item]);
  }
  const dropped = new Set<T>();
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const keep = keeper(members, options.answered, random, options.seed);
    for (const m of members) if (m !== keep) dropped.add(m);
  }
  return dropped.size ? items.filter((item) => !dropped.has(item)) : [...items];
}
