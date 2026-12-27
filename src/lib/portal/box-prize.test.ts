import { describe, expect, it } from "vitest";
import { ACCESSORIES } from "@/app/dashboard/student/_portal/accessories";
import { ACCESSORY_COUNT, randomPrize } from "./box-prize";

/** A repeatable stand-in for chance (mulberry32), so a failure can be run again. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Opens boxes until none is left, and gives back what came out, in order. */
function openEvery(random: () => number): string[] {
  const owned: string[] = [];
  for (;;) {
    const id = randomPrize(owned, random);
    if (id === null) return owned;
    owned.push(id);
  }
}

describe("randomPrize", () => {
  it("counts the same things to wear as the drawings", () => {
    expect(ACCESSORIES.length).toBe(ACCESSORY_COUNT);
    ACCESSORIES.forEach((a, i) => expect(a.id).toBe(String(i)));
  });

  it("gives every thing once, never one already won, then nothing", () => {
    // every box opened until all 100 are won, fifty times over
    for (let run = 0; run < 50; run++) {
      const won = openEvery(seeded(run + 1));
      expect(won).toHaveLength(ACCESSORY_COUNT);
      expect(new Set(won).size).toBe(ACCESSORY_COUNT);
      expect(randomPrize(won, seeded(run + 1))).toBeNull();
    }
  });

  it("is chance: the first box and the box after one thing differ from student to student", () => {
    const first = new Set<string>();
    const second = new Set<string>();
    for (let run = 0; run < 200; run++) {
      const random = seeded(run + 1);
      first.add(randomPrize([], random)!);
      // one thing owned once always gave the Ski goggles (id 48)
      second.add(randomPrize(["11"], random)!);
    }
    expect(first.size).toBeGreaterThan(50);
    expect(second.size).toBeGreaterThan(50);
    expect(second.has("11")).toBe(false);
  });

  it("gives each thing left about as often as the next", () => {
    const owned = Array.from({ length: 96 }, (_, i) => String(i));
    const seen = new Map<string, number>();
    const random = seeded(7);
    for (let i = 0; i < 4000; i++) {
      const id = randomPrize(owned, random)!;
      seen.set(id, (seen.get(id) ?? 0) + 1);
    }
    expect([...seen.keys()].sort()).toEqual(["96", "97", "98", "99"]);
    for (const n of seen.values()) expect(n).toBeGreaterThan(850);
  });

  it("gives the last thing left, whatever chance says", () => {
    const owned = Array.from({ length: 99 }, (_, i) => String(i === 42 ? 99 : i));
    expect(randomPrize(owned, () => 0)).toBe("42");
    expect(randomPrize(owned, () => 0.999999)).toBe("42");
    // a `random` that breaks its promise still gives a thing not yet won
    expect(randomPrize(owned, () => 1)).toBe("42");
    expect(randomPrize([], () => -1)).toBe("0");
    expect(randomPrize([], () => 1)).toBe("99");
  });

  it("is not thrown by things the student holds that are no longer drawn", () => {
    expect(randomPrize(["old-hat", "11"], () => 0)).toBe("0");
  });
});
