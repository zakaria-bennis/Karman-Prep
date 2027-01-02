// @vitest-environment jsdom
// Write your own opens over Homework: on a phone Back goes from the homework to the list, with the ticks and the
// skill kept, and from the list to Homework. On a computer, where both show at once, one Back closes it.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ narrow: true, students: [] as unknown[] }));
vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({
  actionAssign: vi.fn(),
  actionAssignClass: vi.fn(),
  actionAssignMany: vi.fn(),
  actionAssignView: async () => ({
    ok: true,
    value: {
      group: null,
      forms: [],
      students: h.students.map((x) => ({
        ...(x as object),
        ...{ last: null, start: null, weak: [], weakFrom: null, open: [], taken: [], locked: [] },
        next: null,
      })),
    },
  }),
  actionCancelHomework: vi.fn(),
}));
vi.mock("./AssignMistakes", async (real) => ({
  ...(await real<typeof import("./AssignMistakes")>()),
  useMistakeCounts: () => ({ counts: null, error: null, again: () => {} }),
}));
vi.mock("./useFindings", async (real) => ({
  ...(await real<typeof import("./useFindings")>()),
  useFindings: () => ({ students: {}, classes: {} }),
}));
vi.mock("./homework-actions", () => ({ actionGiveOffers: vi.fn() }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    ...{ kind: "staff", seats: null, readOnly: false, sessions: [], students: h.students },
    now: new Date().toISOString(),
  }),
}));
import Homework from "./Homework";

const student = (first: string) => ({
  ...{ id: `u-${first}`, clerkId: `c-${first}`, name: `${first} Test`, first },
  ...{ cohortId: null, nextAt: null, homework: "none" },
});
const move = (go: () => void) =>
  act(async () => {
    const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
    go();
    await moved;
  });
const back = () => move(() => window.history.back());
const press = (name: string | RegExp, role = "button") =>
  act(async () => void fireEvent.click(screen.getByRole(role, { name })));
const cols = () => document.querySelector("[data-detail]");

beforeEach(() => {
  h.students = [student("Ada"), student("Ben"), student("Cy")];
  window.history.pushState(null, "", "/tutor?page=account");
  window.history.pushState(null, "", "/tutor?page=homework");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ list: [], offers: {} }) }))
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: h.narrow,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("brings the homework of a student low in the list into view, with the keyboard on their name", async () => {
  h.narrow = false;
  render(<Homework onGo={() => {}} />);
  await press("Write your own");
  const seen = vi.fn();
  Element.prototype.scrollIntoView = seen;
  // the top of the page is far above
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: -900 } as DOMRect);
  // a tick stays in the list, for the next one
  const tick = await screen.findByRole("checkbox", { name: /Ben/ });
  tick.focus();
  await act(async () => void fireEvent.click(tick));
  expect(tick).toHaveFocus();
  await press(/^Cy Test/);
  expect(screen.getByRole("heading", { name: "Cy Test" })).toHaveFocus();
  expect(seen).toHaveBeenCalledWith({ block: "start" });
  vi.restoreAllMocks();
}, 20_000);

it("goes back to the list with the ticks kept, then to Homework, and forward again", async () => {
  h.narrow = true;
  render(<Homework onGo={() => {}} />);
  await press("Write your own");
  for (const box of await screen.findAllByRole("checkbox", { name: /Ada|Ben/ }))
    await act(async () => void fireEvent.click(box));
  await press(/^Homework for 2/);
  expect(cols()).not.toBeNull();

  await back();
  expect(cols()).toBeNull();
  expect(screen.getByRole("heading", { name: "Write your own" })).toBeInTheDocument();
  for (const name of [/Ada/, /Ben/]) expect(screen.getByRole("checkbox", { name })).toBeChecked();
  await move(() => window.history.forward());
  expect(cols()).not.toBeNull();
  // the page's own way to the list takes the same step
  await move(() => void fireEvent.click(screen.getByRole("button", { name: "Students" })));
  expect(cols()).toBeNull();
  await back();
  expect(screen.queryByRole("heading", { name: "Write your own" })).toBeNull();
  expect(window.location.search).toBe("?page=homework");
  await back();
  expect(window.location.search).toBe("?page=account");
});

it("closes in one Back on a computer", async () => {
  h.narrow = false;
  render(<Homework onGo={() => {}} />);
  await press("Write your own");
  await act(async () => void fireEvent.click(screen.getByRole("checkbox", { name: /Ada/ })));
  await back();
  expect(screen.queryByRole("heading", { name: "Write your own" })).toBeNull();
  expect(window.location.search).toBe("?page=homework");
});
