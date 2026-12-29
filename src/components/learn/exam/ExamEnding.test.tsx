// @vitest-environment jsdom
// The harder second half is said on the results page, by section, and only to a student who got it.
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { ExamResult, SectionSummary } from "@/lib/exams/result";

vi.mock("@/lib/painting/motion", () => ({ prefersStill: () => true }));
vi.mock("./ExamNext", () => ({ ExamNext: () => null }));
vi.mock("./ExamFix", () => ({ ExamFix: () => null }));
import { ExamEnding } from "./ExamEnding";
import type { ExamStudent } from "./ExamNext";

const section = (route?: "harder" | "easier") =>
  ({ score: 600, right: 30, scored: 50, route, domains: [] }) as unknown as SectionSummary;
const show = (reading?: "harder" | "easier", math?: "harder" | "easier", form = 1) =>
  render(
    <ExamEnding
      result={
        {
          form,
          total: 1200,
          improvement: null,
          reinforce: [],
          reading: section(reading),
          math: section(math),
        } as unknown as ExamResult
      }
      student={{} as ExamStudent}
      left={0}
      onFix={() => {}}
    />
  );
const said = () => screen.queryAllByText(/harder|easier/i).map((p) => p.textContent);
beforeEach(() => document.body.replaceChildren());

it("one line for each section that got it", () => {
  show("harder", "harder");
  expect(said()).toEqual([
    "You got the harder second half in Reading and Writing.",
    "You got the harder second half in Math.",
  ]);
});

it("only the section that got it, on the placement exam too", () => {
  show("easier", "harder", 99);
  expect(said()).toEqual(["You got the harder second half in Math."]);
});

it("nothing at all for the others, or for an old result that never kept it", () => {
  show("easier", "easier");
  expect(said()).toEqual([]);
  show();
  expect(said()).toEqual([]);
});
