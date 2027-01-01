// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Placed } from "@/lib/school/practice-rules";

const { assignRest, endPractice, practiceNow, refresh } = vi.hoisted(() => ({
  assignRest: vi.fn(async () => ({ ok: true })),
  endPractice: vi.fn(async () => ({ ok: true })),
  practiceNow: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("../practice-actions", () => ({ assignRest, endPractice, practiceNow }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/school",
}));

import { PracticeResults } from "./PracticeResults";
import { PracticeWatch } from "./PracticeWatch";

const CLASS: Placed[] = [
  { seatId: "1", name: "Ana Reyes", at: "waiting" },
  { seatId: "2", name: "Ben Osei", at: "going" },
  { seatId: "3", name: "José Marín", at: "done" },
];
const about = { classId: "c", className: "Period 2", practiceId: "p", title: "Percentages" };
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const names = () =>
  screen
    .queryAllByRole("listitem")
    .map((x) => x.textContent)
    .filter((x) => CLASS.some((c) => c.name === x));

it("lists the class in three parts that fold, each with its count", () => {
  render(<PracticeWatch {...about} first={CLASS} left={600_000} />);
  expect(names()).toEqual(["Ana Reyes", "Ben Osei", "José Marín"]);
  const part = screen.getByRole("button", { name: /^In progress/ });
  expect(part.textContent).toContain("1");
  fireEvent.click(part);
  expect(names()).toEqual(["Ana Reyes", "José Marín"]);
});

it("in a large class only a part whose names show is open, and a press brings the names of another up", () => {
  const many: Placed[] = Array.from({ length: 30 }, (_, i) => ({
    seatId: `${i}`,
    name: `Student ${i}`,
    at: i < 28 ? "waiting" : "going",
  }));
  render(<PracticeWatch {...about} first={many} left={600_000} />);
  const part = (name: string) => screen.getByRole("button", { name });
  const open = (name: string) => part(name).ariaExpanded;
  expect(["Not started, 28", "In progress, 2", "Done, 0"].map(open)).toEqual([
    "true",
    "false",
    "false",
  ]);
  fireEvent.click(part("In progress, 2"));
  expect(open("In progress, 2")).toBe("true");
  // its names are under the next heading: the press brings them up, and it stays open
  const [going, done] = screen.getAllByRole("heading", { level: 2 }).slice(-2);
  const box = going.parentElement!;
  const place = (x: Element, top: number, height: number) =>
    (x.getBoundingClientRect = () => ({ top, height, bottom: top + height }) as DOMRect);
  place(box, 100, 500);
  place(going, 492, 54);
  place(done, 546, 54);
  place(going.nextElementSibling!, 1400, 90);
  fireEvent.click(part("In progress, 2"));
  expect(open("In progress, 2")).toBe("true");
  // the list stands right under the two headings
  expect(box.scrollTop).toBe(1400 - 100 - 2 * 54);
  place(done, 700, 54);
  fireEvent.click(part("In progress, 2"));
  expect(open("In progress, 2")).toBe("false");
});

it("finds a student without accents, and says when nobody has the name", () => {
  render(<PracticeWatch {...about} first={CLASS} left={600_000} />);
  const find = screen.getByRole("searchbox", { name: "Find a student" });
  fireEvent.change(find, { target: { value: "marin" } });
  expect(names()).toEqual(["José Marín"]);
  // the counts are of the names that show
  expect(screen.getByRole("button", { name: "Not started, 0" }).textContent).toContain("0");
  expect(screen.getByRole("button", { name: "Done, 1" }).textContent).toContain("1");
  fireEvent.change(find, { target: { value: "zz" } });
  expect(screen.getByRole("status").textContent).toBe("No student by that name");
});

it("ends early with End, and offers the results once the time is up", async () => {
  const { unmount } = render(<PracticeWatch {...about} first={CLASS} left={600_000} />);
  fireEvent.click(screen.getByRole("button", { name: "End" }));
  const now = performance.now();
  vi.spyOn(performance, "now").mockReturnValue(now + 1000);
  fireEvent.click(screen.getByRole("button", { name: "End practice" }));
  await waitFor(() => expect(endPractice).toHaveBeenCalledWith({ classId: "c", practiceId: "p" }));
  vi.mocked(performance.now).mockRestore();
  unmount();
  render(<PracticeWatch {...about} first={CLASS} left={-1} />);
  expect(await screen.findByRole("button", { name: "Results" })).toBeTruthy();
});

const row = (no: number, right: number, asked = 10) => ({
  id: `q${no}`,
  no,
  asked,
  right,
  line: `Question about ${no}`,
  math: true,
});

it("puts the questions by accuracy, or in order, each a way to the projector", () => {
  render(
    <PracticeResults
      {...about}
      skillId="m-percentages"
      after={null}
      questions={[row(1, 9), row(2, 3), row(3, 0, 0)]}
    />
  );
  const list = screen.getByRole("list");
  const order = () =>
    within(list)
      .getAllByRole("link")
      .map((a) => a.getAttribute("aria-label"));
  expect(order()).toEqual([
    "Question 2, 30% right",
    "Question 1, 90% right",
    "Question 3, not answered",
  ]);
  expect(within(list).getAllByRole("link")[0].getAttribute("href")).toBe(
    "/school/board/c/practice/p?q=q2&order=accuracy"
  );
  fireEvent.click(screen.getByRole("button", { name: "In order" }));
  expect(order()[0]).toBe("Question 1, 90% right");
});

it("shows how the class did beside its questions, and sends the rest once", async () => {
  const quiet = class {
    observe() {}
    disconnect() {}
  };
  vi.stubGlobal("ResizeObserver", quiet);
  vi.stubGlobal("IntersectionObserver", quiet);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const after = {
    move: { now: 60, before: 44, up: 41, of: 54 },
    left: 6,
    finishing: false,
    sent: null,
    again: [{ no: 4, share: 0.3 }],
    next: [{ id: "m-probability", name: "Probability", share: null }],
  };
  const page = (more: Partial<typeof after> = {}) => (
    <PracticeResults
      {...about}
      skillId="m-percentages"
      questions={[row(4, 3)]}
      after={{ ...after, ...more }}
    />
  );
  const { rerender } = render(page());
  fireEvent.click(screen.getByRole("button", { name: "Class" }));
  expect(screen.getByText("60% right, 44% before")).toBeTruthy();
  expect(screen.getByText(/of 54 students improved/)).toBeTruthy();
  // the numbers over Try again are the questions'
  expect(screen.getByText(/^Most missed questions?$/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Try again" }).getAttribute("href")).toBe(
    "/school/classes/c/practice?skill=m-percentages&again=p"
  );
  expect(screen.getByRole("link", { name: "Start Probability" }).getAttribute("href")).toBe(
    "/school/classes/c/practice?skill=m-probability"
  );
  fireEvent.click(screen.getByRole("button", { name: "Assign the rest" }));
  await waitFor(() => expect(assignRest).toHaveBeenCalledWith({ classId: "c", practiceId: "p" }));
  // nothing fair to compare with: no before, and nobody "improved"
  rerender(page({ move: { now: 60, before: null as never, up: null as never, of: 54 } }));
  expect(screen.getByText("60% right")).toBeTruthy();
  expect(screen.queryByText(/before|improved/)).toBeNull();
  expect(screen.getByText(/students finished/)).toBeTruthy();
  vi.unstubAllGlobals();
});

it("reads the results again until the last answers are in, and sends nothing before", async () => {
  vi.useFakeTimers();
  try {
    const after = {
      move: { now: 60, before: null, up: null, of: 5 },
      left: 1,
      finishing: true,
      sent: null,
      again: [],
      next: [],
    };
    const page = (settles: number) => (
      <PracticeResults
        {...about}
        skillId="m-percentages"
        questions={[row(4, 3)]}
        after={{ ...after, finishing: settles > 0 }}
        settles={settles}
      />
    );
    const { rerender } = render(page(25_000));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(refresh).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(6_000);
    expect(refresh).toHaveBeenCalledTimes(3);
    rerender(page(0));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refresh).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});
