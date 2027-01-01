// @vitest-environment jsdom
// The next class or session: what a screen reader hears before its door is open, and once it is.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const clock = vi.hoisted(() => ({ now: 0 }));
vi.mock("./homeworkMotion", async (actual) => ({
  ...(await actual<typeof import("./homeworkMotion")>()),
  useClock: () => clock.now,
  calm: () => true,
}));
const fresh = vi.hoisted(() => vi.fn());
vi.mock("./useFreshPage", () => ({ useFreshPage: () => fresh }));
import { workshopJoin } from "@/lib/student/calendar";
import { ClassButton } from "./HomeworkBuddy";
import { doorShuts, lessonLines, nextLesson, realWeek, type HomeworkDay } from "./homeworkData";

afterEach(() => {
  cleanup();
  fresh.mockClear();
});
const at = new Date(2027, 0, 2, 10).getTime();
const day = (from: number) =>
  ({
    date: new Date(2027, 0, 2),
    from,
    class: "10:00 AM",
    classAt: at,
    session: 60,
    work: [],
  }) as unknown as HomeworkDay;

it("days before, it is the next session and when it opens: nothing to join, and no arrow", () => {
  clock.now = at - 2 * 86_400_000;
  const { container } = render(<ClassButton day={day(2)} />);
  const button = screen.getByRole("button");
  expect(button).toHaveAccessibleName("Next session, Saturday, 10:00 AM. Opens 5 min before.");
  expect(container.querySelector('path[d^="M5 12h13"]')).toBeNull();
});

it("at its time it is joined", () => {
  clock.now = at;
  const { container } = render(
    <ClassButton day={{ ...day(0), classJoin: "https://zoom.us/j/1" }} />
  );
  expect(screen.getByRole("button")).toHaveAccessibleName("Join session, 10:00 AM");
  expect(container.querySelector('path[d^="M5 12h13"]')).not.toBeNull();
});

it("a workshop is joined through the portal's own way in, which notes the press", () => {
  clock.now = at;
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const way = workshopJoin("w1", "https://zoom.us/j/9");
  render(
    <ClassButton
      day={{ ...day(0), session: undefined, workshop: true, classJoin: way } as HomeworkDay}
    />
  );
  const button = screen.getByRole("button");
  expect(button).toHaveAccessibleName("Join workshop, 10:00 AM");
  fireEvent.click(button);
  expect(open).toHaveBeenCalledWith("/api/workshops/w1/join", "_blank", "noopener,noreferrer");
  open.mockRestore();
});

it("a week away it is named with its date, so a Friday's next one is not read as today's", () => {
  clock.now = at - 7 * 86_400_000;
  render(<ClassButton day={day(7)} />);
  expect(screen.getByRole("button")).toHaveAccessibleName(
    /^Next session, Saturday, Jan 2, 10:00 AM/
  );
  expect(screen.getByRole("button")).toHaveTextContent("Saturday, Jan 2, 10:00 AM");
});

it("with no Zoom link it never says Join now: the reason stays, and a press looks again", () => {
  clock.now = at;
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const { container } = render(<ClassButton day={day(0)} />);
  const button = screen.getByRole("button");
  expect(button).toHaveAccessibleName("No Zoom link yet, session at 10:00 AM. Look again");
  expect(button).toHaveTextContent("No Zoom link yet. Ask your tutor.");
  expect(container.querySelector('path[d^="M5 12h13"]')).toBeNull();
  fireEvent.click(button);
  expect(fresh).toHaveBeenCalledTimes(1);
  expect(button).toHaveTextContent("Still no Zoom link. Ask your tutor.");
  expect(open).not.toHaveBeenCalled();
  open.mockRestore();
});

it("a double tap opens Zoom once; a press later opens it again", () => {
  clock.now = at;
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const time = vi.spyOn(Date, "now").mockReturnValue(at);
  render(<ClassButton day={{ ...day(0), classJoin: "https://zoom.us/j/1" }} />);
  const button = screen.getByRole("button");
  fireEvent.click(button);
  time.mockReturnValue(at + 300);
  fireEvent.click(button);
  expect(open).toHaveBeenCalledTimes(1);
  time.mockReturnValue(at + 4000);
  fireEvent.click(button);
  expect(open).toHaveBeenCalledTimes(2);
  time.mockRestore();
  open.mockRestore();
});

