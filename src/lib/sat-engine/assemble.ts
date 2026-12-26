/*
 * Builds full-length test panels the way the digital SAT is built: for each section, one Module 1
 * and two Module 2s (easier and harder). Every module follows the measured order and mix of question
 * types (module-blueprint.ts): its count of each block is drawn inside the real range, so exams differ
 * from each other as real ones do, and always add up to the module size. Inside a block, the Library skill
 * types (Math: the catalog skills) keep their real proportions, the difficulty mix matches the real
 * module kind, and 2 unscored trial questions sit inside blocks like any other question.
 *
 * Pure and deterministic: the same pool, options and seed give the same panel. Families never
 * repeat inside a panel, across the panels built in one call, or with `exclude`.
 */
import { stableHash } from "@/lib/catalog-practice/picker";
import {
  MODULE_SHAPE,
  difficultyCounts,
  difficultyMix,
  skillShares,
  type FormLevel,
  type ModuleKind,
} from "./blueprint";
import {
  blockOf,
  moduleSpec,
  sampleCounts,
  seededRandom,
  type BlockSpec,
  type ModuleSpec,
} from "./module-blueprint";
import { paramsOf, type EngineItem, type Section } from "./params";
import { medianCut, routingRule, type RoutingRule } from "./routing";

export type Slot = { item: EngineItem; pretest: boolean };
/** A question the module wanted but the pool could not give: `type` was too thin, so the slot took
 *  another question from the same block (`from` is that block) or, with the block empty, from the
 *  nearest block in order. `from: "none"` is a slot left empty (it also counts in `shortfall`). */
export type Fallback = { block: string; type: string; from: string };
export type AssembledModule = {
  kind: ModuleKind;
  slots: Slot[];
  shortfall: number;
  /** How many questions of each block the module ended with (trial questions included), counted from
   *  its final slots: a question borrowed from another block counts in its own block. */
  blockCounts: Record<string, number>;
  fallbacks: Fallback[];
  /** Blocks whose range was lowered to what the pool could still give (`available` questions), so
   *  the other blocks took the slots inside their own real ranges. */
  shrunk: { block: string; available: number }[];
};
export type SectionPanel = {
  section: Section;
  level: FormLevel;
  module1: AssembledModule;
  easier: AssembledModule;
  harder: AssembledModule;
  routing: RoutingRule;
};

type Picker = { used: Set<string>; seed: string };

/**
 * Overrides one module's difficulty: `mix` is the target share of each 1-7 rating (in place of the
 * blueprint's), and `lowest` drops every question rated below it from that module's pools.
 */
export type ModuleTarget = { mix: readonly number[]; lowest?: number };

const seeded = (seed: string, id: string) => stableHash(`${seed}:${id}`);
const rating = (item: EngineItem) => Math.max(1, Math.min(7, Math.round(item.difficulty)));

/** The sub-type a question counts toward inside its block: its Library skill type where the block lists
 *  types, otherwise its catalog skill. */
function subType(block: BlockSpec, item: EngineItem): string {
  if (block.types) return block.types.some((t) => t.id === item.type) ? item.type! : item.skillId;
  return item.skillId;
}

/** The measured share of each sub-type inside a block. */
function subTypeShares(section: Section, block: BlockSpec): { id: string; share: number }[] {
  if (block.types) return [...block.types];
  return [...skillShares(section)]
    .filter(([, v]) => block.domains?.includes(v.domain))
    .map(([id, v]) => ({ id, share: v.share }));
}

/** Whole-number sub-type quotas inside one block, largest remainder, seeded tie-breaks. */
function quotas(
  shares: readonly { id: string; share: number }[],
  count: number,
  available: Set<string>,
  seed: string
): Map<string, number> {
  const present = shares.filter((s) => available.has(s.id));
  // Sub-types never seen on a real exam get no quota; with no shares at all, spread evenly over what
  // the pool has.
  const list = present.length
    ? present
    : [...available].map((id) => ({ id, share: 1 / Math.max(1, available.size) }));
  const total = list.reduce((s, x) => s + x.share, 0);
  const raw = list.map((x) => ({ ...x, x: (x.share * count) / total }));
  const out = new Map(raw.map((r) => [r.id, Math.floor(r.x)]));
  let left = count - [...out.values()].reduce((s, x) => s + x, 0);
  raw
    .sort((p, q) => (q.x % 1) - (p.x % 1) || seeded(seed, p.id) - seeded(seed, q.id))
    .forEach((r) => {
      if (left-- > 0) out.set(r.id, out.get(r.id)! + 1);
    });
  return out;
}

