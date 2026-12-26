import { describe, expect, it } from "vitest";
import { standingOf } from "@/lib/play/mastery";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { levelFromAnswers } from "@/lib/student/levels";
import { SKILLS72 } from "./ids72";
import { level72, tried72 } from "./level72";

const NOW = Date.parse("2026-12-25T18:00:00Z");
const skill = SKILLS72.find((s) => (BRIDGE[s.name] ?? []).length > 0)!;
const sub = BRIDGE[skill.name][0];

/** Where the skill stands after these answers ("1" right, "0" wrong), one a minute, with no level saved. */
const after = (pattern: string) => {
  const answers = [...pattern].map((c, i) => ({
    correct: c === "1",
    at: new Date(NOW - (pattern.length - i) * 60_000).toISOString(),
  }));
  const subs = new Map([[sub, levelFromAnswers(answers, NOW)]]);
  return standingOf({
    level: level72(skill.id, new Map(), subs),
    tried: tried72(skill.id, new Map(), subs),
  });
};

describe("Bronze is earned (founder, 2026-12-25)", () => {
  it("1 of 8 right is In progress", () => expect(after("00010000")).toBe("In progress"));
  it("3 right in a row is Bronze", () => expect(after("111")).toBe("Bronze"));
  it("a miss first and then 3 in a row is Bronze", () => expect(after("0111")).toBe("Bronze"));
  it("no answers is Not started", () => expect(after("")).toBe("Not started"));
});
