// @vitest-environment jsdom
// Students on a wide screen: the way back from a student leads to the same search at the same row, the arrow keys
// step through the rows, and Enter in the search opens the first one found. A phone opens the list anew.
// Invented names only.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const NAMES = ["Ada", "Ben", "Cole", "Dina", "Eli", "Faye", "Gus", "Hana", "Ivo"];
const students = NAMES.map((first) => ({
  id: `u-${first}`,
  clerkId: `c-${first}`,
  name: `${first} Test`,
  first,
  ...{ track: "code", cohortId: null, predicted: null, week: 0, lastActive: null, flags: 0 },
  ...{ homeworkOpen: 0, homeworkLate: 0, slip: null, slipFrom: null, away: null },
  ...{ nextAt: null, testDate: null },
}));
vi.mock("./dishonesty-actions", () => ({
  actionDishonestyRoster: vi.fn(async () => ({ ok: true, value: [] })),
}));
vi.mock("./ended-actions", () => ({ actionSessionEnded: async () => null }));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("./away-actions", () => ({ actionSetAway: vi.fn() }));
vi.mock("./booking-actions", () => ({ actionCancelSession: vi.fn() }));
vi.mock("./status-actions", () => ({ actionStartLink: vi.fn() }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    ...{ kind: "affiliate", readOnly: false, students, classes: [], sessions: [], seats: null },
    now: new Date().toISOString(),
  }),
}));

import Students from "./Students";
import { forgetPlace } from "./studentsPlace";

let wide = true;
const scroll = vi.fn();
beforeEach(() => {
  wide = true;
  forgetPlace();
  scroll.mockClear();
  vi.stubGlobal("matchMedia", (media: string) => ({
    ...{ media, matches: wide, addEventListener() {}, removeEventListener() {} },
  }));
  vi.stubGlobal("scrollTo", scroll);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const row = (first: string) => screen.getByRole("button", { name: new RegExp(`^${first} Test`) });
const search = () => screen.getByPlaceholderText<HTMLInputElement>("Find a student");
const openFrom = (first: string, find: string) => {
  const onGo = vi.fn();
  const { unmount } = render(<Students onGo={onGo} />);
  fireEvent.change(search(), { target: { value: find } });
  Object.defineProperty(window, "scrollY", { value: 420, configurable: true });
  fireEvent.click(row(first));
  expect(onGo).toHaveBeenCalledWith({ student: `c-${first}` });
  unmount();
  render(<Students onGo={onGo} />);
};

it("comes back to the same search, place and row", () => {
  openFrom("Dina", "a");
  expect(search().value).toBe("a");
  expect(document.activeElement).toBe(row("Dina"));
  expect(scroll).toHaveBeenCalledWith({ top: 420 });
});

it("opens the list anew on a phone, and after another page", () => {
  wide = false;
  openFrom("Dina", "a");
  expect(search().value).toBe("");
  cleanup();
  wide = true;
  openFrom("Dina", "a");
  cleanup();
  forgetPlace();
  render(<Students onGo={vi.fn()} />);
  expect(search().value).toBe("");
});

it("steps through the rows with the arrows, Home and End", () => {
  render(<Students onGo={vi.fn()} />);
  const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
  search().focus();
  press("ArrowDown");
  expect(document.activeElement).toBe(row("Ada"));
  press("ArrowDown");
  expect(document.activeElement).toBe(row("Ben"));
  press("End");
  expect(document.activeElement).toBe(row("Ivo"));
  press("ArrowDown");
  expect(document.activeElement).toBe(row("Ivo"));
  press("Home");
  press("ArrowUp");
  expect(document.activeElement).toBe(row("Ada"));
});

it("opens the first one found with Enter, and nobody while nothing is searched", () => {
  const onGo = vi.fn();
  render(<Students onGo={onGo} />);
  fireEvent.keyDown(search(), { key: "Enter" });
  expect(onGo).not.toHaveBeenCalled();
  fireEvent.change(search(), { target: { value: "gus" } });
  fireEvent.keyDown(search(), { key: "Enter" });
  expect(onGo).toHaveBeenCalledWith({ student: "c-Gus" });
});
