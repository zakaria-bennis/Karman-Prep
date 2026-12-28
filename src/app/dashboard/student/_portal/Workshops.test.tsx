// @vitest-environment jsdom
// The workshops a student sees (founder, 2026-12-27): five at most, the next ones first, each once, each with
// what it is about, when it is, and who teaches it.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ workshops: [] as unknown[] }));
const spot = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("./portalData", () => ({ usePortalData: () => ({ workshops: t.workshops }) }));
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

beforeEach(() => {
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

it("shows the next one on Today, and one with no teacher yet without a teacher's line", () => {
  t.workshops = [made(1, "Pacing", null)];
  render(<NextWorkshop where="side" />);
  expect(screen.getByText("Pacing")).toBeInTheDocument();
  expect(screen.queryByText(/Taught by/)).toBeNull();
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
