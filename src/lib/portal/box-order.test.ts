import { describe, expect, it } from "vitest";
import { ACCESSORIES } from "@/app/dashboard/student/_portal/accessories";
import { ACCESSORY_COUNT, boxOrder, boxSeedOf, nextPrize } from "./box-order";

/** Opens boxes until none is left, and says what came out, in order. */
function openAll(seed: number, start: string[] = []): string[] {
  const owned = [...start];
  for (;;) {
    const id = nextPrize(owned, seed);
    if (id === null) return owned;
    expect(owned).not.toContain(id);
    owned.push(id);
  }
}

describe("nextPrize", () => {
  it("counts the same things to wear as the drawings", () => {
    expect(ACCESSORIES.length).toBe(ACCESSORY_COUNT);
    ACCESSORIES.forEach((a, i) => expect(a.id).toBe(String(i)));
  });

  it("gives every thing once, whatever the seed, and then nothing", () => {
    const every = ACCESSORIES.map((a) => a.id).sort();
    for (const seed of [0, 1, 7, 2 ** 32 - 1, boxSeedOf("user_a"), boxSeedOf("user_b")]) {
      const won = openAll(seed);
      expect(won).toHaveLength(ACCESSORY_COUNT);
      expect([...won].sort()).toEqual(every);
      expect(nextPrize(won, seed)).toBeNull();
    }
  });

  it("gives each student an order of their own", () => {
    const a = boxOrder(boxSeedOf("user_2abcStudentOne"));
    const b = boxOrder(boxSeedOf("user_2abcStudentTwo"));
    expect(a).not.toEqual(b);
    // not the one fixed order every student once had, nor simply 0, 1, 2 and so on
    expect(a).not.toEqual(
      Array.from({ length: ACCESSORY_COUNT }, (_, n) => String((n * 37 + 11) % 100))
    );
    expect(a).not.toEqual(ACCESSORIES.map((x) => x.id));
  });

  it("does not start every student on the same thing", () => {
    const firsts = new Set(
      Array.from({ length: 40 }, (_, i) => nextPrize([], boxSeedOf(`user_${i}`)))
    );
    expect(firsts.size).toBeGreaterThan(20);
  });

  it("is the same every time for the same student, so the page and the server agree", () => {
    const seed = boxSeedOf("user_same");
    expect(boxSeedOf("user_same")).toBe(seed);
    expect(boxOrder(seed)).toEqual(boxOrder(seed));
    expect(nextPrize(["3", "40"], seed)).toBe(nextPrize(["40", "3"], seed));
  });

  it("never repeats for a student who already won things in the old order", () => {
    const old = ["11", "48", "85", "22"];
    const won = openAll(boxSeedOf("user_old"), old);
    expect(won).toHaveLength(ACCESSORY_COUNT);
    expect(new Set(won).size).toBe(ACCESSORY_COUNT);
  });
});
