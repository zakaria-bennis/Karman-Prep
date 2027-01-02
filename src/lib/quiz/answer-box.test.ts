import { describe, expect, it } from "vitest";
import {
  answerLimit,
  cleanAnswer,
  closeNote,
  gradedNote,
  isCutPiece,
  standingNote,
  typeAnswer,
  unreadyNote,
  type Typed,
} from "./answer-box";

/** Typed key by key, as a student does. */
const keys = (text: string) => {
  let box: Typed = { value: "", rest: "", note: null };
  for (const key of text) box = typeAnswer(box, box.value + key);
  return box;
};

describe("the typed-answer box takes what the SAT box takes", () => {
  it("keeps 5 characters for a positive answer", () => {
    expect(cleanAnswer("123456")).toBe("12345");
    expect(cleanAnswer(".66667")).toBe(".6666");
    expect(cleanAnswer("17/125")).toBe("17/12");
    expect(answerLimit("12")).toBe(5);
  });

  it("keeps 6 characters when the answer starts with a minus, however the minus was typed", () => {
    expect(cleanAnswer("-123456")).toBe("-12345");
    for (const minus of ["-", "−", "–", "—"]) expect(keys(`${minus}3/4`).value).toBe("-3/4");
    expect(answerLimit("-1")).toBe(6);
  });

  it("drops anything that is not part of a number", () => {
    expect(cleanAnswer("x = 4 cm")).toBe("4");
    expect(cleanAnswer("1,000")).toBe("1000");
    expect(cleanAnswer("3 / 4")).toBe("3/4");
  });
});

describe("the box never cuts in silence", () => {
  it("offers the place of the first zero when a small decimal does not fit", () => {
    expect(keys("0.0375")).toMatchObject({
      value: "0.037",
      note: "Only 5 characters fit. Leave off the first zero: .0375",
    });
    expect(keys("-0.0625").note).toBe("Only 6 characters fit. Leave off the first zero: -.0625");
    // keys pressed after it are still read as part of the same decimal
    expect(keys("0.029411").note).toBe("Only 5 characters fit. Leave off the first zero: .0294");
    expect(keys(".0375").note).toBeNull();
  });

  it("is calm about a decimal that is only long", () => {
    expect(keys(".73684").note).toBe("A long decimal can stop here.");
    expect(keys("0.7368")).toMatchObject({
      value: "0.736",
      note: "A long decimal can stop here. Without the first zero, one more digit fits: .7368",
    });
  });

  it("asks for a decimal when a fraction does not fit", () => {
    expect(keys("125/16").note).toBe("That fraction does not fit. Enter it as a decimal.");
    expect(isCutPiece(keys("125/16"))).toBe(true);
    expect(isCutPiece(keys("13554/200"))).toBe(true);
    expect(isCutPiece(keys("0.0003"))).toBe(true);
    expect(isCutPiece(keys("0.7368"))).toBe(false);
  });

  it("keeps a mixed number as it was typed and says how to enter it", () => {
    expect(keys("3 1/2")).toMatchObject({ value: "3 1/2", note: "Enter 3 1/2 as 7/2 or 3.5." });
    expect(standingNote("-2 1/3")).toBe("Enter -2 1/3 as -7/3 or -2.333.");
    expect(unreadyNote("3 1/2")).toBe("Enter 3 1/2 as 7/2 or 3.5.");
    expect(unreadyNote("7/")).toBe("This is not a number yet. Finish it, then submit.");
    expect(unreadyNote("7/2")).toBeNull();
    expect(unreadyNote("5 ")).toBeNull();
  });

  it("speaks up about a comma for as long as the number grows, and stops when it is changed", () => {
    const typed = keys("3,5");
    expect(typed).toMatchObject({
      value: "35",
      note: "Leave out commas. A decimal needs a point.",
    });
    expect(typeAnswer(typed, "3").note).toBeNull();
    expect(keys("3π").note).toBe("Enter only a number, a fraction or a decimal.");
  });
});

describe("what is said once an answer is sent", () => {
  it("asks for more digits, or for the place of the first zero", () => {
    expect(closeNote("0.74")).toBe("Close. The SAT wants more digits: fill the box.");
    expect(closeNote("0.037")).toBe(
      "Close. The SAT wants one more digit: leave off the first zero."
    );
    expect(closeNote("31/2")).toBe(
      "Close. 31/2 reads as 31 over 2. Enter a mixed number as one fraction or as a decimal."
    );
  });

  it("tells a rounding slip from a wrong answer in the review", () => {
    expect(gradedNote("0.74", "14/19", false)).toBe(
      "Your math was right. Only the rounding cost the point: enter .7368, 0.737 or 14/19."
    );
    expect(gradedNote(".737", "14/19", true)).toBe(
      "Counted. On the SAT, fill the box: .7368 or 0.737"
    );
    expect(gradedNote("31/2", "3.5", false)).toBe(
      "Your math was right. The SAT takes 3.5 or 7/2, not 31/2."
    );
    // 13 feet 3 inches is not 13.3 feet: nothing is said of the math
    expect(gradedNote("13.3", "13.25", false)).toBe(
      "Close, but this answer has to be exact: enter 13.25 or 53/4."
    );
    for (const [typed, right] of [
      ["0.71", false],
      ["14/19", true],
      [".7368", true],
      ["0.737", true],
    ] as const)
      expect(gradedNote(typed, "14/19", right)).toBeNull();
  });
});

it("says plainly that a fraction cannot stand over zero", () => {
  for (const zero of ["1/0", "1/0.", "1/.0", "1/00", "1/0.0", "-1/-0"])
    expect(unreadyNote(zero), zero).toBe("A fraction cannot have 0 on the bottom.");
  // said as it is typed, before Submit
  expect(keys("1/0").note).toBe("A fraction cannot have 0 on the bottom.");
  expect(keys("99").note).toBeNull();
  // what no more typing mends is said at once
  for (const never of ["1.2.3", "1/2/3", "3-4", "--2"])
    expect(standingNote(never), never).toBe("Enter only a number, a fraction or a decimal.");
  // still being typed: 1/.5 is on its way
  for (const begun of ["1/", "1/.", "1/-"])
    expect(unreadyNote(begun), begun).toBe("This is not a number yet. Finish it, then submit.");
  expect(unreadyNote("1/20")).toBeNull();
});
