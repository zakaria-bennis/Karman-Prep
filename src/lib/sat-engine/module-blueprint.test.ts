import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { MODULE_SHAPE } from "./blueprint";
import {
  MODULE_BLUEPRINT,
  blockOf,
  moduleSpec,
  sampleCounts,
  seededRandom,
} from "./module-blueprint";

const KINDS = ["module1", "easier", "harder"] as const;
const SECTIONS = ["reading", "math"] as const;

describe("module blueprint", () => {
  it.each(SECTIONS)(
    "%s: every module's ranges can reach its size, and typical adds up to it",
    (section) => {
      for (const kind of KINDS) {
        const { blocks } = MODULE_BLUEPRINT[section][kind];
        const size = MODULE_SHAPE[section].size;
        for (const b of blocks) {
          expect(b.min).toBeLessThanOrEqual(b.typical);
          expect(b.typical).toBeLessThanOrEqual(b.max);
          expect(b.min).toBeGreaterThanOrEqual(0);
        }
        expect(blocks.reduce((s, b) => s + b.typical, 0)).toBe(size);
        expect(blocks.reduce((s, b) => s + b.min, 0)).toBeLessThanOrEqual(size);
        expect(blocks.reduce((s, b) => s + b.max, 0)).toBeGreaterThanOrEqual(size);
      }
    }
  );

  it("names only real Reading and Writing skills among the 72, each in one block", () => {
    const rw = new Set(
      SKILLS72.filter((s) => s.section === "Reading and Writing").map((s) => s.id)
    );
    const seen = new Set<string>();
    for (const block of moduleSpec("reading", "module1").blocks) {
      const types = block.types ?? [];
      expect(types.reduce((s, t) => s + t.share, 0)).toBeCloseTo(1, 2);
      for (const t of types) {
        expect(rw.has(t.id)).toBe(true);
        expect(seen.has(t.id)).toBe(false);
        seen.add(t.id);
      }
    }
    // Every Reading and Writing skill among the 72 has a block.
    expect(seen).toEqual(rw);
  });

  it("keeps the same block order in every module kind of a section", () => {
    for (const section of SECTIONS) {
      const ids = KINDS.map((k) =>
        moduleSpec(section, k)
          .blocks.map((b) => b.id)
          .join(",")
      );
      expect(new Set(ids).size).toBe(1);
    }
  });

  it("places a question by its 72-skill tag before its catalog skill", () => {
    const spec = moduleSpec("reading", "module1");
    const item = {
      id: "q-1",
      section: "reading" as const,
      domainId: "info_ideas",
      skillId: "rw-skill-inferences",
      difficulty: 3,
      format: "multiple-choice" as const,
      family: "q-1",
    };
    expect(blockOf(spec, item)?.id).toBe("inferences");
    expect(blockOf(spec, { ...item, type: "rw-key-details" })?.id).toBe("central_ideas");
    expect(
      blockOf(spec, {
        ...item,
        skillId: "rw-skill-subject-verb-agreement",
        domainId: "conventions",
      })?.id
    ).toBe("conventions");
  });
});

describe("sampleCounts", () => {
  it("always lands inside every range and adds up to the module size", () => {
    for (const section of SECTIONS)
      for (const kind of KINDS) {
        const { blocks } = moduleSpec(section, kind);
        for (let seed = 1; seed <= 300; seed++) {
          const counts = sampleCounts(blocks, MODULE_SHAPE[section].size, seededRandom(seed));
          expect(counts.reduce((s, x) => s + x, 0)).toBe(MODULE_SHAPE[section].size);
          counts.forEach((n, i) => {
            expect(n).toBeGreaterThanOrEqual(blocks[i].min);
            expect(n).toBeLessThanOrEqual(blocks[i].max);
          });
        }
      }
  });

  it("varies from module to module, with the typical count the most common", () => {
    const { blocks } = moduleSpec("reading", "module1");
    const runs = Array.from({ length: 400 }, (_, seed) =>
      sampleCounts(blocks, 27, seededRandom(seed + 1))
    );
    expect(new Set(runs.map((r) => r.join(","))).size).toBeGreaterThan(20);
    blocks.forEach((block, i) => {
      if (block.min === block.max) return;
      const tally = new Map<number, number>();
      for (const r of runs) tally.set(r[i], (tally.get(r[i]) ?? 0) + 1);
      const top = [...tally.entries()].sort((p, q) => q[1] - p[1])[0][0];
      expect(top).toBe(block.typical);
    });
  });

  it("is the same for the same seed", () => {
    const { blocks } = moduleSpec("math", "harder");
    expect(sampleCounts(blocks, 22, seededRandom(7))).toEqual(
      sampleCounts(blocks, 22, seededRandom(7))
    );
  });

  it("refuses ranges that cannot reach the total", () => {
    expect(() => sampleCounts([{ min: 1, typical: 1, max: 2 }], 5, seededRandom(1))).toThrow();
  });
});
