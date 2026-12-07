import { describe, expect, it } from "vitest";
import { answerLimit, cleanAnswer } from "./NumericEntry";

describe("the typed-answer box takes what the SAT box takes", () => {
  it("keeps 5 characters for a positive answer", () => {
    expect(cleanAnswer("123456")).toBe("12345");
    expect(cleanAnswer(".66667")).toBe(".6666");
    expect(cleanAnswer("17/125")).toBe("17/12");
    expect(answerLimit("12")).toBe(5);
  });

  it("keeps 6 characters when the answer starts with a minus", () => {
    expect(cleanAnswer("-123456")).toBe("-12345");
    expect(cleanAnswer("−3/4")).toBe("-3/4");
    expect(answerLimit("-1")).toBe(6);
  });

  it("drops anything that is not part of a number", () => {
    expect(cleanAnswer("x = 4 cm")).toBe("4");
    expect(cleanAnswer("1,000")).toBe("1000");
  });
});
