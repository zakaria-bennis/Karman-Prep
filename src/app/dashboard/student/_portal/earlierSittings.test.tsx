// @vitest-environment jsdom
// The log's count is every mistake there is, and "Show earlier" brings the sittings that were not sent.
import { Suspense } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PortalData, SittingsRead } from "@/lib/portal/data";
import type { RealSitting } from "./mistakeLogData";

vi.mock("server-only", () => ({}));
const fetched = vi.hoisted(() => vi.fn());
vi.mock("@/lib/portal/sittings-actions", () => ({ actionEarlierSittings: fetched }));
vi.mock("./MistakeLogMore", () => ({ useMistakeMore: () => ({ play: vi.fn(), layer: null }) }));
import MistakeLog from "./MistakeLog";
import { NOT_LOADED, whole } from "./earlierSittings";
import { PortalDataProvider } from "./portalData";
import { useSaid } from "./say";

const SKILL = "Circles and radians";
const sitting = (n: number, day: number, right: boolean): RealSitting => ({
  id: `r:${n}`,
  day,
  mode: "daily",
  name: `Set ${n}`,
  at: 0,
  asked: [
    {
      id: `r:${n}:0`,
      questionId: `q${n}`,
      skill: SKILL,
      right,
      seconds: 60,
      picked: 0,
      sample: { prompt: "", choices: [], answer: 0, why: "" },
      bookmarked: false,
      flagged: false,
    },
  ],
});
const before = { practice: "2026-12-01T00:00:00Z", exams: null };
const miss = (n: number) => ({ id: `q${n}`, skill: SKILL, modes: ["daily" as const] });
const student = { days: 9, today: "2026-12-28", exams: [], now: 0, testIn: null, label: "" };

function Said() {
  return <p>{useSaid()?.text}</p>;
}
const open = (read: SittingsRead) =>
  act(async () => {
    const data = {
      student,
      sittingsLater: Promise.resolve(read),
      planId: "pro",
      access: { questionsLeft: null },
      today: { dailyDone: true },
    } as unknown as PortalData;
    render(
      <PortalDataProvider data={data}>
        <Said />
        <Suspense>
          <MistakeLog
            rail
            student={data.student}
            flags={false}
            onSkill={() => undefined}
            onTrail={() => undefined}
          />
        </Suspense>
      </PortalDataProvider>
    );
  });
const press = (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
/** What the mistake set says it holds. */
const set = () =>
  screen.getByRole("region", { name: "Mistake set" }).querySelector("p")!.textContent;
const sessions = async () => {
  await press("To fix");
  await press("Sessions");
  await press("Year");
};

afterEach(cleanup);
beforeEach(() => fetched.mockReset());

it("counts the mistakes of sittings that were never sent", async () => {
  const left = Array.from({ length: 1115 }, (_, n) => miss(n));
  await open({
    sittings: [sitting(1, 9, false)],
    failed: false,
    earlier: before,
    mistakes: { left, fixed: [], gone: [] },
  });
  expect(set()).toBe("10 mistakes from earlier days, shuffled");
});

it("Show earlier brings the mistakes from earlier work, past a page with none, and no further back than asked", async () => {
  await open({
    sittings: [sitting(3, 9, true), sitting(4, 7, true)],
    failed: false,
    earlier: before,
    mistakes: { left: [miss(1)], fixed: [], gone: [] },
  });
  await press("Day");
  expect(screen.queryByRole("button", { name: "Show earlier" })).toBeNull();
  await press("Year");
  const older = { ...before, practice: "2026-11-01T00:00:00Z" };
  fetched
    .mockResolvedValueOnce({ sittings: [sitting(2, 5, true)], earlier: older })
    .mockResolvedValueOnce({ sittings: [sitting(1, 2, false)], earlier: null });
  await press("Show earlier");
  expect(fetched.mock.calls.map(([asked]) => asked.before)).toEqual([before, older]);
  expect(fetched.mock.calls[0][0]).toMatchObject({ today: "2026-12-28", days: 9 });
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Show earlier" })).toBeNull();
});

it("says so when they did not load, and can be pressed again", async () => {
  await open({
    sittings: [sitting(3, 9, true)],
    failed: false,
    earlier: before,
    mistakes: { left: [], fixed: [], gone: [] },
  });
  fetched.mockResolvedValueOnce(null);
  await sessions();
  await press("Show earlier");
  expect(screen.getByText(NOT_LOADED)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Show earlier" }).hasAttribute("disabled")).toBe(false);
});

it("holds back an exam older than the practice sent, until the practice reaches it", async () => {
  const began = (n: number, day: number, at: string): RealSitting => ({
    ...sitting(n, day, false),
    began: at,
  });
  const exam = { ...began(2, 4, "2026-11-10T00:00:00Z"), id: "e:2", mode: "exam" as const };
  await open({
    sittings: [began(4, 9, "2026-12-01T00:00:00Z"), exam],
    failed: false,
    earlier: { practice: "2026-12-01T00:00:00Z", exams: "2026-11-10T00:00:00Z" },
    mistakes: { left: Array.from({ length: 14 }, (_, n) => miss(n)), fixed: [], gone: [] },
  });
  const rows = () => screen.getAllByRole("listitem").length;
  await sessions();
  expect(rows()).toBe(1);
  expect(set()).toBe("10 mistakes from earlier days, shuffled");
  fetched.mockResolvedValueOnce({
    sittings: [began(3, 6, "2026-11-20T00:00:00Z"), began(1, 2, "2026-11-01T00:00:00Z")],
    earlier: { practice: "2026-11-01T00:00:00Z", exams: null },
  });
  await press("Show earlier");
  // only the practice was behind; the one from before the exams' own end now waits for them
  expect(fetched.mock.calls[0][0].before).toEqual({
    practice: "2026-12-01T00:00:00Z",
    exams: null,
  });
  expect(rows()).toBe(3);
  fetched.mockResolvedValueOnce({ sittings: [], earlier: null });
  await press("Show earlier");
  expect(fetched.mock.calls[1][0].before).toEqual({
    practice: null,
    exams: "2026-11-10T00:00:00Z",
  });
  expect(rows()).toBe(4);
});

it("a list with nothing earlier is shown whole", () => {
  const all = [{ ...sitting(1, 9, true), began: "2026-12-01T00:00:00Z" }, sitting(2, 3, true)];
  expect(whole(all, null)).toEqual(all);
});
