import { describe, expect, it } from "vitest";
import type { AssembledModule } from "@/lib/sat-engine/assemble";
import { MODULE_SHAPE, skillShares } from "@/lib/sat-engine/blueprint";
import { blockOf, moduleSpec } from "@/lib/sat-engine/module-blueprint";
import type { EngineItem, Section } from "@/lib/sat-engine/params";
import { assemblePlacementSection } from "./placement-assemble";

/** Made-up questions: `perLevel` of each rating 4 to 7 for every skill, except `only4` skills. */
function pool(perLevel: number, only4: readonly string[] = []): EngineItem[] {
  const items: EngineItem[] = [];
  for (const section of ["reading", "math"] as const)
    for (const [skillId, { domain }] of skillShares(section))
      for (const difficulty of only4.includes(skillId) ? [4] : [4, 5, 6, 7])
        for (let n = 0; n < perLevel; n++) {
          const id = `${skillId}-${difficulty}-${n}`;
          items.push({
            id,
            section,
            domainId: domain,
            skillId,
            difficulty,
            format: "multiple-choice",
            family: id,
          });
        }
  return items;
}

const scored = (m: AssembledModule) => m.slots.filter((s) => !s.pretest);
const mean = (m: AssembledModule) =>
  scored(m).reduce((sum, s) => sum + s.item.difficulty, 0) / scored(m).length;
const ratings = (m: AssembledModule) => m.slots.map((s) => s.item.difficulty);

describe.each(["reading", "math"] as const)("placement %s", (section: Section) => {
  const panel = assemblePlacementSection(pool(12), section, "test", new Set());
  const modules = [panel.module1, panel.easier, panel.harder];

  it("puts the harder Module 2 one level above the easier one", () => {
    expect(mean(panel.harder) - mean(panel.easier)).toBeGreaterThanOrEqual(0.9);
    expect(mean(panel.easier)).toBeCloseTo(5.4, 1);
    expect(mean(panel.harder)).toBeCloseTo(6.4, 1);
  });

  it("sets Module 1 between the two", () => {
    expect(mean(panel.module1)).toBeGreaterThan(mean(panel.easier));
    expect(mean(panel.module1)).toBeLessThan(mean(panel.harder));
  });

  it("uses no level 4 when every skill has enough rated 5 to 7", () => {
    for (const m of modules) expect(ratings(m)).not.toContain(4);
    expect(Math.min(...ratings(panel.harder))).toBeGreaterThanOrEqual(6);
  });

  it("keeps the real exam's sizes, trial questions and block counts", () => {
    const shape = MODULE_SHAPE[section];
    for (const m of modules) {
      expect(m.slots).toHaveLength(shape.size);
      expect(m.slots.filter((s) => s.pretest)).toHaveLength(shape.pretest);
      expect(m.shortfall).toBe(0);
      const spec = moduleSpec(section, m.kind);
      for (const block of spec.blocks) {
        const n = m.slots.filter((s) => blockOf(spec, s.item) === block).length;
        expect(n).toBe(m.blockCounts[block.id]);
        expect(n).toBeGreaterThanOrEqual(block.min);
        expect(n).toBeLessThanOrEqual(block.max);
      }
    }
  });

  it("never uses a question twice", () => {
    const ids = modules.flatMap((m) => m.slots.map((s) => s.item.family));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("placement level 4 fallback", () => {
  // A Reading skill with nothing rated above 4, as Rhetorical synthesis is in the bank today.
  const [thin] = [...skillShares("reading")]
    .filter(([, v]) => v.domain === "expression_ideas")
    .sort((p, q) => q[1].share - p[1].share)
    .map(([id]) => id);
  const panel = assemblePlacementSection(pool(12, [thin]), "reading", "test", new Set());

  it("lets Module 1 and the easier Module 2 take a 4 to keep the skill", () => {
    const fours = [panel.module1, panel.easier].flatMap((m) =>
      m.slots.filter((s) => s.item.difficulty === 4)
    );
    expect(fours.length).toBeGreaterThan(0);
    expect(fours.every((s) => s.item.skillId === thin)).toBe(true);
  });

  it("never puts a question below 5 in the harder Module 2", () => {
    expect(Math.min(...ratings(panel.harder))).toBeGreaterThanOrEqual(5);
    expect(mean(panel.harder) - mean(panel.easier)).toBeGreaterThanOrEqual(0.9);
  });
});
