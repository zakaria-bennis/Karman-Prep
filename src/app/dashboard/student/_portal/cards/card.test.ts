// Every skill has its card, at every level a student can reach, and a card says what the level rule does.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { LEVELS } from "../skills72";
import { cardId, cardPicture, EARNED_BY, nextMetal } from "./card";

it("has a picture for every skill in every metal, and the cards' back", () => {
  const missing = [...SKILLS72.map((s) => s.id), null].flatMap((id) =>
    LEVELS.map((_, level) => cardPicture(id, level)).filter(
      (file) => !existsSync(join(process.cwd(), "public", file))
    )
  );
  expect(missing).toEqual([]);
  for (const s of SKILLS72) expect(cardId(s.name)).toBe(s.id);
});

it("says what earns the next metal, as the level rule has it", () => {
  expect(EARNED_BY).toEqual(["", "3 in a row", "4 in a row", "5 in a row", "6 in a row"]);
  expect(nextMetal(0)).toBe("Get 3 right in a row in one set for Bronze.");
  expect(nextMetal(2)).toBe("Get 5 right in a row in one set for Gold.");
  expect(nextMetal(3)).toBe("Get 6 right in a row in one set for Platinum.");
  expect(nextMetal(4)).toMatch(/Two misses in a row in the Daily 10 drop it to Gold/);
  // at risk: the next Daily 10 may not ask it, and a set saves it too
  expect(nextMetal(3, true)).toBe(
    "To keep Gold, get it right the next time it is in your Daily 10, or get 5 right in a row in one set."
  );
});
