import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { runningProgram } = await import("./exam-week");

const bought = (plan: "cohort" | "private-10", satDay: string | null, boughtAt: string) => ({
  id: boughtAt,
  ref: null,
  plan,
  satDay,
  boughtAt,
  paidSat: null,
});

it("counts the program that runs, never the one before it", () => {
  const march = bought("cohort", "2027-03-06", "2026-12-01T00:00:00Z");
  const may = bought("cohort", "2027-05-01", "2027-02-20T00:00:00Z");
  expect(runningProgram([march, may], "cohort", "2027-03-20")).toMatchObject({
    satDay: "2027-05-01",
    after: "2027-03-06",
  });
  expect(runningProgram([march, may], "cohort", "2027-01-20")).toMatchObject({
    satDay: "2027-03-06",
    after: null,
  });
  expect(runningProgram([march], "private-10", "2027-01-20")).toBeNull();
});