/** Picks the item whose rating is most behind its target; nearest rating when none is left. */
function pickByDifficulty(
  candidates: readonly EngineItem[],
  need: number[],
  picker: Picker
): EngineItem | null {
  let best: EngineItem | null = null;
  let bestScore = -Infinity;
  const most = need.indexOf(Math.max(...need));
  for (const item of candidates) {
    if (picker.used.has(item.family)) continue;
    const level = rating(item) - 1;
    // Deficit at this rating first; then closeness to the most-needed rating; seeded tie-break.
    const score =
      need[level] * 100 - Math.abs(level - most) * 10 - seeded(picker.seed, item.id) / 2 ** 32;
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  if (best) {
    picker.used.add(best.family);
    need[rating(best) - 1]--;
  }
  return best;
}

/** Blocks by distance from `index` in the module's order (the block itself excluded). */
function nearestBlocks(spec: ModuleSpec, index: number): BlockSpec[] {
  return spec.blocks
    .map((block, i) => ({ block, d: Math.abs(i - index), i }))
    .filter(({ d }) => d > 0)
    .sort((p, q) => p.d - q.d || p.i - q.i)
    .map(({ block }) => block);
}

/** Which blocks hold the trial questions: weighted by their counts, never the first or last block of
 *  a block-ordered module (so a trial question never opens or closes it). */
function trialBlocks(spec: ModuleSpec, counts: number[], trials: number, random: () => number) {
  const last = spec.blocks.length - 1;
  const open = counts.map((n, i) => (spec.order === "blocks" && (i === 0 || i === last) ? 0 : n));
  const out: number[] = [];
  for (let t = 0; t < trials; t++) {
    const weights = open.map((n, i) => n - out.filter((j) => j === i).length);
    let pick = random() * weights.reduce((s, w) => s + Math.max(0, w), 0);
    const i = weights.findIndex((w) => w > 0 && (pick -= w) < 0);
    if (i >= 0) out.push(i);
  }
  return out;
}

function buildModule(
  pool: readonly EngineItem[],
  pretestPool: readonly EngineItem[],
  section: Section,
  kind: ModuleKind,
  level: FormLevel,
  picker: Picker,
  target?: ModuleTarget
): AssembledModule {
  if (target?.lowest !== undefined) {
    const lowest = target.lowest;
    pool = pool.filter((i) => i.difficulty >= lowest);
    pretestPool = pretestPool.filter((i) => i.difficulty >= lowest);
  }
  const shape = MODULE_SHAPE[section];
  const spec = moduleSpec(section, kind);
  const inBlock = (items: readonly EngineItem[], block: BlockSpec) =>
    items.filter((i) => blockOf(spec, i) === block);
  // A block the pool cannot fill gets a lower range, so the other blocks take its slots inside their
  // own real ranges instead of one neighbour swelling (the nearest-block fallback below is the last
  // resort, when even that cannot add up).
  const available = spec.blocks.map(
    (block) =>
      new Set(
        inBlock(pool, block)
          .filter((i) => !picker.used.has(i.family))
          .map((i) => i.family)
      ).size
  );
  const lowered = spec.blocks.map((block, i) => {
    const max = Math.min(block.max, available[i]);
    const min = Math.min(block.min, max);
    return { min, max, typical: Math.max(min, Math.min(block.typical, max)) };
  });
  const fits = lowered.reduce((sum, r) => sum + r.max, 0) >= shape.size;
  const random = seededRandom(stableHash(`${picker.seed}:counts`));
  const counts = sampleCounts(fits ? lowered : spec.blocks, shape.size, random);
  const shrunk = fits
    ? spec.blocks
        .map((block, i) => ({ block: block.id, available: available[i], max: block.max }))
        .filter((b) => b.available < b.max)
        .map(({ block, available }) => ({ block, available }))
    : [];
  const trials = trialBlocks(spec, counts, shape.pretest, random);
  const mix = target?.mix ?? difficultyMix(section, kind, level);
  const need = difficultyCounts(mix, shape.size - shape.pretest);
  // Trial questions follow the module's own difficulty mix, so they blend in.
  const pretestNeed = difficultyCounts(mix, shape.pretest);

  const slots: Slot[] = [];
  const fallbacks: Fallback[] = [];
  let shortfall = 0;
  /** One question for `block` from `items`, from the nearest block when this one has none left. */
  const fromNearest = (
    items: readonly EngineItem[],
    index: number,
    wants: number[],
    type: string
  ) => {
    for (const other of nearestBlocks(spec, index)) {
      const item = pickByDifficulty(inBlock(items, other), wants, picker);
      if (item) {
        fallbacks.push({ block: spec.blocks[index].id, type, from: other.id });
        return item;
      }
    }
    return null;
  };

  // Every scored slot as a request (block, sub-type), scarce sub-types first inside a block.
  type Request = { index: number; type: string; key: number };
  const requests: Request[] = [];
  const blockItems = spec.blocks.map((block) => inBlock(pool, block));
  const blockGroups = spec.blocks.map((block, index) => {
    const groups = new Map<string, EngineItem[]>();
    for (const item of blockItems[index]) {
      const key = subType(block, item);
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return groups;
  });
  spec.blocks.forEach((block, index) => {
    const groups = blockGroups[index];
    const operational = counts[index] - trials.filter((i) => i === index).length;
    const wanted = quotas(
      subTypeShares(section, block),
      operational,
      new Set(groups.keys()),
      `${picker.seed}:${kind}:${block.id}`
    );
    // With nothing in the pool for this block, every slot is a fallback.
    if (!blockItems[index].length && operational > 0) wanted.set(block.id, operational);
    const types = [...wanted.entries()]
      .filter(([, n]) => n > 0)
      .sort((p, q) => (groups.get(p[0])?.length ?? 0) - (groups.get(q[0])?.length ?? 0))
      .flatMap(([type, n]) => Array.from({ length: n }, () => type));
    // Spread each block's requests evenly over the fill, so blocks take turns: filled one after
    // another, the first block would take the most-needed ratings and the last only what is left.
    types.forEach((type, j) => requests.push({ index, type, key: (j + 0.5) / types.length }));
  });
  requests.sort((p, q) => p.key - q.key || p.index - q.index);
  for (const { index, type } of requests) {
    const block = spec.blocks[index];
    let item = pickByDifficulty(blockGroups[index].get(type) ?? [], need, picker);
    if (!item) {
      item = pickByDifficulty(blockItems[index], need, picker);
      if (item) fallbacks.push({ block: block.id, type, from: block.id });
    }
    item ??= fromNearest(pool, index, need, type);
    if (item) slots.push({ item, pretest: false });
    else shortfall++;
  }
  // A trial question with no middle block to sit in is missing: count it and say so.
  for (let t = trials.length; t < shape.pretest; t++) {
    fallbacks.push({ block: "trial", type: "trial", from: "none" });
    shortfall++;
  }
  for (const index of trials) {
    const item =
      pickByDifficulty(inBlock(pretestPool, spec.blocks[index]), pretestNeed, picker) ??
      fromNearest(pretestPool, index, pretestNeed, "trial");
    if (item) slots.push({ item, pretest: true });
    else shortfall++;
  }
  return {
    kind,
    slots: orderModule(section, slots, picker.seed),
    shortfall,
    blockCounts: Object.fromEntries(
      spec.blocks.map((b) => [b.id, slots.filter((slot) => blockOf(spec, slot.item) === b).length])
    ),
    fallbacks,
    shrunk,
  };
}

/**
 * Question order, as measured on real exams (module-blueprint.ts): Reading and Writing goes block by
 * block in the real order, easier questions first inside each block; Math runs easiest to hardest
 * across the whole module, and at the same rating multiple choice comes before typed answers (real
 * modules hold more typed answers late: about 20% early, 40% late) and then domain order (Algebra
 * first, Geometry last). A trial question
 * sits by its own rating like any other, and never in the first or last two places; after moving a
 * trial question off an edge, the scored questions are put back in order around it.
 */
export function orderModule(section: Section, slots: readonly Slot[], seed: string): Slot[] {
  // Every module kind of a section shares one block order.
  const spec = moduleSpec(section, "module1");
  const blockRank = (s: Slot) => {
    const block = blockOf(spec, s.item);
    return block ? spec.blocks.indexOf(block) : spec.blocks.length;
  };
  const typeRank = (s: Slot) => {
    const types = blockOf(spec, s.item)?.types ?? [];
    const i = types.findIndex((t) => t.id === s.item.type);
    return i < 0 ? types.length : i;
  };
  const tie = (p: Slot, q: Slot) => seeded(seed, p.item.id) - seeded(seed, q.item.id);
  const typedRank = (s: Slot) => (s.item.format === "student-produced" ? 1 : 0);
  const compare = (p: Slot, q: Slot) =>
    spec.order === "blocks"
      ? blockRank(p) - blockRank(q) ||
        rating(p.item) - rating(q.item) ||
        typeRank(p) - typeRank(q) ||
        tie(p, q)
      : rating(p.item) - rating(q.item) ||
        typedRank(p) - typedRank(q) ||
        blockRank(p) - blockRank(q) ||
        tie(p, q);
  const ordered = [...slots].sort(compare);
  // Swap any trial question at the ends with the nearest scored one inside, in its own block when
  // the module goes block by block.
  const last = ordered.length - 1;
  for (const edge of [0, 1, last - 1, last]) {
    if (!ordered[edge]?.pretest) continue;
    const step = edge <= 1 ? 1 : -1;
    const sameBlock = (j: number) =>
      spec.order !== "blocks" || blockRank(ordered[j]) === blockRank(ordered[edge]);
    for (const strict of [true, false]) {
      let swapped = false;
      for (let j = edge <= 1 ? 2 : last - 2; j > 1 && j < last - 1; j += step) {
        if (!ordered[j].pretest && (!strict || sameBlock(j))) {
          [ordered[edge], ordered[j]] = [ordered[j], ordered[edge]];
          swapped = true;
          break;
        }
      }
      if (swapped) break;
    }
  }
  // A swap can move a scored question past another; put the scored ones back in order around the
  // trial questions, which keep their places.
  const places = ordered.flatMap((slot, i) => (slot.pretest ? [] : [i]));
  const scored = places.map((i) => ordered[i]).sort(compare);
  places.forEach((place, k) => (ordered[place] = scored[k]));
  return ordered;
}

const operationalParams = (m: AssembledModule) =>
  m.slots.filter((s) => !s.pretest).map((s) => paramsOf(s.item));

export function assembleSection(
  pool: readonly EngineItem[],
  options: {
    section: Section;
    level: FormLevel;
    seed: string;
    used?: Set<string>;
    pretestPool?: readonly EngineItem[];
    /** Per-module difficulty targets in place of the blueprint's (the placement exam uses them). */
    targets?: Partial<Record<ModuleKind, ModuleTarget>>;
  }
): SectionPanel {
  const picker: Picker = { used: options.used ?? new Set(), seed: options.seed };
  const sectionPool = pool.filter((i) => i.section === options.section);
  const pretestPool = (options.pretestPool ?? []).filter((i) => i.section === options.section);
  const build = (kind: ModuleKind) =>
    buildModule(
      sectionPool,
      pretestPool,
      options.section,
      kind,
      options.level,
      { ...picker, seed: `${options.seed}:${kind}` },
      options.targets?.[kind]
    );
  const module1 = build("module1");
  const harder = build("harder");
  const easier = build("easier");
  return {
    section: options.section,
    level: options.level,
    module1,
    easier,
    harder,
    routing: routingRule(operationalParams(module1), medianCut(options.section)),
  };
}

export type Panel = { form: number; level: FormLevel; sections: SectionPanel[] };

/**
 * Builds `count` full-length panels from the reserved exam pool, in order, so later forms never
 * reuse an earlier form's families. Levels cycle through `levels`.
 */
export function assemblePanels(
  pool: readonly EngineItem[],
  options: {
    count: number;
    levels?: readonly FormLevel[];
    seed?: string;
    exclude?: Iterable<string>;
    pretestPool?: readonly EngineItem[];
  }
): Panel[] {
  const used = new Set(options.exclude ?? []);
  const levels = options.levels ?? ["standard", "hard"];
  return Array.from({ length: options.count }, (_, i) => {
    const form = i + 1;
    const level = levels[i % levels.length];
    return {
      form,
      level,
      sections: (["reading", "math"] as const).map((section) =>
        assembleSection(pool, {
          section,
          level,
          seed: `${options.seed ?? "karman-sat"}:${form}`,
          used,
          pretestPool: options.pretestPool,
        })
      ),
    };
  });
}
