/*
 * Variant separation (founder, 2026-12-02: "Pure math questions that keep a real question's wording
 * but have new numbers are actually good"). A generated variant keeps a real question's wording, so a
 * student must never meet it in the same set as the real question it came from, or beside another
 * variant of that question.
 *
 * A generated row names its family in its generator record: generator.checks.variant_family is
 * "vf:<real question id>" (absent on a row graded new). A real question counts as a member of the
 * family named after it. So each question holds two keys, its own family and "vf:<its id>"; two
 * questions whose keys meet belong to one variant family.
 *
 * The guard runs where a set's questions are loaded (bank.ts loadAdmittedBank): one member of each
 * variant family is kept, chosen at random, so every set built from that load holds at most one. A
 * load with no generated variants is returned exactly as it was. Pure.
 */

export const VARIANT_PREFIX = "vf:";

/** A generated row's variant family ("vf:<real question id>"), or null (a real row, a row graded
 *  new, or a template question made on demand). */
export function variantFamilyOf(row: unknown): string | null {
  const generator = (row as { generator?: unknown } | null)?.generator;
  const checks = (generator as { checks?: unknown } | null | undefined)?.checks;
  const family = (checks as { variant_family?: unknown } | null | undefined)?.variant_family;
  return typeof family === "string" && family.startsWith(VARIANT_PREFIX) && family.length > 3
    ? family
    : null;
}

/** The variant family a question belongs to: its own when it is a variant, else the one named after
 *  it (a real question, possibly with no variants at all). */
export function variantGroup(item: { id: string; family: string }): string {
  return item.family.startsWith(VARIANT_PREFIX) ? item.family : `${VARIANT_PREFIX}${item.id}`;
}

/** Whether a question shares a variant family with any of `taken`'s groups. */
export function inTakenGroup(
  item: { id: string; family: string },
  taken: ReadonlySet<string>
): boolean {
  return taken.has(variantGroup(item));
}

/**
 * One member of each variant family, chosen at random; everything else in the order given. Items in
 * no shared family (every question of a bank with no variants) are all kept, untouched.
 */
export function oneOfEachVariantFamily<T extends { id: string; family: string }>(
  items: readonly T[],
  random: () => number = Math.random
): T[] {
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
    const keep = members[Math.min(members.length - 1, Math.floor(random() * members.length))];
    for (const m of members) if (m !== keep) dropped.add(m);
  }
  return dropped.size ? items.filter((item) => !dropped.has(item)) : [...items];
}
