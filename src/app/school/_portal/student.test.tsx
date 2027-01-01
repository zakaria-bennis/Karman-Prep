// @vitest-environment jsdom
// The window a student's name opens, and the class's homework tab: all that is out is there, and a student who
// is slipping has the numbers that Today named them for.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../actions", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/school",
  useSearchParams: () => new URLSearchParams(),
}));
import { ClassGroups, type OpenStudent } from "./ClassGroups";

afterEach(cleanup);
const student = (name: string, more: Partial<OpenStudent> = {}): OpenStudent => ({
  seatId: name,
  name,
  firstName: name.split(" ")[0],
  score: null,
  taken: 1,
  days: 2,
  answered: 24,
  homework: [true, false],
  slip: null,
  stuck: null,
  ends: null,
  nudged: null,
  ...more,
});
const show = (openFirst: string | null) => {
  const students = [
    student("Ana Park", { slip: { from: 78, to: 53 } }),
    student("Ben Ode", { homework: [true, null] }),
  ];
  return render(
    <ClassGroups
      classId="c"
      className="Period 2"
      students={students}
      glance={{
        students,
        average: null,
        areas: [],
        work: [
          { id: "a", title: "Ratios", due: "due tomorrow" },
          { id: "b", title: "Percentages", due: "due Friday" },
        ],
      }}
      openFirst={openFirst}
      others={[]}
    />
  );
};

it("lists every homework that is out, each with how many did it", () => {
  show(null);
  fireEvent.click(screen.getByRole("button", { name: "Homework" }));
  const ways = screen.getAllByRole("link").map((x) => [x.textContent, x.getAttribute("href")]);
  expect(ways).toEqual([
    ["Ratios, 2 of 2 done", "/school/homework/a"],
    ["Percentages, 0 of 1 done", "/school/homework/b"],
  ]);
});

it("names all of a student's homework, and the numbers they were named for", () => {
  show("Ana Park");
  const said = screen.getByRole("dialog").textContent;
  expect(said).toContain("Ratios, done");
  expect(said).toContain("Percentages, not done");
  expect(said).toContain("53%, down from 78% the week before");
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(screen.getByRole("dialog", { name: "Remove Ana Park?" })).toBeTruthy();
});

it("names the skill a student keeps missing, and no count that the homework's page may not agree with", () => {
  const students = [student("Ana Park", { stuck: { skillId: "x", name: "Ratios" } })];
  render(
    <ClassGroups
      classId="c"
      className="Period 2"
      students={students}
      glance={{ students, average: null, areas: [], work: [] }}
      openFirst="Ana Park"
      others={[]}
    />
  );
  const said = screen.getByRole("dialog").textContent;
  expect(said).toMatch(/Keeps missing:? ?Ratios/);
  expect(said).not.toMatch(/\d of \d+ missed/);
});
