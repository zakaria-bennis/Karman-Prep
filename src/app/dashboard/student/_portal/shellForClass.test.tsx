// @vitest-environment jsdom
// A first visit made for a class: its boxes wait, and the page (with the class on it) must not wait for the boxes. It
// stood empty for as long as the class lasted (found 2027-01-01).
import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ classes: [] as { at: number; ends: number }[] }));
vi.mock("server-only", () => ({}));
vi.mock("./portalData", async (real) => ({
  ...(await real<typeof import("./portalData")>()),
  usePortalData: () => ({
    planId: "cohort",
    student: { today: 1 },
    today: { shared: 1 },
    homework: { classes: m.classes },
  }),
}));
vi.mock("./Homework", () => ({ default: () => <p>The homework</p> }));
vi.mock("./Library", () => ({
  default: () => null,
  DomainPage: () => null,
  LevelPage: () => null,
}));
vi.mock("./LibraryHero", () => ({ default: () => null }));
vi.mock("./StreakSaverAsk", () => ({ StreakSaverAsk: () => <p>The saver</p> }));
vi.mock("./lazyTabs", () => ({}));
import { ShellPage } from "./ShellPage";

const MIN = 60_000;
const show = (waiting: { welcome: boolean; entering: boolean }) =>
  render(
    <ShellPage
      {...({
        page: "homework",
        menu: { rail: ["homework"], today: false },
        dir: { current: 1 },
        shownTrail: null,
        ...waiting,
      } as unknown as ComponentProps<typeof ShellPage>)}
    />
  );
afterEach(cleanup);

it.each([
  { welcome: true, entering: false },
  { welcome: false, entering: true },
])("%o: the page is there when a class is on, and no box with it", (waiting) => {
  const at = Date.now() - 10 * MIN;
  m.classes = [{ at, ends: at + 60 * MIN }];
  show(waiting);
  expect(screen.getByText("The homework")).toBeTruthy();
  expect(screen.queryByText("The saver")).toBeNull();
  cleanup();
  m.classes = [];
  show(waiting);
  expect(screen.queryByText("The homework")).toBeNull();
});
