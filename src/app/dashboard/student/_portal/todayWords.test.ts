// What Today says of the week and of a piece that was begun. Both were lost on the second look (found 2027-01-01).
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { allDone, begunWords } from "./todayWords";

it("no praise before what the week still misses", () => {
  expect(allDone(0)).toEqual(["All done", "Nice work"]);
  expect(allDone(1)).toEqual(["1 missed this week", "Done for today"]);
});

it("homework that was begun still says when it is due and who set it", () => {
  const begun = { answered: 1, total: 8 };
  expect(begunWords("8 questions, due Sunday, Afton", begun)).toBe("1 of 8, due Sunday, Afton");
  expect(begunWords("8 questions", begun)).toBe("1 of 8");
  expect(begunWords("10 min", begun)).toBe("1 of 8");
});
