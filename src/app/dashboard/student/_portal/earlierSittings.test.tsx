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
import { NOT_LOADED } from "./earlierSittings";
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
const press = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));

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
  expect(screen.getByText("1115 left to fix")).toBeTruthy();
});

it("brings the earlier sittings, past a page with nothing asked for, until the first", async () => {
  await open({
    sittings: [sitting(3, 9, true)],
    failed: false,
    earlier: before,
    mistakes: { left: [miss(1)], fixed: [], gone: [] },
  });
  await press("Missed");
  expect(screen.getByText("Nothing in your latest work")).toBeTruthy();
  const older = { ...before, practice: "2026-11-01T00:00:00Z" };
  fetched
    .mockResolvedValueOnce({ sittings: [sitting(2, 5, true)], earlier: older })
    .mockResolvedValueOnce({ sittings: [sitting(1, 2, false)], earlier: null });
  await press("Show earlier");
  expect(fetched.mock.calls.map(([asked]) => asked.before)).toEqual([before, older]);
  expect(fetched.mock.calls[0][0]).toMatchObject({ today: "2026-12-28", days: 9 });
  expect(screen.queryByText("Nothing in your latest work")).toBeNull();
  expect(screen.queryByRole("button", { name: "Show earlier" })).toBeNull();
  await press("Sessions");
  expect(screen.getAllByText(/^Set \d$|^Daily 10$/).length).toBeGreaterThanOrEqual(3);
});

it("says so when they did not load, and can be pressed again", async () => {
  await open({
    sittings: [sitting(3, 9, true)],
    failed: false,
    earlier: before,
    mistakes: { left: [], fixed: [], gone: [] },
  });
  fetched.mockResolvedValueOnce(null);
  await press("Show earlier");
  expect(screen.getByText(NOT_LOADED)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Show earlier" }).hasAttribute("disabled")).toBe(false);
});
