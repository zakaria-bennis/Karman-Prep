// @vitest-environment jsdom
// The student menu before and after the screen is known (StudentNav.tsx): with `railNow` null the
// rail's list and the bar's are both drawn, marked for CSS, and the bar's pictures and lens are placed
// in shares of the bar, so they stand where they belong before any script measures it. Once known,
// one list only. Once the bar has measured itself its pictures are placed in pixels. jsdom applies no
// media queries and lays nothing out, so this checks what is drawn and how it is placed;
// first-paint.spec.ts and bar-turn.spec.ts check what a real browser shows.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("./shellBits", () => ({ Me: () => null, Unread: () => null }));
// jsdom lays nothing out: the bar is 360 wide once it measures itself (on a phone only, see below)
vi.mock("./useBar", async (real) => ({
  ...(await real<typeof import("./useBar")>()),
  useBarWidth: (_: unknown, rail: boolean) => (rail ? 0 : 360),
}));

import { StudentNav } from "./StudentNav";
import { menuOf } from "./plans";

afterEach(cleanup);
// the bar measures itself once the screen is known (useBar.ts); jsdom has no ResizeObserver
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const nav = (
  railNow: boolean | null,
  {
    plan = "practice",
    away = [],
    turned = false,
  }: Partial<{
    plan: "practice" | "cohort";
    away: ("mistakes" | "rewards")[];
    turned: boolean;
  }> = {}
) =>
  render(
    <StudentNav
      railNow={railNow}
      menu={menuOf(plan, false)}
      away={away}
      turned={turned}
      setTurned={() => {}}
      want="library"
      tucked={false}
      still
      go={() => {}}
      open={false}
      setOpen={() => {}}
      who="Maya"
      planName="Practice"
    />
  ).container;

const forms = (root: HTMLElement) =>
  [...root.querySelectorAll("ul[data-form]")].map((ul) => ul.getAttribute("data-form"));
const labels = (ul: Element | null) =>
  [...(ul?.querySelectorAll("li[data-item] button") ?? [])].map((b) =>
    b.getAttribute("aria-label")
  );

describe("StudentNav", () => {
  it("draws the rail's list and the bar's while the screen is not known", () => {
    const root = nav(null);
    expect(forms(root)).toEqual(["rail", "bar"]);
    expect(labels(root.querySelector('ul[data-form="rail"]'))).toEqual([
      "Library",
      "Progress",
      "Mistake Log",
      "Rewards",
    ]);
    // Practice's bar: More gives its place to the profile, since nothing is tucked away
    expect(labels(root.querySelector('ul[data-form="bar"]'))).toHaveLength(5);
  });

  it("places the bar's pictures and lens in shares of the bar before it is measured", () => {
    const bar = nav(null).querySelector('ul[data-form="bar"]')!;
    const items = [...bar.querySelectorAll<HTMLElement>("li[data-item]")];
    items.forEach((li, i) => {
      expect(li.style.width).toBe("20%");
      // the first picture sits at the bar's left end: no translate at all
      if (i > 0) expect(li.style.transform).toContain(`translateX(${i * 100}%)`);
      else expect(li.style.transform).toMatch(/^(none|translateX\(0%\))$/);
    });
    // the Library is the bar's middle picture, and the lens is under it
    const lens = bar.querySelector<HTMLElement>("li:not([data-item])")!;
    expect(lens.style.transform).toContain("translateX(200%)");
    expect(lens.style.width).toBe("20%");
    expect(bar.hasAttribute("data-placed")).toBe(false);
  });

  it("draws one list once the screen is known", () => {
    expect(forms(nav(true))).toEqual(["rail"]);
    expect(forms(nav(false))).toEqual(["bar"]);
  });

  // in shares, a picture's offset counts its own width, which changes as the bar turns (a fifth of
  // the bar, then a quarter), so it would bend off the straight path the lens takes in pixels
  it("places the bar's pictures in pixels once the bar has measured itself", () => {
    const at = (turned: boolean) => {
      const bar = nav(false, { plan: "cohort", away: ["mistakes", "rewards"], turned });
      expect(bar.querySelector("ul[data-placed]")).not.toBeNull();
      const items = [...bar.querySelectorAll<HTMLElement>("li[data-item]")];
      const more = items[4];
      cleanup();
      return { items, more };
    };
    const { items } = at(false);
    // Cohort's five, then Mistake Log, Rewards and Account waiting past the right edge
    expect(items).toHaveLength(8);
    items.forEach((li, i) => {
      expect(li.style.width).toBe("72px");
      if (i > 0) expect(li.style.transform).toContain(`translateX(${i * 72}px)`);
    });
    // turned: More at the left end, then the three it opened, each a quarter of the bar
    const { more } = at(true);
    expect(more.style.width).toBe("90px");
    expect(more.style.transform).toMatch(/^(none|translateX\(0px\))$/);
  });
});
