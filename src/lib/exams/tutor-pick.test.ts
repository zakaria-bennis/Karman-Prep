import { describe, expect, it } from "vitest";
import { examOrder, formOfShown as E, PLACEMENT_FORM } from "./placement";
import { examsOnPlan } from "./plan-exams";
import { cannotAssign, nextExam, tutorPick } from "./tutor-pick";

const FORMS = examOrder([PLACEMENT_FORM, ...Array.from({ length: 20 }, (_, i) => i + 1)]);
const row = (shown: number | null, created_at: string) => ({
  exam_form: shown === null ? null : E(shown),
  created_at,
});

describe("the exam a tutor chose", () => {
  it("is the newest open choice", () => {
    expect(tutorPick([row(17, "2026-12-01"), row(9, "2026-12-05")], FORMS, [])).toBe(E(9));
  });

  it("skips an exam the student already started, and one that does not exist", () => {
    expect(tutorPick([row(17, "2026-12-05")], FORMS, [E(17)])).toBeNull();
    expect(tutorPick([{ exam_form: 55, created_at: "2026-12-05" }], FORMS, [])).toBeNull();
    expect(tutorPick([row(null, "2026-12-05")], FORMS, [])).toBeNull();
  });

  it("is never the placement exam", () => {
    expect(
      tutorPick([{ exam_form: PLACEMENT_FORM, created_at: "2026-12-05" }], FORMS, [])
    ).toBeNull();
  });
});

describe("the student's next exam", () => {
  it("follows the usual order with no choice", () => {
    expect(nextExam(FORMS, [PLACEMENT_FORM, E(1)], null)).toBe(E(2));
  });

  it("is the tutor's choice when there is one", () => {
    expect(nextExam(FORMS, [PLACEMENT_FORM, E(1)], E(17))).toBe(E(17));
  });

  it("keeps the placement exam first, whatever the tutor chose", () => {
    expect(nextExam(FORMS, [], E(17))).toBe(PLACEMENT_FORM);
  });

  it("is nothing once every exam is taken", () => {
    expect(nextExam(FORMS, FORMS, null)).toBeNull();
  });
});

describe("whether a tutor may assign an exam", () => {
  const all = examsOnPlan(FORMS, null);
  const five = examsOnPlan(FORMS, 5);

  it("allows any of the twenty the student has not started", () => {
    expect(cannotAssign({ form: E(17), forms: FORMS, started: [], onPlan: all })).toBeNull();
  });

  it("refuses one already started, the placement exam, and one that does not exist", () => {
    expect(cannotAssign({ form: E(3), forms: FORMS, started: [E(3)], onPlan: all })).toBe("taken");
    expect(cannotAssign({ form: PLACEMENT_FORM, forms: FORMS, started: [], onPlan: all })).toBe(
      "missing"
    );
    expect(cannotAssign({ form: 55, forms: FORMS, started: [], onPlan: all })).toBe("missing");
  });

  it("refuses an exam beyond the student's plan", () => {
    expect(cannotAssign({ form: E(5), forms: FORMS, started: [], onPlan: five })).toBeNull();
    expect(cannotAssign({ form: E(6), forms: FORMS, started: [], onPlan: five })).toBe("plan");
  });
});
