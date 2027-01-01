// @vitest-environment jsdom
// What a student reads beside their days: the week has their class in it, a lock says why, the exam's date says
// what it is, and one of a thing is one.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./SchedulePhoto", () => ({ default: () => null }));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("@/app/dashboard/calendar-feed-actions", () => ({ getCalendarFeedLinks: vi.fn() }));
const { WeekDays } = await import("./HomeworkWeek");
const { PortalDataProvider } = await import("./portalData");
const { Item } = await import("./HomeworkBits");
const { ExamOpens } = await import("./TodayParts");
const { Hours } = await import("./ScheduleBits");
const { joinClassSchema } = await import("@/lib/portal/settings-schemas");
afterEach(cleanup);

type Days = Parameters<typeof WeekDays>[0]["days"];
const day = (from: number, over: object) =>
  ({ from, date: new Date(2027, 0, 4 + from), work: [], ...over }) as unknown as Days[number];

it("the week names the class or session of a day, and says when nothing is due", () => {
  render(
    <WeekDays
      days={[day(0, { class: "4:00 PM" }), day(1, { class: "5:30 PM", session: true }), day(2, {})]}
      onDay={() => {}}
    />
  );
  expect(screen.getByText("4:00 PM").parentElement?.textContent).toBe("Class 4:00 PM");
  expect(screen.getByText("5:30 PM").parentElement?.textContent).toBe("Session 5:30 PM");
  expect(screen.getAllByText("Nothing due")).toHaveLength(1);
});

it("a lock on a piece says why: carried over by the plan, or closed by the class", () => {
  const work = (task?: object) =>
    ({
      id: "a",
      name: "Linear functions",
      much: "10 questions",
      sort: "skill",
      kind: "math",
      state: "closed",
      task,
    }) as unknown as Parameters<typeof Item>[0]["work"];
  render(<Item work={work({ kind: "set" })} />);
  expect(screen.getByText("Carried over")).toBeTruthy();
  cleanup();
  render(<Item work={work()} />);
  expect(screen.getByText("Closed")).toBeTruthy();
  expect(screen.queryByText("Carried over")).toBeNull();
});

it("the exam's clock says what it counts to", () => {
  const now = new Date(2027, 0, 1, 12).getTime();
  const said = (at: Date) =>
    render(<ExamOpens at={at.getTime()} now={now} />).container.textContent;
  expect(said(new Date(2027, 0, 3))).toBe("Opens Sunday");
  expect(said(new Date(2027, 0, 17))).toBe("Opens Jan 17");
});

it("one hour and one session are said as one", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  const hours = (left: number) =>
    render(
      <Hours
        left={left}
        booked={0}
        used={0}
        cheer={0}
        account={{ pack: "private-10", sessions: [], moves: [] } as never}
        onBuy={() => {}}
      />
    ).container;
  const one = hours(1);
  expect(one.textContent).toContain("hour left");
  expect(one.querySelector("[aria-label*='1 hour free']")).toBeTruthy();
  cleanup();
  const two = hours(2);
  expect(two.textContent).toContain("hours left");
  expect(two.textContent).not.toMatch(/\b1 sessions\b/);
  vi.unstubAllGlobals();
});

it("a class code with letters it never has is told so, not that it is too short", () => {
  const asked = joinClassSchema.safeParse({ code: "LKO30Q" });
  expect(asked.success).toBe(false);
  expect(asked.error?.issues[0].message).toContain("never use I, O, 0 or 1");
});

it("work that could not be opened yet was not missed", () => {
  const work = { id: "a", name: "Drill", much: "", sort: "skill", kind: "math", state: "missing" };
  const { container } = render(
    <PortalDataProvider data={{ viewer: "a" } as never}>
      <Item work={work as never} onStart={() => {}} />
    </PortalDataProvider>
  );
  expect(screen.getByText("Not open yet")).toBeTruthy();
  expect(container.querySelector('[data-sign="missing"]')).toBeNull();
  expect(container.textContent).not.toContain("Missing");
});
