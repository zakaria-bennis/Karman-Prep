import { expect, it } from "vitest";
import { redeemMessage, type RedeemAnswer } from "./settings-rules";

it("a tutor's code tells a student with a plan of their own that it stays on", () => {
  const joined = { ok: true, status: "joined", tutorName: "Maria O." } as RedeemAnswer;
  expect(redeemMessage(joined)).toBe("You're in Maria O.'s group. You have Pro.");
  expect(redeemMessage(joined, true)).toBe("You're in Maria O.'s group. Your own plan stays on.");
});
