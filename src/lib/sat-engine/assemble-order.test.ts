import { describe, expect, it } from "vitest";
import { assembleSection, type AssembledModule } from "./assemble";
import { MODULE_SHAPE } from "./blueprint";
import { blockOf, moduleSpec, type BlockSpec } from "./module-blueprint";
import type { EngineItem } from "./params";
import { syntheticPool } from "./simulate";

const RW_DOMAIN: Record<string, string> = {
  words_in_context: "craft_structure",
  text_structure_purpose: "craft_structure",
  cross_text: "craft_structure",
  central_ideas: "info_ideas",
  command_of_evidence: "info_ideas",
  inferences: "info_ideas",
  conventions: "conventions",
  transitions: "expression_ideas",
  rhetorical_synthesis: "expression_ideas",
};

/** Made-up Reading and Writing questions: `per` of every rating 1 to 7 for each of the Library skill types,
 *  except the types in `skip`, blocks capped by `cap` and types capped by `capType` (total questions). */
function rwPool(
  per: number,
  options: {
    skip?: string[];
    cap?: Record<string, number>;
    capType?: Record<string, number>;
    prefix?: string;
  } = {}
): EngineItem[] {
  const items: EngineItem[] = [];
  for (const block of moduleSpec("reading", "module1").blocks) {
    let made = 0;
    for (const type of block.types ?? []) {
      let ofType = 0;
      for (let difficulty = 1; difficulty <= 7; difficulty++)
        for (let n = 0; n < per; n++) {
          if (options.skip?.includes(type.id)) continue;
          if (made >= (options.cap?.[block.id] ?? Infinity)) continue;
          if (ofType >= (options.capType?.[type.id] ?? Infinity)) continue;
          made++;
          ofType++;
          const id = `${options.prefix ?? "rw"}-${type.id}-${difficulty}-${n}`;
          items.push({
            id,
            section: "reading",
            domainId: RW_DOMAIN[block.id],
            skillId: block.skills?.[0] ?? "rw-skill-subject-verb-agreement",
            type: type.id,
            difficulty,
            format: "multiple-choice",
            family: id,
          });
        }
    }
  }
  return items;
}

/** Trial questions for the thin-pool cases (their own families). */
const trials = rwPool(1, { prefix: "trial" });

const modules = (p: ReturnType<typeof assembleSection>) => [p.module1, p.easier, p.harder];
const blockIndex = (m: AssembledModule, item: EngineItem) => {
  const spec = moduleSpec("reading", m.kind);
  return spec.blocks.indexOf(blockOf(spec, item) as BlockSpec);
};

