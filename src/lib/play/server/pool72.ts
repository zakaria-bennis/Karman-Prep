/*
 * Server only. The questions behind one or more of the 72 skills, each filed under one of them.
 *
 * When the Bank stream has tagged a skill (question_skills72, migration 20261122010000), its tagged
 * questions are its pool. Until then the bridge decides (src/lib/portal/skill-bridge.ts): a question
 * belongs to every 72-skill that reads its sub-skill. Either way the questions come through the same
 * admission check every practice pool uses (loadAdmittedBank), so held-back exam questions and broken
 * ones stay out exactly as they do elsewhere. Generated questions come in the same way once the
 * Generator stream admits them to practice.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import {
  loadAdmittedBank,
  loadAdmittedByIds,
  loadAdmittedGroups,
  type LoadOptions,
} from "@/lib/assembler/bank";
import { sourceOf } from "@/lib/assembler/variant-family";
import type { BankItem } from "@/lib/assembler/forms";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { stableHash } from "@/lib/catalog-practice/picker";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { SKILLS72, skill72, type Skill72 } from "@/lib/skills/ids72";
import { creditOf, subSkillOfQuestion } from "@/lib/subskills/map";

const db = () => createAdminClient() as unknown as SupabaseClient;

export type Item72 = BankItem & { skill72: string; domain72: string };
export type Pool72 = { items: Item72[]; snapshots: Map<string, CatalogDeliverySnapshot> };

/** The catalog skill a bridge entry belongs to ("ma-skill-circles--measure" to "ma-skill-circles"). */
const catalogOf = (sub: string) => sub.split("--")[0];

/** A question's 72-skill by the bridge: the first of `among` that reads its sub-skill. */
export function bridged72(
  questionId: string,
  catalogSkillId: string,
  among: readonly Skill72[] = SKILLS72
): Skill72 | null {
  const sub = subSkillOfQuestion(questionId, catalogSkillId);
  const readers = among.filter((s) => {
    const subs = BRIDGE[s.name] ?? [];
    return subs.includes(sub) || subs.includes(catalogSkillId);
  });
  if (!readers.length) return null;
  // a sub-skill two of them share is split between them, the same way every time
  return readers[stableHash(`72:${questionId}`) % readers.length] ?? readers[0];
}

/** How many tagged questions of each skill a pool reads, unless its caller asks for more or fewer.
 *  A run uses a few dozen at most; reading and checking every tagged question of every skill took
 *  seconds (the whole Math section is about 30,000). */
export const POOL72_PER_SKILL = 40;
/** Never more than this many questions a pool, whatever is asked. */
export const POOL72_CAP = 1200;

/** Up to `count` tagged questions of one skill, starting at a random place in the tag table and
 *  wrapping round: two short reads along the primary key, however big the skill is. Null when the
 *  table cannot be read. */
async function sampleSkill(skillId: string, count: number, from: string): Promise<string[] | null> {
  const read = (after: boolean, limit: number) => {
    const q = db().from("question_skills72").select("question_id").eq("skill_id", skillId);
    return (after ? q.gte("question_id", from) : q.lt("question_id", from))
      .order("question_id", { ascending: true })
      .limit(limit)
      .then(
        (r) => (r.error ? null : ((r.data ?? []) as { question_id: string }[])),
        () => null
      );
  };
  const first = await read(true, count);
  if (!first) return null;
  const rest = first.length < count ? ((await read(false, count - first.length)) ?? []) : [];
  return [...first, ...rest].map((r) => r.question_id);
}

/** A sample of each skill's tagged questions (question id to 72-skill), or null while the Bank has
 *  tagged none of them. */
export async function sampleTagged(
  ids: readonly string[],
  perSkill: number,
  from: string = crypto.randomUUID()
): Promise<Map<string, string> | null> {
  const each = Math.max(1, Math.min(perSkill, Math.floor(POOL72_CAP / Math.max(1, ids.length))));
  const out = new Map<string, string>();
  let read = false;
  // every skill's sample at once (they were read eight skills at a time; speed pass, 2026-12-03)
  const got = await Promise.all(ids.map((id) => sampleSkill(id, each, from)));
  got.forEach((list, k) => {
    if (!list) return;
    read = true;
    for (const q of list) out.set(q, ids[k]);
  });
  return read && out.size ? out : null;
}

/** `list` in chunks of `size`, every chunk read at once; a failed chunk gives no rows. */
async function readChunks<R>(
  list: readonly string[],
  size: number,
  read: (ids: string[]) => PromiseLike<{ data: unknown }>
): Promise<R[]> {
  const parts: string[][] = [];
  for (let i = 0; i < list.length; i += size) parts.push(list.slice(i, i + size));
  const got = await Promise.all(
    parts.map((ids) =>
      Promise.resolve(read(ids)).then(
        (r) => (r.data ?? []) as R[],
        () => [] as R[]
      )
    )
  );
  return got.flat();
}

/** Each question's 72-skill tag (question_skills72); a failed read gives none. */
async function tagsOf(questionIds: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const rows = await readChunks<{ question_id: string; skill_id: string }>(
    questionIds,
    200,
    (ids) => db().from("question_skills72").select("question_id, skill_id").in("question_id", ids)
  );
  for (const r of rows) out.set(r.question_id, r.skill_id);
  return out;
}

/** The tag sample `pool72` takes for the same skills and `perSkill`, started by a caller before it
 *  knows the student's plan (it does not depend on it), to hand to `pool72` as `sampled`. A failed
 *  read gives no sample. */
