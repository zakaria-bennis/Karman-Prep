// A sampled read of public.catalog_pool_rows is a fair sample: it starts where the caller's random
// p_from says, reads the lowest ids only when the skill runs out above it, and ranks by place in that
// window, never by id. Before 20261204020000_catalog_pool_rows_sample.sql the lowest ids of every skill
// won whatever the start, so every caller with no student got the same questions every time. Run on the
// function's port (src/test/memory-pool-rows.ts); catalog-pool-rows.pg.test.ts holds the SQL to it.
import { describe, expect, it } from "vitest";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { clusterLabelsForDomain, type SATDomain } from "@/lib/question-bank/taxonomy";
import { memoryBank } from "@/test/memory-bank";
import { memoryPoolRows } from "@/test/memory-pool-rows";

type Row = Record<string, unknown>;

const bank = memoryBank({
  perSkill: 120,
  generatedPerSkill: 0,
  evidenceKb: 0,
}) as unknown as Record<string, Row[]>;
const run = memoryPoolRows(() => bank);
const catalog = CATALOG_SKILLS.map((skill) => ({
  id: skill.id,
  subject: skill.subject,
  domain: skill.domainId,
  clusters: clusterLabelsForDomain(skill.domainId as SATDomain),
}));
const MATH = CATALOG_SKILLS.find((skill) => skill.subject === "math")!;
const PER = 6;
const SCAN = 18;

/** Eight starts spread over the uuid range. */
const STARTS = Array.from(
  { length: 8 },
  (_, k) =>
    `${(k * 0x1fffffff + 0x0a000000).toString(16).padStart(8, "0")}-0000-4000-8000-000000000000`
);

function sample(group: { id: string; kind: "tag72" | "catalog" }, from: string) {
  const rows = run({
    p_catalog: catalog,
    p_groups: [group],
    p_per_group: PER,
    p_scan: SCAN,
    p_from: from,
    p_single_key: true,
  }) as Row[];
  return rows.map((r) => (r.question as Row).id as string).sort();
}

/** The group's questions in id order (every one of the bank's is admitted). */
function idsOf(group: { id: string; kind: "tag72" | "catalog" }) {
  const ids =
    group.kind === "tag72"
      ? bank.question_skills72.filter((s) => s.skill_id === group.id).map((s) => s.question_id)
      : bank.answer_key_entries
          .filter(
            (k) =>
              ((k.raw_model_response as Row).approved_tags as Row | undefined)?.catalog_skill_id ===
              group.id
          )
          .map((k) => k.question_id);
  return (ids as string[]).sort();
}

/** The skill with the most questions filed under it. */
const tag72 = (() => {
  const filed = new Map<string, number>();
  for (const s of bank.question_skills72)
    filed.set(s.skill_id as string, (filed.get(s.skill_id as string) ?? 0) + 1);
  return [...filed].sort((a, b) => b[1] - a[1])[0][0];
})();

describe.each([
  ["a catalog skill", { id: MATH.id, kind: "catalog" as const }],
  ["a Library skill", { id: tag72, kind: "tag72" as const }],
])("a sampled read of %s", (_name, group) => {
  const all = idsOf(group);

  it("has enough questions for the test to mean something", () => {
    expect(all.length).toBeGreaterThan(SCAN * 2);
  });

  it("differs with the start, and is not the lowest ids every time", () => {
    const samples = STARTS.map((from) => sample(group, from));
    for (const s of samples) expect(s).toHaveLength(PER);
    expect(new Set(samples.map((s) => s.join())).size).toBeGreaterThanOrEqual(STARTS.length - 1);
    const lowest = all.slice(0, SCAN);
    expect(samples.filter((s) => s.every((id) => lowest.includes(id))).length).toBeLessThanOrEqual(
      1
    );
  });

  it("reads from the start, and the lowest ids only when the skill runs out above it", () => {
    for (const from of STARTS) {
      const above = all.filter((id) => id >= from);
      const window = [...above, ...all.filter((id) => id < from)].slice(0, SCAN);
      const got = sample(group, from);
      for (const id of got) expect(window).toContain(id);
      if (above.length >= SCAN) for (const id of got) expect(id >= from).toBe(true);
    }
  });

  it("wraps round past the last question", () => {
    const got = sample(group, "ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(got).toHaveLength(PER);
    for (const id of got) expect(all.slice(0, SCAN)).toContain(id);
  });
});