describe("Reading and Writing order", () => {
  const pool = rwPool(3);
  const pre = rwPool(1, { prefix: "trial" });
  const panel = assembleSection(pool, {
    section: "reading",
    level: "standard",
    seed: "order",
    pretestPool: pre,
  });

  it("goes block by block in the real order, easier to harder inside each block", () => {
    for (const m of modules(panel)) {
      expect(m.slots).toHaveLength(27);
      expect(m.shortfall).toBe(0);
      const blocks = m.slots.map((s) => blockIndex(m, s.item));
      expect(blocks.every((b) => b >= 0)).toBe(true);
      for (let i = 1; i < blocks.length; i++) {
        expect(blocks[i]).toBeGreaterThanOrEqual(blocks[i - 1]);
        if (blocks[i] === blocks[i - 1])
          expect(m.slots[i].item.difficulty).toBeGreaterThanOrEqual(m.slots[i - 1].item.difficulty);
      }
    }
  });

  it("deals each block a count inside its real range, and the slots match it", () => {
    for (const m of modules(panel)) {
      const spec = moduleSpec("reading", m.kind);
      spec.blocks.forEach((block, i) => {
        const n = m.slots.filter((s) => blockIndex(m, s.item) === i).length;
        expect(n).toBe(m.blockCounts[block.id]);
        expect(n).toBeGreaterThanOrEqual(block.min);
        expect(n).toBeLessThanOrEqual(block.max);
      });
    }
  });

  it("keeps trial questions inside the module: never in the first or last block or two places", () => {
    for (const m of modules(panel)) {
      const last = moduleSpec("reading", m.kind).blocks.length - 1;
      expect(m.slots.filter((s) => s.pretest)).toHaveLength(MODULE_SHAPE.reading.pretest);
      m.slots.forEach((s, i) => {
        if (!s.pretest) return;
        expect(i).toBeGreaterThan(1);
        expect(i).toBeLessThan(25);
        expect([0, last]).not.toContain(blockIndex(m, s.item));
      });
    }
  });

  it("varies the counts from exam to exam", () => {
    const shapes = new Set(
      Array.from({ length: 12 }, (_, form) =>
        JSON.stringify(
          assembleSection(rwPool(3), { section: "reading", level: "standard", seed: `f${form}` })
            .module1.blockCounts
        )
      )
    );
    expect(shapes.size).toBeGreaterThan(3);
  });

  it("gives a block's slots only to the types the pool has", () => {
    // Transitions with only contrast questions: no quota goes to the missing types.
    const thin = rwPool(3, {
      skip: ["rw-transitions-cause-and-sequence", "rw-transitions-adding-on"],
    });
    const m = assembleSection(thin, {
      section: "reading",
      level: "standard",
      seed: "thin",
      pretestPool: trials,
    }).module1;
    expect(m.shortfall).toBe(0);
    expect(m.fallbacks).toEqual([]);
    // Every transition slot is a contrast question; quotas only go to types the pool has.
    const transitions = m.slots.filter((s) => blockIndex(m, s.item) === 7);
    expect(transitions.length).toBe(m.blockCounts.transitions);
    expect(transitions.every((s) => s.item.type === "rw-transitions-contrast")).toBe(true);
  });

  it("lowers a thin block's count and lets the other blocks take the slots in their ranges", () => {
    const thin = rwPool(3, { cap: { rhetorical_synthesis: 1 } });
    const m = assembleSection(thin, {
      section: "reading",
      level: "standard",
      seed: "thin1",
      pretestPool: trials,
    }).module1;
    expect(m.shortfall).toBe(0);
    expect(m.blockCounts.rhetorical_synthesis).toBeLessThanOrEqual(1);
    expect(m.shrunk).toEqual([{ block: "rhetorical_synthesis", available: 1 }]);
    expect(m.fallbacks).toEqual([]);
    for (const block of moduleSpec("reading", "module1").blocks)
      expect(m.blockCounts[block.id]).toBeLessThanOrEqual(block.max);
  });

  it("falls back to the nearest block only when the ranges cannot add up, and logs each slot", () => {
    // Four blocks nearly empty: the others' maxima cannot reach 27 on their own.
    const cap = { words_in_context: 1, text_structure_purpose: 1, cross_text: 0, central_ideas: 1 };
    const m = assembleSection(rwPool(3, { cap }), {
      section: "reading",
      level: "standard",
      seed: "thin2",
      pretestPool: rwPool(1, { cap, prefix: "trial" }),
    }).module1;
    expect(m.shortfall).toBe(0);
    expect(m.slots).toHaveLength(27);
    expect(m.shrunk).toEqual([]);
    const short = Object.keys(cap) as (keyof typeof cap)[];
    expect(m.fallbacks.length).toBeGreaterThan(0);
    for (const f of m.fallbacks) {
      expect(short).toContain(f.block);
      expect(f.from).not.toBe(f.block);
    }
    // The report counts what the module ended with: each short block holds only what the pool had,
    // and the borrowed questions count in the blocks they came from, even past those blocks' maxima.
    const spec = moduleSpec("reading", "module1");
    for (const block of spec.blocks)
      expect(m.blockCounts[block.id]).toBe(
        m.slots.filter((s) => blockOf(spec, s.item) === block).length
      );
    for (const b of short) expect(m.blockCounts[b]).toBeLessThanOrEqual(cap[b] + 1);
    expect(Object.values(m.blockCounts).reduce((a, n) => a + n, 0)).toBe(27);
  });

  it("logs a fallback to another type in the same block when a type is too thin", () => {
    // one question only of the type real Rhetorical synthesis blocks lean on most, so a module that wants
    // two of them has to take the second from another type
    const top = "rw-notes-similarities-and-differences";
    const thin = rwPool(3, { capType: { [top]: 1 } });
    const modules = Array.from(
      { length: 30 },
      (_, form) =>
        assembleSection(thin, {
          section: "reading",
          level: "standard",
          seed: `rs${form}`,
          pretestPool: trials,
        }).module1
    );
    for (const m of modules) expect(m.shortfall).toBe(0);
    const rs = modules.flatMap((m) =>
      m.fallbacks.filter((f) => f.block === "rhetorical_synthesis")
    );
    expect(rs.length).toBeGreaterThan(0);
    for (const f of rs) {
      expect(f.type).toBe(top);
      expect(f.from).toBe("rhetorical_synthesis");
    }
  });
});

