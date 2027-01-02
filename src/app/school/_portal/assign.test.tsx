// @vitest-environment jsdom
// The Assign sheet: a day that is past cannot be sent, what went wrong is not said of another choice, and a
// class with nobody in it says so.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { settled } from "@/test/until";

const assign = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("../actions", () => ({ assignWork: assign }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/school",
  useSearchParams: () => new URLSearchParams(),
}));
import type { AssignKit } from "./assignKit";
import AssignSheet from "./AssignSheet";
import { Told } from "./Told";

const SKILL = { id: "m-linear-functions", name: "Linear functions" };
const kit = (names: string[]): AssignKit => ({
  today: "2027-01-01",
  domains: [{ id: "algebra", label: "Algebra", math: true, skills: [SKILL] }],
  classes: [
    {
      id: "c1",
      name: "Period 3",
      students: names.map((name) => ({ seatId: name, name, levels: "0" })),
      suggestions: [],
    },
  ],
  examNote: null,
  lastDay: "2099-06-30",
});
const open = (names: string[]) =>
  render(
    <Told>
      <AssignSheet open kit={kit(names)} start={{ skillId: SKILL.id }} onClose={vi.fn()} />
    </Told>
  );
const due = () => document.querySelector<HTMLInputElement>('input[type="date"]')!;
const go = () => screen.getByRole("button", { name: /^(Assign|Pick a later day)/ });
// the students' piece comes on its own, after the page: here it is there from the start
beforeAll(() => import("@/app/dashboard/student/_portal/HomeworkBits"), 60_000);
beforeEach(() => assign.mockReset());
afterEach(cleanup);

it("does not offer a day that has passed", () => {
  open(["Ana", "Ben"]);
  expect(go()).toBeEnabled();
  fireEvent.change(due(), { target: { value: "2026-12-20" } });
  expect(go()).toBeDisabled();
  expect(go().textContent).toBe("Pick a later day");
});

it("lets go of what went wrong once the choice has changed, and says what was sent", async () => {
  assign.mockResolvedValueOnce({ ok: false, message: "Pick a due date." });
  open(["Ana", "Ben"]);
  fireEvent.click(go());
  await screen.findByRole("alert");
  await settled();
  fireEvent.change(due(), { target: { value: "2027-01-20" } });
  expect(screen.queryByRole("alert")).toBeNull();
  assign.mockResolvedValueOnce({ ok: true, message: "Sent to Period 3, due Jan 20." });
  fireEvent.click(go());
  await waitFor(() =>
    expect(document.querySelector("[data-told]")?.textContent).toBe("Sent to Period 3, due Jan 20.")
  );
  const [first, second] = assign.mock.calls.map(([x]) => x.press);
  expect(first).toBe(second);
});

it("says how many skills a search found", () => {
  open(["Ana"]);
  const find = screen.getByRole("searchbox", { name: "Find a skill" });
  const said = () =>
    screen
      .getAllByRole("status")
      .map((x) => x.textContent)
      .join();
  expect(said()).not.toContain("found");
  fireEvent.change(find, { target: { value: "linear" } });
  expect(said()).toContain("1 skill found");
  fireEvent.change(find, { target: { value: "zzz" } });
  expect(said()).toContain("No skill by that name");
});

it("the card beside a skill says what it stands for", () => {
  const mine = kit(["Ana"]);
  mine.classes[0].students[0].levels = "2";
  render(<AssignSheet open kit={mine} start={{ skillId: SKILL.id }} onClose={vi.fn()} />);
  expect(screen.getAllByRole("img", { name: "Most are at Silver" })[0].title).toBe(
    "Most are at Silver"
  );
});

it("says a class has no students yet", () => {
  open([]);
  expect(screen.getByText(/Period 3 has no students yet/)).toBeTruthy();
});

it("calls an area what the class page calls it, and a test closed to the students says so", async () => {
  render(
    <AssignSheet
      open
      kit={{ ...kit(["Ana"]), examNote: "Students on the Free plan cannot open it" }}
      start={{}}
      onClose={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Area quiz" }));
  expect(screen.getByRole("dialog").textContent).not.toContain("Domain");
  expect(screen.getByText(/Pick an area/)).toBeTruthy();
  // "What they'll see" is the students' own piece, by the name they read it by
  fireEvent.click(screen.getByRole("button", { name: "Algebra" }));
  expect(await screen.findByText("Domain quiz: Algebra")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Test" }));
  expect(screen.getByText(/Students on the Free plan cannot open it\./)).toBeTruthy();
  // the button stands below what scrolls
  expect(go().closest("[data-sheet-foot]")).toBeTruthy();
});
