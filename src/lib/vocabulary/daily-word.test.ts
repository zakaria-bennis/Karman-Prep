import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { keyboardFeedback, parseAcceptedGuesses, scoreGuess } from "./daily-word";

describe("daily word rules", () => {
  it("parses the attributed guess-list format and rejects malformed spellings", () => {
    expect(
      parseAcceptedGuesses(
        "# Copyright 2000-2026 by Kevin Atkinson\n# See /vocabulary/NOTICE.txt\nlevel,lever\n",
        5
      )
    ).toEqual(new Set(["LEVEL", "LEVER"]));
    expect(() =>
      parseAcceptedGuesses("# Copyright 2000-2026 by Kevin Atkinson\nlevel,le-\n", 5)
    ).toThrow("Invalid accepted-guess list");
  });

  it("scores duplicate letters only as often as the answer contains them", () => {
    expect(scoreGuess("AAAAC", "AABBA")).toEqual([
      "correct",
      "correct",
      "present",
      "absent",
      "absent",
    ]);
    expect(scoreGuess("EERIE", "LEVEL")).toEqual([
      "present",
      "correct",
      "absent",
      "absent",
      "absent",
    ]);
    expect(
      scoreGuess("RRRRRRRRRRR", "CORROBORATE").filter((result) => result !== "absent")
    ).toHaveLength(3);
  });

  it("keeps the strongest keyboard feedback for repeated letters", () => {
    expect(keyboardFeedback(["EERIE"], "LEVEL").get("E")).toBe("correct");
  });
});

describe("the accepted guess lists", () => {
  it("are whole, carry their notice, and take each answer word build-guess-lists.mjs adds", () => {
    const answers = ["verified", "starter"].flatMap(
      (kind) =>
        JSON.parse(readFileSync(`src/data/vocabulary/${kind}-daily-words.json`, "utf8")) as {
          word: string;
        }[]
    );
    expect(answers).toHaveLength(85);
    for (const { word } of answers) {
      const list = readFileSync(`public/vocabulary/guesses-${word.length}.txt`, "utf8");
      expect(parseAcceptedGuesses(list, word.length).has(word), word).toBe(true);
    }
    let totalAccepted = 0;
    for (let length = 5; length <= 15; length++) {
      const list = readFileSync(`public/vocabulary/guesses-${length}.txt`, "utf8");
      expect(list).toMatch(/^# Copyright 2000-2026 by Kevin Atkinson\n/);
      const words = parseAcceptedGuesses(list, length);
      expect(words.size).toBeGreaterThan(1500);
      totalAccepted += words.size;
    }
    expect(totalAccepted).toBe(120327);
    const notice = readFileSync("public/vocabulary/NOTICE.txt", "utf8");
    expect(notice).toContain("Permission to use, copy, modify, distribute, and sell");
    expect(notice).toContain("fa1f9a1382df724be887d3a5d2d743095e6f33fc0949ebb22415c1554bb42fa7");
    expect(
      createHash("sha256")
        .update(notice.slice(notice.indexOf("Copyright 2000-2026")))
        .digest("hex")
    ).toBe("090575a131b4260926c7a6b30a90aca0f5db5fbb5c46778e0c5855227bf6ebc3");
    expect(
      parseAcceptedGuesses(readFileSync("public/vocabulary/guesses-15.txt", "utf8"), 15).has(
        "STRAIGHTFORWARD"
      )
    ).toBe(true);
  });
});
