// @vitest-environment jsdom
// A tutor's session past its end: Join stays while it is still held, on Today, its card on Schedule and the class's
// page, and the next one is reached too. Made-up people.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TutorSession } from "@/lib/tutor-portal/types";

const h = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  ended: vi.fn(),
  view: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("./ended-actions", () => ({ actionSessionEnded: h.ended }));
vi.mock("./actions", () => ({ actionClassView: h.view }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./pause-actions", () => ({ actionSeeWarning: vi.fn() }));
vi.mock("./teach-actions", () => ({ actionKeepPro: vi.fn() }));
vi.mock("./status-actions", () => ({ actionStartLink: vi.fn() }));
vi.mock("./useFindings", () => ({
  useFindings: () => ({ students: {}, classes: {}, ready: true }),
}));
vi.mock("./useConnections", () => ({ useConnections: () => ({ all: [] }) }));
vi.mock("./AttendSheet", () => ({ AttendSheet: () => null }));
vi.mock("./Urgent", () => ({ Urgent: () => null, Slipping: () => null }));
vi.mock("./Assign", () => ({ default: () => null }));
vi.mock("./usePlan", () => ({ usePlan: () => [[], vi.fn(), null] }));
vi.mock("@/app/dashboard/student/_portal/SchedulePhoto", () => ({ default: () => null }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => h.data,
  useStudentById: () => () => undefined,
}));

import ClassPage from "./ClassPage";
import { markDone } from "./doneToday";
import Today from "./Today";

const MIN = 60_000;
const START = new Date(2027, 0, 13, 14).getTime();
const iso = (m: number) => new Date(START + m * MIN).toISOString();
const ID = "11111111-1111-4111-8111-11111111111";
const session = (n: number, from: number, who: string, more = {}): TutorSession => ({
  ...{ id: `${ID}${n}`, kind: "private", start: iso(from), end: iso(from + 60), minutes: 60 },
  ...{ who, studentId: `u${n}`, cohortId: null, joinUrl: `https://zoom.us/j/${n}` },
  ...{ status: "scheduled", noteSent: false, marked: false, ...more },
});
const settle = async (minutes: number) => {
  for (let i = 0; i < minutes; i += 1)
    await act(async () => void (await vi.advanceTimersByTimeAsync(MIN)));
  await act(async () => {});
};
const open = async (minute: number, sessions: TutorSession[]) => {
  vi.setSystemTime(START + minute * MIN);
  h.data = {
    ...{ kind: "staff", readOnly: false, students: [], classes: [], flags: [], unread: [] },
    ...{ sessions, proAsks: [], families: [] },
  };
  render(<Today onGo={vi.fn()} />);
  await settle(0);
};
const ways = () =>
  screen
    .queryAllByRole("button", { name: /^Join/ })
    .map((b) => b.getAttribute("aria-label") ?? b.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  window.localStorage.clear();
  h.ended.mockReset().mockResolvedValue(false);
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

describe("Today", () => {
  it("keeps Join at each minute past the end, 15 at most", async () => {
    await open(58, [session(1, 0, "Ada")]);
    const seen: number[] = [];
    for (let m = 58; m < 78; m += 1) {
      seen.push(ways().length);
      await settle(1);
    }
    expect(seen).toEqual([...Array(17).fill(1), ...Array(3).fill(0)]);
  });

  it("drops it once the room is closed, or the tutor ended it here", async () => {
    await open(59, [session(1, 0, "Ada")]);
    await settle(3);
    expect(ways()).toHaveLength(1);
    h.ended.mockResolvedValue(true);
    await settle(1);
    expect(ways()).toHaveLength(0);
    cleanup();
    h.ended.mockResolvedValue(false);
    await open(62, [session(2, 0, "Ben")]);
    expect(ways()).toHaveLength(1);
    act(() => markDone({ id: `ended ${ID}2`, kind: "ended" }));
    expect(ways()).toHaveLength(0);
  });

  it("reaches the next one too, which takes the banner as it begins", async () => {
    await open(59, [session(1, 0, "Ada"), session(3, 65, "Ben")]);
    await settle(2);
    expect(ways()).toEqual(["Join Meeting, Ada", "Join, Ben"]);
    await settle(5);
    expect(ways()).toEqual(["Join Meeting, Ben", "Join, Ada"]);
    await settle(10);
    expect(ways()).toEqual(["Join Meeting, Ben"]);
  });
});

it("Today says no more once today's are over, and none on a day without any", async () => {
  await open(200, [session(1, 0, "Ada")]);
  expect(screen.getByText("No more sessions today.")).toBeInTheDocument();
  cleanup();
  await open(200, [session(1, -24 * 60, "Ada"), session(2, 48 * 60, "Ben")]);
  expect(screen.getByText("No sessions today.")).toBeInTheDocument();
});

it("the class's page keeps Start on Zoom while the class runs over", async () => {
  h.view.mockResolvedValue({
    ok: true,
    value: {
      ...{ id: ID + "9", name: "Tuesday", members: [], teach: [], spread: null, plan: [] },
      ...{ homework: [], work: [] },
      sessions: [
        { id: ID + "1", start: iso(0), end: iso(60), joinUrl: "https://zoom.us/j/1", marks: {} },
      ],
    },
  });
  h.data = { readOnly: false, students: [], classes: [] };
  vi.setSystemTime(START + 50 * MIN);
  render(<ClassPage cohortId={ID + "9"} onGo={vi.fn()} />);
  await settle(0);
  const link = () => screen.queryByRole("link", { name: "Start on Zoom" });
  expect(link()).toBeInTheDocument();
  await settle(20);
  expect(link()).toBeInTheDocument();
  expect(h.ended).toHaveBeenCalledWith(expect.objectContaining({ cohortId: ID + "9" }));
  await settle(7);
  expect(link()).toBeNull();
});
