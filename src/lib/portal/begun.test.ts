import { describe, expect, it } from "vitest";
import { begunOf, type OpenRunRow } from "./begun";

const TODAY = "2026-12-23";
const answers = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ question_id: `q${i}`, answer: "A" as string | null }));
const row = (over: Partial<OpenRunRow>): OpenRunRow => ({
  kind: "practice-set",
  scope: "set72:m-percentages",
  size: 8,
  sections: [{ questionIds: [] }],
  quiz_run_responses: answers(3),
  quiz_run_picks: [],
  ...over,
});

/** A mistake set: its answers are kept apart until it is handed in. */
const SET: Partial<OpenRunRow> = {
  scope: "review:log",
  mode: "review",
  grading: "end",
  size: null,
  sections: [{ questionIds: answers(10).map((a) => a.question_id) }],
  quiz_run_responses: [],
};

describe("begunOf", () => {
  it("still has a mistake set with every answer in, until it is handed in", () => {
    const open = begunOf([row({ ...SET, quiz_run_picks: answers(10) })], TODAY);
    expect(open).toEqual({ "review:log": { answered: 10, total: 10, finishes: true } });
    const graded = { quiz_run_picks: answers(10), quiz_run_responses: answers(10) };
    expect(begunOf([row({ ...SET, ...graded })], TODAY)).toEqual({});
  });

  it("never takes a review that says right or wrong as it goes for the mistake set", () => {
    const picked = row({ scope: "review:log", mode: "review", grading: "instant" });
    expect(begunOf([picked], TODAY)).toEqual({});
    expect(begunOf([picked, row({ ...SET, quiz_run_picks: answers(4) })], TODAY)).toEqual({
      "review:log": { answered: 4, total: 10, finishes: true },
    });
  });

  it("says how far a set, a review and today's Daily 10 got", () => {
    const ten = { size: null, sections: [{ questionIds: answers(10).map((a) => a.question_id) }] };
    expect(
      begunOf(
        [
          row({}),
          row({ ...SET, ...ten, quiz_run_picks: answers(2) }),
          row({ kind: "daily-ten", scope: TODAY, ...ten, quiz_run_responses: answers(4) }),
        ],
        TODAY
      )
    ).toEqual({
      "set:m-percentages": { answered: 3, total: 8 },
      "review:log": { answered: 2, total: 10, finishes: true },
      daily: { answered: 4, total: 10, finishes: true },
    });
  });

  it("says how far a Domain quiz got", () => {
    expect(begunOf([row({ kind: "domain-quiz", scope: "algebra", size: 12 })], TODAY)).toEqual({
      "domain:algebra": { answered: 3, total: 12 },
    });
  });

  it("knows a set that a wider plan began: it can be finished when the plan's questions run out", () => {
    const set = (practiceSet: boolean) => begunOf([row({ mode: "set", practiceSet })], TODAY);
    expect(set(false)["set:m-percentages"]).toEqual({ answered: 3, total: 8, finishes: true });
    expect(set(true)["set:m-percentages"]).toEqual({ answered: 3, total: 8 });
  });

  it("leaves out what the student did not begin: made ready ahead, set aside, another day's", () => {
    expect(
      begunOf(
        [
          row({ quiz_run_responses: [] }),
          row({ scope: "abandoned:set72:m-circles" }),
          row({ scope: "endless:section:Math" }),
          row({ kind: "daily-ten", scope: "2026-12-22" }),
        ],
        TODAY
      )
    ).toEqual({});
  });

  it("reads the newest open run of a kind, the one Start opens", () => {
    expect(begunOf([row({ quiz_run_responses: [] }), row({})], TODAY)).toEqual({});
  });

  it("counts a level check's part handed in and the part still being worked, each question once", () => {
    const part = (n: number) => ({ questionIds: answers(n).map((a) => a.question_id) });
    expect(
      begunOf(
        [
          row({
            kind: "diagnostic",
            scope: null,
            size: null,
            sections: [part(12), part(10)],
            quiz_run_responses: answers(12),
            quiz_run_picks: [
              ...answers(12),
              { question_id: "x1", answer: "B" },
              { question_id: "x2", answer: null },
            ],
          }),
        ],
        TODAY
      )
    ).toEqual({ "level-check": { answered: 13, total: 22 } });
  });

  it("tells of a level check made ready and never begun, until there is a score", () => {
    const ready = row({
      kind: "diagnostic",
      scope: null,
      size: null,
      sections: [{ questionIds: answers(22).map((a) => a.question_id) }],
      quiz_run_responses: [],
    });
    expect(begunOf([ready], TODAY, true)).toEqual({ "level-check": { answered: 0, total: 22 } });
    expect(begunOf([ready], TODAY)).toEqual({});
  });

  it("offers the level check to who never came to the end of the questions, where it is made ready", () => {
    expect(begunOf([], TODAY, true)).toEqual({ "level-check": { answered: 0, total: 22 } });
    expect(begunOf([], TODAY)).toEqual({});
  });

  it("finds what was begun on a skill that has ended under the one that carries on for it", () => {
    const begun = { answered: 3, total: 8 };
    expect(
      begunOf([row({ scope: "set72:m-radians" }), row({ scope: "review:m-radians" })], TODAY)
    ).toEqual({ "set:m-circles": begun, "review:m-circles": begun });
  });
});
