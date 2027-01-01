// @vitest-environment jsdom
// The next class or session: what a screen reader hears before its door is open, and once it is.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const clock = vi.hoisted(() => ({ now: 0 }));
vi.mock("./homeworkMotion", async (actual) => ({
  ...(await actual<typeof import("./homeworkMotion")>()),
  useClock: () => clock.now,
  calm: () => true,
}));
import { ClassButton } from "./HomeworkBuddy";
import type { HomeworkDay } from "./homeworkData";

afterEach(cleanup);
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
  const { container } = render(<ClassButton day={day(0)} />);
  expect(screen.getByRole("button")).toHaveAccessibleName("Join session, 10:00 AM");
  expect(container.querySelector('path[d^="M5 12h13"]')).not.toBeNull();
});
