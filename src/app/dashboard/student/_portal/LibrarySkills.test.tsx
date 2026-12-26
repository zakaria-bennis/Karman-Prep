// @vitest-environment jsdom
// The skills page's folders (founder, 2026-12-25): real buttons that say what they hold and whether they are open, the
// first one open on a fresh arrival, and the ones a student left open still open when they come back.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FOLDERS72 } from "@/lib/skills/folders";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { NextSet } from "@/lib/skills/next-set";
import { LibrarySkills } from "./LibrarySkills";
import { buildSkills, SECTIONS, type Section } from "./skills72";

const wide = { now: true };
beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: q.includes("min-width") && wide.now,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const onStart = vi.fn();
const onSkill = vi.fn();
const set = (name: string) => {
  const s = SKILLS72.find((x) => x.name === name)!;
  return { skillId: s.id, name: s.name, planned: true } as unknown as NextSet;
};
const show = (section: Section, next: string) =>
  render(
    <LibrarySkills
      section={section}
      domains={buildSkills()[section]}
      next={set(next)}
      still
      onStart={onStart}
      onSkill={onSkill}
      onWhole={vi.fn()}
      onBack={vi.fn()}
    />
  );
const folder = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}, \\d`) });

it.each([true, false])("opens with only the first folder open (computer: %s)", (computer) => {
  wide.now = computer;
  show("Math", "Quadratic graphs");
  expect(folder("Expressions")).toHaveAttribute("aria-expanded", "true");
  expect(folder("Quadratics")).toHaveAttribute("aria-expanded", "false");
  expect(folder("Quadratics")).toHaveAccessibleName(/^Quadratics, 4 skills/);
  expect(screen.queryByText("Start here")).toBeNull();
});

it.each([true, false])(
  "the motion has hold of the folders on arrival (computer: %s)",
  (computer) => {
    wide.now = computer;
    show("Math", "Quadratic graphs");
    // "Open" and "Close" lie over each other until it runs: each folder shows the one that is true
    for (const head of document.querySelectorAll('[data-part="head"]')) {
      const words = [...head.querySelectorAll<HTMLElement>('[data-part="word"]')];
      const open = head.getAttribute("aria-expanded") === "true";
      expect(words.map((w) => w.style.opacity)).toEqual(open ? ["0", "1"] : ["1", "0"]);
    }
  }
);

it("opens and closes a folder, and its rows are out of reach while it is closed", () => {
  wide.now = true;
  show("Math", "Quadratic graphs");
  const rows = () => document.getElementById(folder("Quadratics").getAttribute("aria-controls")!)!;
  expect(rows()).toHaveAttribute("inert");
  fireEvent.click(folder("Quadratics"));
  expect(folder("Quadratics")).toHaveAttribute("aria-expanded", "true");
  expect(rows()).not.toHaveAttribute("inert");
  fireEvent.click(
    within(rows()).getByRole("button", { name: "Start Solving quadratic equations" })
  );
  expect(onStart.mock.lastCall![0]).toMatchObject({ name: "Solving quadratic equations" });
  fireEvent.click(within(rows()).getByRole("button", { name: /^Solving quadratic equations/ }));
  expect(onSkill).toHaveBeenLastCalledWith(
    expect.objectContaining({ name: "Solving quadratic equations" }),
    "Advanced Math"
  );
  fireEvent.click(folder("Quadratics"));
  expect(rows()).toHaveAttribute("inert");
});

it.each([true, false])(
  "remembers what was left open during the visit (computer: %s)",
  (computer) => {
    wide.now = computer;
    show("Math", "Quadratic graphs");
    fireEvent.click(screen.getByRole("button", { name: /^Geometry and Trigonometry/ }));
    fireEvent.click(folder("Circles"));
    fireEvent.click(folder("Area and volume"));
    cleanup();
    show("Math", "Quadratic graphs");
    expect(folder("Circles")).toHaveAttribute("aria-expanded", "true");
    expect(folder("Area and volume")).toHaveAttribute("aria-expanded", "false");
  }
);

it("measures the folders for a new width, never for a list that only grew taller", () => {
  type Mark = { target: Element };
  let sized: (marks: Mark[]) => void = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(fn: (marks: Mark[]) => void) {
        sized = fn;
      }
      observe() {}
      disconnect() {}
    }
  );
  wide.now = true;
  show("Math", "Quadratic graphs");
  const head = folder("Quadratics");
  const host = head.closest("[data-part=folder]")!.parentElement!;
  const width = vi.spyOn(host, "clientWidth", "get").mockReturnValue(400);
  sized([{ target: host }]);
  const measured = vi.spyOn(window, "getComputedStyle");
  sized([{ target: host }]);
  expect(measured).not.toHaveBeenCalled();
  width.mockReturnValue(360);
  sized([{ target: host }]);
  expect(measured).toHaveBeenCalledTimes(1);
  // a larger text size makes a row taller without a new width
  sized([{ target: head }]);
  expect(measured).toHaveBeenCalledTimes(2);
  measured.mockRestore();
});

it("shows every skill of both subjects once, by its own name", () => {
  wide.now = false;
  for (const section of SECTIONS) {
    show(section, SKILLS72.find((s) => s.section === section)!.name);
    for (const s of SKILLS72.filter((x) => x.section === section))
      expect(
        screen
          .getAllByRole("button", { name: `Start ${s.name}`, hidden: true })
          .filter((b) => b.closest("li")),
        s.name
      ).toHaveLength(1);
    cleanup();
  }
  expect(FOLDERS72.length).toBeGreaterThan(8);
});
