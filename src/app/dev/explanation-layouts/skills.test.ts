// One made-up question for each of the 72 skills (skills/<id>.json), each explained the way its skill is
// taught. They are what a new explanation is measured against, so each has to pass every rule itself.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { explanationProblems } from "@/lib/explanations/check";
import { explanationView } from "@/lib/explanations/explain";
import { SKILLS72 } from "@/lib/skills/ids72";
import { sampleQuestion, sampleReview, type LayoutSample } from "./sample";

const read = (id: string) =>
  JSON.parse(readFileSync(path.join(__dirname, "skills", `${id}.json`), "utf8")) as LayoutSample;

describe.each(SKILLS72.map((s) => s.id))("%s", (id) => {
  const s = read(id);
  const q = sampleQuestion(id, s);

  it("passes every rule an explanation is held to", () => {
    expect(explanationProblems(q, s.correct, s.parts)).toEqual([]);
  });

  it("answers every wrong choice for the student who picked it", () => {
    const view = explanationView(q, sampleReview(s, { parts: true, right: false }), id)!;
    const wrong = s.choices.length
      ? ["A", "B", "C", "D"].filter((letter) => letter !== s.correct)
      : [s.picked];
    for (const answer of wrong) expect(view.missed[answer]).toBeTruthy();
    expect(view.missed[s.correct]).toBeUndefined();
  });
});
