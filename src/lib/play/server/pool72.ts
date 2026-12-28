/*
 * Server only. The questions behind one or more of the skills, each filed under one of them.
 *
 * When the Bank stream has tagged a skill (question_skills72, migration 20261122010000), its tagged
 * questions are its pool. Until then the bridge decides (src/lib/portal/skill-bridge.ts): a question
 * belongs to every Library skill that reads its sub-skill. Either way the questions come through the same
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
  loadAdmittedSample,
  type LoadOptions,
} from "@/lib/assembler/bank";
import { sourceOf } from "@/lib/assembler/variant-family";
import type { BankItem } from "@/lib/assembler/forms";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { stableHash } from "@/lib/catalog-practice/picker";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { SKILLS72, currentSkillId, endedInto, skill72, type Skill72 } from "@/lib/skills/ids72";
import { creditOf, subSkillOfQuestion } from "@/lib/subskills/map";

const db = () => createAdminClient() as unknown as SupabaseClient;

export type Item72 = BankItem & { skill72: string; domain72: string };
export type Pool72 = { items: Item72[]; snapshots: Map<string, CatalogDeliverySnapshot> };

/** The catalog skill a bridge entry belongs to ("ma-skill-circles--measure" to "ma-skill-circles"). */
const catalogOf = (sub: string) => sub.split("--")[0];

