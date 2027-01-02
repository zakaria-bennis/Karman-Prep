// @vitest-environment jsdom
// The workshops a student sees (founder, 2026-12-27): five at most, the next ones first, each once, each with
// what it is about, when it is, and who teaches it.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ workshops: [] as unknown[], planId: "pro" }));
const spot = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: refresh }) }));
vi.mock("./portalData", () => ({
  usePortalData: () => ({ workshops: t.workshops, planId: t.planId }),
}));
vi.mock("@/components/student-portal/calendar/actions", () => ({ actionSetEventSpot: spot }));

import { workshopOf } from "@/lib/portal/homework";
import { NextWorkshop } from "./TodayParts";
import { UpcomingWorkshops, WorkshopBanner } from "./Workshops";

const made = (n: number, title: string, teacher: string | null = "Zaynab") =>
  workshopOf(
    {
      id: `w${n}`,
      title,
      start: `2999-01-0${n}T23:00:00Z`,
      end: `2999-01-0${n}T23:59:00Z`,
      teacher: teacher ? { name: teacher, photo: null } : null,
      joinUrl: null,
      saved: false,
    },
    [],
    "America/Chicago"
  );

let device: string;
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
beforeEach(() => {
  device = "America/Chicago";
  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(
    () => ({ timeZone: device }) as Intl.ResolvedDateTimeFormatOptions
  );
  // a topic of neither side alone belongs to both, and was listed twice for it
  t.workshops = [1, 2, 3, 4, 5, 6, 7].map((n) => made(n, `Pacing ${n}`));
});

it("lists the next five, each once, with its topic, its time and its teacher", () => {
  render(<UpcomingWorkshops />);
  fireEvent.click(screen.getByRole("button", { name: "See upcoming workshops" }));
  const rows = screen.getAllByRole("listitem");
  expect(rows.map((r) => within(r).getByText(/^Pacing/).textContent)).toEqual(
    [1, 2, 3, 4, 5].map((n) => `Pacing ${n}`)
  );
  expect(within(rows[0]).getByText("Jan")).toBeInTheDocument();
  expect(within(rows[0]).getByText(/^Tuesday, 5:00/)).toBeInTheDocument();
  expect(within(rows[0]).getByText("Taught by Zaynab")).toBeInTheDocument();
});

it("says its hour where the student is now, as their class does, and not where the account was made", () => {
  device = "America/New_York";
  render(<NextWorkshop where="side" />);
  expect(screen.getByText(/Tuesday, January 1, 6:00/)).toBeInTheDocument();
});

it("shows the next one on Today, and one with no teacher yet without a teacher's line", () => {
  t.workshops = [made(1, "Pacing", null)];
  render(<NextWorkshop where="side" />);
  expect(screen.getByText("Pacing")).toBeInTheDocument();
  expect(screen.queryByText(/Taught by/)).toBeNull();
});

it("says nothing of workshops on Today to a plan without them, and None planned yet to one that has them", () => {
  t.workshops = [];
  t.planId = "free";
  const ui = render(<NextWorkshop where="side" />);
  expect(ui.container).toBeEmptyDOMElement();
  t.planId = "pro";
  ui.rerender(<NextWorkshop where="side" />);
  expect(screen.getByText("None planned yet")).toBeInTheDocument();
});

it("shows each side of the Library its own next workshop", () => {
  t.workshops = [made(1, "Reading graphs in passages"), made(2, "Mental math")];
  render(<WorkshopBanner section="Math" />);
  expect(screen.getByText("Mental math")).toBeInTheDocument();
});

it("the next workshop never wears the last one's You're in", () => {
  t.workshops = [{ ...made(1, "Mental math"), saved: true }, made(2, "Circles in the plane")];
  const ui = render(<WorkshopBanner section="Math" />);
  expect(screen.getByRole("button", { name: "You're in" })).toBeInTheDocument();
  // the first one is over, and the page's data is read again while it stays open
  t.workshops = t.workshops.slice(1);
  ui.rerender(<WorkshopBanner section="Math" />);
  expect(screen.getByText("Circles in the plane")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Sign up" })).toBeInTheDocument();
});

it("a sign-up that never reached us says so, and is not shown as saved", async () => {
  spot.mockRejectedValueOnce(new TypeError("fetch failed"));
  t.workshops = [made(1, "Mental math")];
  render(<WorkshopBanner section="Math" />);
  fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
  expect(await screen.findByText("That didn't save. Try again.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Sign up" })).toBeInTheDocument();
});

const soon = () => ({
  ...made(1, "Mental math"),
  saved: true,
  start: "2999-01-01T23:00:00Z",
  joinUrl: "https://zoom.example/w",
});

it("Join comes by itself on a page left open", () => {
  vi.useFakeTimers({ now: Date.parse("2999-01-01T22:20:00Z") });
  t.workshops = [soon()];
  render(<WorkshopBanner section="Math" />);
  expect(screen.getByRole("button", { name: "You're in" })).toBeInTheDocument();
  act(() => void vi.advanceTimersByTime(11 * 60_000));
  expect(screen.getByRole("link", { name: "Join" })).toHaveAttribute(
    "href",
    "https://zoom.example/w"
  );
});

it("a spot saved on an open page joins with the link the save answered with", async () => {
  vi.useFakeTimers({ now: Date.parse("2999-01-01T22:20:00Z") });
  spot.mockResolvedValueOnce({ ok: true, saved: true, joinUrl: "https://zoom.example/w" });
  t.workshops = [{ ...soon(), saved: false, joinUrl: null }];
  render(<WorkshopBanner section="Math" />);
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Sign up" })));
  expect(screen.queryByRole("link", { name: "Join" })).toBeNull();
  act(() => void vi.advanceTimersByTime(11 * 60_000));
  expect(screen.getByRole("link", { name: "Join" })).toHaveAttribute(
    "href",
    "https://zoom.example/w"
  );
});

it("a press the moment it opens joins, and never gives up the spot", () => {
  vi.useFakeTimers({ now: Date.parse("2999-01-01T22:29:50Z") });
  const opened = vi.spyOn(window, "open").mockReturnValue(null);
  spot.mockClear();
  t.workshops = [soon()];
  render(<WorkshopBanner section="Math" />);
  vi.setSystemTime(Date.parse("2999-01-01T22:30:01Z"));
  fireEvent.click(screen.getByRole("button", { name: "You're in" }));
  expect(opened.mock.calls[0][0]).toBe("https://zoom.example/w");
  expect(spot).not.toHaveBeenCalled();
  const join = screen.getByRole("link", { name: "Join" });
  // the second tap of a double tap opens no second tab, later a press does (fireEvent answers false when it was held)
  expect(fireEvent.click(join)).toBe(false);
  vi.setSystemTime(Date.parse("2999-01-01T22:30:09Z"));
  expect(fireEvent.click(join)).toBe(true);
});

it.each([
  ["in the Library", <WorkshopBanner key="b" section="Math" />],
  ["on Today", <NextWorkshop key="t" where="side" />],
])("%s, a spot that did not load says so and offers to try again", (_, page) => {
  t.workshops = [{ ...made(1, "Mental math"), saved: null }];
  render(page);
  expect(screen.queryByRole("button", { name: /Sign up|Register/ })).toBeNull();
  expect(screen.getByText("This didn't load. Try again in a moment.")).toBeInTheDocument();
  refresh.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(refresh).toHaveBeenCalled();
});