it("a workshop they signed up for stands on its day; one they did not, does not", () => {
  const at5 = (hour: number) => new Date(2027, 0, 1, hour).toISOString();
  const spot = (hour: number, saved: boolean) => ({
    start: at5(hour),
    end: at5(hour + 1),
    saved,
    joinUrl: "https://zoom.us/j/7",
  });
  const classes = [
    { from: 0, time: "7:00 PM", at: Date.parse(at5(19)) },
    { from: 4, time: "7:00 PM", at: new Date(2027, 0, 5, 19).getTime() },
  ];
  const week = (spots: ReturnType<typeof spot>[], held = classes) =>
    realWeek(0, { work: [], classes: held }, new Date(2027, 0, 1), spots);
  const days = week([spot(17, true), spot(20, false)]);
  expect(lessonLines(days[5])).toEqual(["Workshop at 5:00 PM", "Class at 7:00 PM"]);
  expect(days.filter((d) => d.workshop)).toHaveLength(1);

  // and the card that says what is next says it, with its own half hour before and its own end
  const only = week([spot(17, true)], [])[5];
  clock.now = Date.parse(at5(17)) - 31 * 60_000;
  const { unmount } = render(<ClassButton day={only} />);
  expect(screen.getByText("Next workshop")).toBeInTheDocument();
  unmount();
  clock.now = Date.parse(at5(17)) - 29 * 60_000;
  render(<ClassButton day={only} />);
  expect(screen.getByText("Workshop starts soon")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Join workshop, 5:00 PM" })).toBeInTheDocument();
  expect(doorShuts(only)).toBe(Date.parse(at5(18)));
});

it("back on the page while it is live, the page is read again: its tutor may have ended it", () => {
  clock.now = at - 2 * 86_400_000;
  render(<ClassButton day={day(2)} />);
  fireEvent(document, new Event("visibilitychange"));
  expect(fresh).not.toHaveBeenCalled();
  cleanup();
  clock.now = at;
  render(<ClassButton day={day(0)} />);
  fireEvent(document, new Event("visibilitychange"));
  expect(fresh).toHaveBeenCalledTimes(1);
});

it("left open beside a live session it looks again by itself, and a class's page does not", () => {
  vi.useFakeTimers();
  fresh.mockClear();
  clock.now = at;
  const { unmount } = render(<ClassButton day={day(0)} />);
  vi.advanceTimersByTime(4 * 60_000);
  expect(fresh).toHaveBeenCalledTimes(2);
  unmount();
  render(<ClassButton day={{ ...day(0), session: undefined } as HomeworkDay} />);
  vi.advanceTimersByTime(4 * 60_000);
  expect(fresh).toHaveBeenCalledTimes(2);
  vi.useRealTimers();
});

it("is gone the moment its door shuts, never the next one at 00h 00m 00s", () => {
  clock.now = at + 3 * 3_600_000;
  render(<ClassButton day={day(0)} />);
  expect(screen.queryByRole("button")).toBeNull();
});

it("a second session on one day is next once the first is over", () => {
  const today = new Date(2027, 0, 2);
  const session = (hour: number, joinUrl: string, from = 0) => ({
    from,
    time: "",
    at: new Date(2027, 0, 2 + from, hour).getTime(),
    joinUrl,
    minutes: 60,
  });
  const classes = [session(10, "one"), session(16, "two"), session(10, "tomorrow", 1)];
  const days = [0, 1].flatMap((w) => realWeek(w, { work: [], classes }, today));
  const joins = (hour: number) =>
    nextLesson(days, new Date(2027, 0, 2, hour, 30).getTime())?.classJoin;
  expect([joins(9), joins(11), joins(17)]).toEqual(["one", "two", "tomorrow"]);
  expect(lessonLines(days.find((d) => d.from === 0)!)).toEqual([
    "Session at 10:00 AM",
    "Session at 4:00 PM",
  ]);
});

it("a class goes by its own end: soon, live, maybe still on for a little, then gone", () => {
  const MIN = 60_000;
  const klass = { ...day(0), session: undefined, classEnds: at + 60 * MIN } as HomeworkDay;
  const says = (minute: number) => {
    clock.now = at + minute * MIN;
    const text = render(<ClassButton day={klass} />).container.querySelector("small")?.textContent;
    cleanup();
    return text;
  };
  expect([-10, -3, 20, 65].map(says)).toEqual([
    "Next class",
    "Class starts soon",
    "Class is live",
    "Class may still be on",
  ]);
  const next = (minute: number) => nextLesson([klass], at + minute * MIN);
  expect([next(74), next(76)]).toEqual([klass, undefined]);
});