/** A question's Library skill by the bridge: the first of `among` that reads its sub-skill. */
export function bridged72(
  questionId: string,
  catalogSkillId: string,
  among: readonly Skill72[] = SKILLS72
): Skill72 | null {
  const sub = subSkillOfQuestion(questionId, catalogSkillId);
  const readers = among.filter((s) => {
    const subs = BRIDGE[s.id] ?? [];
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
  // one more try: a lost read here left the level check short of questions on a cold start
  const first = (await read(true, count)) ?? (await read(true, count));
  if (!first) return null;
  const rest = first.length < count ? ((await read(false, count - first.length)) ?? []) : [];
  return [...first, ...rest].map((r) => r.question_id);
}

/** A sample of each skill's tagged questions (question id to Library skill), or null while the Bank has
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

/** As many ids as one read's address holds. */
const IDS_A_READ = 150;

/** Each question's Library skill tag (question_skills72); a failed read gives none. */
async function tagsOf(questionIds: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const rows = await readChunks<{ question_id: string; skill_id: string }>(
    questionIds,
    IDS_A_READ,
    (ids) => db().from("question_skills72").select("question_id, skill_id").in("question_id", ids)
  );
  for (const r of rows) out.set(r.question_id, r.skill_id);
  return out;
}

/** How pool72 loads: bank.ts's options, and how many admitted questions a skill needs (the one-read
 *  pool asks for that many; it is `perSkill` unless given). */
export type Pool72Options = LoadOptions & { wanted?: number };

/** A sampled bank's items filed under their Library skills: each under its own tag (`tagOf`), a variant
 *  under its real question's, so a family is never split between two Library skills (its own tag is the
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
    const skill = byId.get(currentSkillId(tag ?? ""));
    if (skill) items.push({ ...item, skill72: skill.id, domain72: skill.domain });
  }
  return { items, snapshots: bank.snapshots };
}

/** Admitted questions behind `skillIds` (Library skill ids), each filed under one of them: a sample of
 *  each skill's tagged questions (`perSkill`, never more than POOL72_CAP in all), checked the way
 *  every practice pool is. Until the Bank has tagged them, the bridge decides from whole catalog
 *  skills. */
export async function pool72(
  skillIds: readonly string[],
  maxDifficulty: number,
  /** From the student's plan: core plans read only the fixed set Free reads. */
  practiceSet = false,
  perSkill = POOL72_PER_SKILL,
  /** How variants are kept apart (bank.ts LoadOptions): the student's answers, when known. */
  options: Pool72Options = {}
): Promise<Pool72> {
  const skills = skillIds.map((id) => skill72(id)).filter((s): s is Skill72 => !!s);
  if (!skills.length) return { items: [], snapshots: new Map() };
  const byId = new Map(skills.map((s) => [s.id, s]));
  // one round trip for every skill's questions, only admissible ones, never-answered first
  // (sub-second starts, 2026-12-03); the sample and reads below only when it finds nothing (no tags
  // yet: the bridge decides). A failed read fails the start (PoolReadError).
  // a question still tagged with a skill that has ended is one of the skill that carries on for it
  const tagIds = [...new Set(skills.map((s) => s.id))].flatMap((id) => [id, ...endedInto(id)]);
  const each = Math.max(
    1,
    Math.min(options.wanted ?? perSkill, Math.floor(POOL72_CAP / tagIds.length))
  );
  const one = await loadAdmittedGroups(
    tagIds.map((id) => ({ id, kind: "tag72" as const })),
    each,
    maxDifficulty,
    practiceSet,
    options
  );
  if (one.items.length)
    return withUntagged(
      await filed(one, byId, (item) => one.groupOf.get(item.id)),
      skills,
      each,
      maxDifficulty,
      practiceSet,
      options
    );
  const sampled = await sampleTagged(tagIds, perSkill);
  if (sampled) {
    const tags = shared(sampled, perSkill);
    // each sampled question is checked under the catalog skill its reviewed tag names, read with
    // it (a separate read of those tags first was one more round; speed pass, 2026-12-03)
    const bank = await loadAdmittedByIds([...tags.keys()], maxDifficulty, practiceSet, options);
    return filed(bank, byId, (item) => tags.get(item.id));
  }
  // no tags yet: the bridge, from whole catalog skills
  const catalog = new Set(skills.flatMap((s) => (BRIDGE[s.id] ?? []).map(catalogOf)));
  const bank = await loadAdmittedBank([...catalog], maxDifficulty, practiceSet, undefined, options);
  return { items: filedByBridge(bank.items, skills), snapshots: bank.snapshots };
}

/** A sample with no more than `count` of each skill, an ended one's counted with the one that carries on for it. */
function shared(sampled: ReadonlyMap<string, string>, count: number): Map<string, string> {
  const kept = new Map<string, number>();
  return new Map(
    [...sampled].filter(([, tag]) => {
      const id = currentSkillId(tag);
      const n = (kept.get(id) ?? 0) + 1;
      kept.set(id, n);
      return n <= count;
    })
  );
}

/** Up to this many skills, each is there because it was picked; a whole domain or section has plenty without one of
 *  them, and is not worth another read. */
const PICKED = 8;

/** Questions filed by the bridge among these skills. */
function filedByBridge(from: readonly BankItem[], skills: readonly Skill72[]): Item72[] {
  const items: Item72[] = [];
  for (const item of from) {
    // a variant is filed where its real question is (variant-family.ts), so its family stays whole
    // a variant bridges as its real question does: that question's catalog skill (map.ts creditOf)
    const source = sourceOf(item);
    const skill = bridged72(source, creditOf(item.id, source, item.skillId).skillId, skills);
    if (skill) items.push({ ...item, skill72: skill.id, domain72: skill.domain });
  }
  return items;
}

/** The pool, and for each asked skill the Bank has tagged nothing for yet (a new one, until the hand move) a sample by
 *  the bridge: a run on that skill and an older one asks both. A tagged skill with nothing the student may practice
 *  stays empty. */
async function withUntagged(
  pool: Pool72,
  skills: readonly Skill72[],
  each: number,
  maxDifficulty: number,
  practiceSet: boolean,
  options: Pool72Options
): Promise<Pool72> {
  const has = new Set(pool.items.map((i) => i.skill72));
  const empty = skills.filter((s) => !has.has(s.id));
  if (!empty.length || skills.length > PICKED) return pool;
  const tags = await sampleTagged(
    empty.flatMap((s) => [s.id, ...endedInto(s.id)]),
    1
  );
  const tagged = new Set([...(tags?.values() ?? [])].map(currentSkillId));
  const untagged = empty.filter((s) => !tagged.has(s.id));
  if (!untagged.length) return pool;
  const catalog = new Set(untagged.flatMap((s) => (BRIDGE[s.id] ?? []).map(catalogOf)));
  // a catalog skill feeds several Library skills, so more is read than is kept
  const bank = await loadAdmittedSample(
    [...catalog],
    maxDifficulty,
    practiceSet,
    each * 4,
    options
  );
  const there = new Set(pool.items.map(sourceOf));
  const kept = new Map<string, number>();
  const more = filedByBridge(
    bank.items.filter((i) => !there.has(sourceOf(i))),
    untagged
  ).filter((i) => {
    const n = (kept.get(i.skill72) ?? 0) + 1;
    kept.set(i.skill72, n);
    return n <= each;
  });
  return {
    items: [...pool.items, ...more],
    snapshots: new Map([...pool.snapshots, ...bank.snapshots]),
  };
}

/** A question's Library skill for results (any of the skills), by its tag when there is one, else the bridge.
 *  A variant's is its real question's (`sourceId`, variant-source.ts), so its result counts there.
 *  `known`: tags already read with the answers (null: that question has none), not read again. */
export async function skills72Of(
  questions: readonly { questionId: string; catalogSkillId: string; sourceId?: string }[],
  known: ReadonlyMap<string, string | null> = new Map()
): Promise<Map<string, Skill72>> {
  const out = new Map<string, Skill72>();
  const sourceOf = (q: (typeof questions)[number]) => q.sourceId ?? q.questionId;
  const ask = [...new Set(questions.map(sourceOf))].filter((id) => !known.has(id));
  const tags = new Map([...known, ...(await tagsOf(ask))]);
  for (const q of questions) {
    const source = sourceOf(q);
    const skill =
      skill72(tags.get(source) ?? "") ??
      bridged72(source, creditOf(q.questionId, source, q.catalogSkillId).skillId);
    if (skill) out.set(q.questionId, skill);
  }
  return out;
}