export function samplePool72(skillIds: readonly string[], perSkill = POOL72_PER_SKILL) {
  const ids = skillIds.map((id) => skill72(id)?.id).filter((id): id is string => !!id);
  return ids.length ? sampleTagged(ids, perSkill).catch(() => null) : Promise.resolve(null);
}

/** How pool72 loads: bank.ts's options, and how many admitted questions a skill needs (the one-read
 *  pool asks for that many; it is `perSkill` unless given). */
export type Pool72Options = LoadOptions & { wanted?: number };

/** A sampled bank's items filed under their 72-skills: each under its own tag (`tagOf`), a variant
 *  under its real question's, so a family is never split between two 72-skills (its own tag is the
 *  skill it was generated for, which can differ). */
async function filed(
  bank: { items: BankItem[]; snapshots: Map<string, CatalogDeliverySnapshot> },
  byId: ReadonlyMap<string, Skill72>,
  tagOf: (item: BankItem) => string | undefined
): Promise<Pool72> {
  const sources = [
    ...new Set(bank.items.filter((i) => sourceOf(i) !== i.id).map((i) => sourceOf(i))),
  ];
  const sourceTags = sources.length ? await tagsOf(sources) : new Map<string, string>();
  const items: Item72[] = [];
  for (const item of bank.items) {
    const tag = sourceTags.get(sourceOf(item)) ?? tagOf(item);
    const skill = byId.get(tag ?? "");
    if (skill) items.push({ ...item, skill72: skill.id, domain72: skill.domain });
  }
  return { items, snapshots: bank.snapshots };
}

/** Admitted questions behind `skillIds` (72-skill ids), each filed under one of them: a sample of
 *  each skill's tagged questions (`perSkill`, never more than POOL72_CAP in all), checked the way
 *  every practice pool is. Until the Bank has tagged them, the bridge decides from whole catalog
 *  skills. */
export async function pool72(
  skillIds: readonly string[],
  maxDifficulty: number,
  /** From the student's plan: core plans read only the Practice plan's fixed set. */
  practiceSet = false,
  perSkill = POOL72_PER_SKILL,
  /** How variants are kept apart (bank.ts LoadOptions): the student's answers, when known. */
  options: Pool72Options = {},
  /** `samplePool72` of the same skills and `perSkill`, when the caller started it already. */
  sampled?: Promise<Map<string, string> | null>
): Promise<Pool72> {
  const skills = skillIds.map((id) => skill72(id)).filter((s): s is Skill72 => !!s);
  if (!skills.length) return { items: [], snapshots: new Map() };
  const byId = new Map(skills.map((s) => [s.id, s]));
  // one round trip for every skill's questions, only admissible ones, never-answered first
  // (sub-second starts, 2026-12-03); the sample and reads below when it cannot be used or finds
  // nothing (no tags yet: the bridge decides)
  if (!sampled) {
    const each = Math.max(
      1,
      Math.min(options.wanted ?? perSkill, Math.floor(POOL72_CAP / skills.length))
    );
    const one = await loadAdmittedGroups(
      skills.map((s) => ({ id: s.id, kind: "tag72" as const })),
      each,
      maxDifficulty,
      practiceSet,
      options
    );
    if (one?.items.length) return filed(one, byId, (item) => one.groupOf.get(item.id));
  }
  const tags = await (sampled ??
    sampleTagged(
      skills.map((s) => s.id),
      perSkill
    ));
  if (tags) {
    // each sampled question is checked under the catalog skill its reviewed tag names, read with
    // it (a separate read of those tags first was one more round; speed pass, 2026-12-03)
    const bank = await loadAdmittedByIds([...tags.keys()], maxDifficulty, practiceSet, options);
    return filed(bank, byId, (item) => tags.get(item.id));
  }
  // no tags yet: the bridge, from whole catalog skills
  const catalog = new Set(skills.flatMap((s) => (BRIDGE[s.name] ?? []).map(catalogOf)));
  const bank = await loadAdmittedBank([...catalog], maxDifficulty, practiceSet, undefined, options);
  const items: Item72[] = [];
  for (const item of bank.items) {
    // a variant is filed where its real question is (variant-family.ts), so its family stays whole
    // a variant bridges as its real question does: that question's catalog skill (map.ts creditOf)
    const source = sourceOf(item);
    const skill = bridged72(source, creditOf(item.id, source, item.skillId).skillId, skills);
    if (skill) items.push({ ...item, skill72: skill.id, domain72: skill.domain });
  }
  return { items, snapshots: bank.snapshots };
}

/** A question's 72-skill for results (any of the 72), by its tag when there is one, else the bridge.
 *  A variant's is its real question's (`sourceId`, variant-source.ts), so its result counts there. */
export async function skills72Of(
  questions: readonly { questionId: string; catalogSkillId: string; sourceId?: string }[]
): Promise<Map<string, Skill72>> {
  const out = new Map<string, Skill72>();
  if (!questions.length) return out;
  const sourceOf = (q: (typeof questions)[number]) => q.sourceId ?? q.questionId;
  const { data } = await db()
    .from("question_skills72")
    .select("question_id, skill_id")
    .in("question_id", [...new Set(questions.map(sourceOf))])
    .then(
      (r) => r,
      () => ({ data: null })
    );
  const tags = new Map(
    ((data ?? []) as { question_id: string; skill_id: string }[]).map((r) => [
      r.question_id,
      r.skill_id,
    ])
  );
  for (const q of questions) {
    const source = sourceOf(q);
    const skill =
      skill72(tags.get(source) ?? "") ??
      bridged72(source, creditOf(q.questionId, source, q.catalogSkillId).skillId);
    if (skill) out.set(q.questionId, skill);
  }
  return out;
}
