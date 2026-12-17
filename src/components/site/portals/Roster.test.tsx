// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import Roster from "./Roster";
import { WALL } from "./sample";

// The figures filter the wall without moving anything (coordinator, 2026-12-17): every tile stays in
// the page, the ones a figure does not name are faded and hidden from a screen reader, and a phone's
// first twelve always hold every student a figure singles out.
beforeAll(() => {
  window.matchMedia = ((q: string) => ({ matches: true, media: q })) as typeof window.matchMedia;
});

const wall = (kind: "school" | "tutor") =>
  render(
    <Roster
      kind={kind}
      count={WALL}
      seed={kind === "school" ? 3 : 7}
      groups={
        kind === "school" ? ["Period 2", "Period 4", "Period 6"] : ["Class", "Private", "Class"]
      }
      showAll="Show all {n}"
      heading="Figures"
      sample="Made up."
    >
      <p>Words</p>
    </Roster>
  );

const figure = (c: HTMLElement, label: string) =>
  [...c.querySelectorAll<HTMLButtonElement>(".kpw-figs button")].find(
    (b) => b.querySelector("span")?.textContent === label
  )!;

describe.each([
  ["school", ["On track", "Stuck", "Quiet"], ["Stuck", "Quiet"]],
  ["tutor", ["Slipping", "Private", "Class"], ["Quiet"]],
] as const)("the %s wall", (kind, labels, singled) => {
  it("keeps every tile on a press, fades the rest and hides them from a screen reader", () => {
    const { container: c } = wall(kind);
    const tiles = () => [...c.querySelectorAll("li.kpw-tile")];
    for (const label of labels) {
      fireEvent.click(figure(c, label));
      const n = Number(figure(c, label).querySelector("b")!.textContent);
      expect(tiles()).toHaveLength(WALL);
      const lit = tiles().filter((t) => !t.hasAttribute("data-dim"));
      expect(lit).toHaveLength(n);
      for (const t of tiles())
        expect(t.getAttribute("aria-hidden") === "true").toBe(t.hasAttribute("data-dim"));
      // the same figure again brings everyone back
      fireEvent.click(figure(c, label));
      expect(tiles().filter((t) => t.hasAttribute("data-dim"))).toHaveLength(0);
    }
  });

  it("shows a phone twelve that hold everyone a figure singles out", () => {
    const { container: c } = wall(kind);
    const first = [...c.querySelectorAll("li.kpw-tile:not([data-later])")];
    expect(first).toHaveLength(12);
    const pills = [...c.querySelectorAll("li.kpw-tile .kpw-pill")].map((p) => p.textContent);
    const singledOut = new Set(
      [...c.querySelectorAll("li.kpw-tile")].filter((t) =>
        [...t.querySelectorAll(".kpw-pill")].some((p) => singled.includes(p.textContent as never))
      )
    );
    expect(pills.length).toBeGreaterThan(0);
    expect(singledOut.size).toBeGreaterThan(0);
    for (const t of singledOut) expect(t.hasAttribute("data-later")).toBe(false);
  });
});