describe("whole exams", () => {
  const { items } = syntheticPool({ seed: 9, perSkill: 40, truthNoise: 0 });
  const build = (seed: string) =>
    (["reading", "math"] as const).map((section) =>
      assembleSection(section === "reading" ? rwPool(3) : items, {
        section,
        level: "standard",
        seed,
        used: new Set(),
        pretestPool: section === "reading" ? rwPool(1, { prefix: "trial" }) : items,
      })
    );
  const ids = (exam: ReturnType<typeof build>) =>
    exam.flatMap((panel) => modules(panel).flatMap((m) => m.slots.map((s) => s.item.id)));

  it("is the same exam for the same seed, and a different one for another seed", () => {
    expect(ids(build("exam-a"))).toEqual(ids(build("exam-a")));
    expect(ids(build("exam-b"))).not.toEqual(ids(build("exam-a")));
  });

  it("never repeats a question family inside one exam", () => {
    const families = build("exam-a").flatMap((panel) =>
      modules(panel).flatMap((m) => m.slots.map((s) => s.item.family))
    );
    expect(new Set(families).size).toBe(families.length);
  });
});

describe("Math order", () => {
  const { items } = syntheticPool({ seed: 5, perSkill: 40, truthNoise: 0 });
  const panel = assembleSection(items, {
    section: "math",
    level: "standard",
    // a seed whose three modules each draw some typed answers from the made-up pool, so the order
    // test below has something to check (assembleSection alone does not promise typed answers; the
    // real build adds them, build-twenty.ts balanceFormats)
    seed: "math-order-3",
    pretestPool: items.map((i) => ({ ...i, id: `trial-${i.id}`, family: `trial-${i.family}` })),
  });

  it("runs easiest to hardest, with each domain's count inside its real range", () => {
    for (const m of modules(panel)) {
      expect(m.slots).toHaveLength(22);
      expect(m.shortfall).toBe(0);
      const scored = m.slots.filter((s) => !s.pretest).map((s) => Math.round(s.item.difficulty));
      for (let i = 1; i < scored.length; i++)
        expect(scored[i]).toBeGreaterThanOrEqual(scored[i - 1]);
      for (const block of moduleSpec("math", m.kind).blocks) {
        const n = m.slots.filter((s) => s.item.domainId === block.id).length;
        expect(n).toBe(m.blockCounts[block.id]);
        expect(n).toBeGreaterThanOrEqual(block.min);
        expect(n).toBeLessThanOrEqual(block.max);
      }
    }
  });

  it("puts multiple choice before typed answers at the same rating", () => {
    for (const m of modules(panel)) {
      const scored = m.slots.filter((s) => !s.pretest);
      expect(scored.some((s) => s.item.format === "student-produced")).toBe(true);
      for (let i = 1; i < scored.length; i++) {
        const [a, b] = [scored[i - 1].item, scored[i].item];
        if (Math.round(a.difficulty) === Math.round(b.difficulty))
          expect(a.format === "student-produced" && b.format === "multiple-choice").toBe(false);
      }
    }
  });

  it("keeps the harder Module 2 harder than the easier one", () => {
    const mean = (m: AssembledModule) => {
      const s = m.slots.filter((x) => !x.pretest);
      return s.reduce((t, x) => t + x.item.difficulty, 0) / s.length;
    };
    expect(mean(panel.harder)).toBeGreaterThan(mean(panel.easier));
  });
});
