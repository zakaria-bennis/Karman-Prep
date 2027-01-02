// @vitest-environment jsdom
// The harder second half is said on the results page, by section, and only to a student who got it.
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { ExamResult, SectionSummary } from "@/lib/exams/result";

const still = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/painting/motion", () => ({
  prefersStill: () => still.on,
  onStill: () => () => undefined,
}));
vi.mock("./ExamNext", () => ({ ExamNext: () => null }));
vi.mock("./ExamFix", () => ({ ExamFix: () => null }));
import { ExamEnding } from "./ExamEnding";
import type { ExamStudent } from "./ExamNext";

const section = (route?: "harder" | "easier") =>
  ({ score: 600, right: 30, scored: 50, route, domains: [] }) as unknown as SectionSummary;
const show = (
  reading?: "harder" | "easier",
  math?: "harder" | "easier",
  form = 1,
  justEnded = true
) =>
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
      justEnded={justEnded}
      onFix={() => {}}
    />
  );
const said = () => screen.queryAllByText(/harder|easier/i).map((p) => p.textContent);
beforeEach(() => {
  still.on = true;
  document.body.replaceChildren();
});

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

it("climbs to the score only as the exam ends; opened again, the score is there at once", () => {
  still.on = false;
  // what is seen: the room it keeps for its widest value (Steady.tsx) is hidden
  const number = () =>
    screen.getByLabelText("Your score: 1200").querySelector("span > span:last-child")?.textContent;
  const first = show();
  expect(number()).toBe("400");
  first.unmount();
  show(undefined, undefined, 1, false);
  expect(number()).toBe("1200");
});
