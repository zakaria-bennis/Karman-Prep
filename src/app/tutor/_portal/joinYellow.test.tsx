// @vitest-environment jsdom
// Join Meeting on Today is the yellow button from ten minutes before a session until its end, and the first line of
// Most urgent is an outline meanwhile. It turns by itself while the page stays open. Made-up people.
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TutorSession } from "@/lib/tutor-portal/types";

const h = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock("server-only", () => ({}));
vi.mock("./ended-actions", () => ({ actionSessionEnded: async () => true }));
vi.mock("./pause-actions", () => ({ actionSeeWarning: vi.fn() }));
vi.mock("./teach-actions", () => ({ actionKeepPro: vi.fn() }));
vi.mock("./status-actions", () => ({ actionStartLink: vi.fn() }));
vi.mock("./useFindings", () => ({
  useFindings: () => ({ students: {}, classes: {}, ready: true }),
}));
vi.mock("./useConnections", () => ({ useConnections: () => ({ all: [] }) }));
vi.mock("./AttendSheet", () => ({ AttendSheet: () => null }));
vi.mock("@/app/dashboard/student/_portal/SchedulePhoto", () => ({ default: () => null }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => h.data,
  useStudentById: () => () => undefined,
}));

import kit from "@/components/portal-kit/kit.module.css";
import s from "./today.module.css";
import Today from "./Today";

const MIN = 60_000;
const START = new Date(2027, 0, 13, 14).getTime();
const iso = (m: number) => new Date(START + m * MIN).toISOString();

const open = async (minute: number, joinUrl: string | null) => {
  const now = START + minute * MIN;
  vi.setSystemTime(now);
  const ada: TutorSession = {
    ...{ id: "11111111-1111-4111-8111-111111111111", kind: "private", who: "Ada" },
    ...{ start: iso(0), end: iso(60), minutes: 60, studentId: "u1", cohortId: null },
    ...{ joinUrl, status: "scheduled", noteSent: false },
  } as TutorSession;
  const ben = { id: "u2", clerkId: "c2", name: "Ben Made", first: "Ben" };
  h.data = {
    ...{ kind: "staff", readOnly: false, now: new Date(now).toISOString(), sessions: [ada] },
    ...{ students: [ben], classes: [], unread: [], proAsks: [], families: [], statuses: [] },
    flags: [{ id: "f1", studentId: "u2", at: iso(-600), note: "Help with this one" }],
  };
  render(<Today onGo={vi.fn()} />);
  await act(async () => {});
};
const pass = async (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const way = (name: RegExp) => screen.getByRole("button", { name });
/** The button of Most urgent's first line, whichever that is. */
const first = () =>
  within(screen.getByRole("region", { name: "Most urgent" })).getAllByRole("button")[0];
const yellow = () => ({
  join: way(/^Join Meeting/).classList.contains(s.main),
  first: first().classList.contains(kit.go),
});
const AS_EVER = { join: false, first: true };
const JOINING = { join: true, first: false };

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("turns yellow ten minutes before, by itself, and stays so until the end", async () => {
  await open(-11, "https://zoom.us/j/1");
  expect(yellow()).toEqual(AS_EVER);
  await pass(MIN - 2000);
  expect(yellow()).toEqual(AS_EVER);
  await pass(4000);
  expect(yellow()).toEqual(JOINING);
  await pass(10 * MIN);
  expect(yellow()).toEqual(JOINING);
  cleanup();
  await open(59, "https://zoom.us/j/1");
  expect(yellow()).toEqual(JOINING);
  await pass(2 * MIN);
  expect(screen.queryByRole("button", { name: /^Join Meeting/ })).toBeNull();
  expect(first()).toHaveClass(kit.go);
});

it("leaves both as they are where there is no meeting to join", async () => {
  await open(-5, null);
  expect(way(/^Add Zoom link/)).not.toHaveClass(s.main);
  expect(first()).toHaveClass(kit.go);
});
