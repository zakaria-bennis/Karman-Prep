// @vitest-environment jsdom
// Alabama's page hangs a price tag for each university on the line of the score it reads, says how far the next
// step is, and hands the nearest step to the plan-finder.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import Alabama from "./Alabama";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const slide = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id)!, { target: { value } });
const tags = () =>
  [...document.querySelectorAll(".al-rail")].map((rail) => [
    rail.querySelector("h3")!.textContent,
    ...[...rail.querySelectorAll("li")].map((li) =>
      [
        li.querySelector("a")!.textContent,
        li.querySelector(".al-price")!.textContent,
        li.querySelector(".al-next")?.textContent ?? "",
      ].join(" | ")
    ),
  ]);

it("opens with a superscore one step over the best day, and each university on the line it reads", () => {
  render(<Alabama />);
  expect(tags()).toEqual([
    [
      "One test day 1200",
      "Alabama | Crimson Achievement$5,000a year | 30 points to UA Legends, $6,000",
      "UAB | Green & Gold$5,000a year | 60 points to Provost, $8,000",
    ],
    [
      "Best sections 1230",
      "Auburn | Fearless and True$3,000a year | 70 points to Spirit of Auburn University, $5,000",
      "UAH | Titan III$3,000a year | 30 points to Titan III, $4,000",
    ],
  ]);
});

it("the two scores move apart and together, and the superscore never falls under the best day", () => {
  render(<Alabama />);
  slide("al-best", "1300");
  expect(document.getElementById("al-day")).toHaveValue("1200");
  expect(tags()[1][0]).toBe("Best sections 1300");
  expect(tags()[0][1]).toContain("Crimson Achievement");
  slide("al-best", "1100");
  expect(tags()[1][0]).toBe("Best sections 1200");
  slide("al-day", "1400");
  expect(tags()[0][0]).toBe("One test day 1400");
  expect(tags()[1][0]).toBe("Best sections 1400");
});

it("the GPA turns every list, and says where a list has no step for it", () => {
  render(<Alabama />);
  slide("al-day", "1360");
  fireEvent.click(screen.getByRole("radio", { name: "3.0 to 3.49" }));
  expect(tags()).toEqual([
    [
      "One test day 1360",
      "Alabama | Foundation in Excellence$9,000a year | The top of its list",
      "UAB | Provost$8,000a year | The top of its list",
    ],
    [
      "Best sections 1390",
      "Auburn | Its chart starts at a 3.5 GPA | ",
      "UAH | Titan III$4,000a year | The top of its list",
    ],
  ]);
  fireEvent.click(screen.getByRole("radio", { name: "4.0 or higher" }));
  expect(tags()[0][1]).toBe(
    "Alabama | PresidentialTuition | 240 points to Presidential Elite, Tuition and more"
  );
  expect(tags()[1][2]).toBe("UAH | Saturn VTuition | The top of its list");
  slide("al-day", "1000");
  slide("al-best", "1000");
  expect(tags()[0][2]).toBe("UAB | Under its first step | 100 points to Blazer, $4,000");
});

it("the nearest step goes to the plan-finder as the goal", () => {
  render(<Alabama />);
  slide("al-day", "1210");
  const near = document.querySelector(".al-near")!;
  expect(near).toHaveTextContent(
    "Your nearest step 20 more points on one test day reach UA Legends at Alabama: $1,000 more a year."
  );
  const plan = within(near as HTMLElement).getByRole("link", { name: "Get a study plan for 1230" });
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1210", goal: "1230" });
});

it("ends at the free practice test, and every slider and choice has its own name to answer to", () => {
  render(<Alabama />);
  expect(screen.getByRole("link", { name: "Take a free practice test" })).toHaveAttribute(
    "href",
    "/free-practice-test"
  );
  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
});
