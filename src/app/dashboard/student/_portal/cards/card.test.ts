// Every skill has its card, at every level a student can reach, and a card says what the level rule does.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { LEVELS } from "../skills72";
import { NOT_DRAWN, cardPicture, EARNED_BY, nextMetal } from "./card";

it("has a picture for each skill in each metal, but for the ones still to draw", () => {
  const missing = SKILLS72.filter((s) =>
    LEVELS.some((_, level) => !existsSync(join(process.cwd(), "public", cardPicture(s.id, level))))
  ).map((s) => s.id);
  expect(missing.sort()).toEqual([...NOT_DRAWN].sort());
  // those show the cards' back
  LEVELS.forEach((_, level) =>
    expect(existsSync(join(process.cwd(), "public", cardPicture(null, level)))).toBe(true)
  );
});

it("says what earns the next metal, as the level rule has it", () => {
  expect(EARNED_BY).toEqual(["", "3 in a row", "4 in a row", "5 in a row", "6 in a row"]);
  expect(nextMetal(0)).toBe("Get 3 right in a row in one set for Bronze.");
  expect(nextMetal(2)).toBe("Get 5 right in a row in one set for Gold.");
  expect(nextMetal(3)).toBe("Get 6 right in a row in one set for Platinum.");
  expect(nextMetal(4)).toMatch(/Two misses in a row in the Daily 10 drop it to Gold/);
});
