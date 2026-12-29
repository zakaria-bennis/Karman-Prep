// @vitest-environment jsdom
// The Skills page's shelves (founder's pick, 2026-12-27): a computer shows every shelf at once; on a phone a folder is a
// bar that says what it holds and whether it is open, the first one open on a fresh arrival, and the ones a student left
// open still open when they come back. A domain's own page (Library.tsx) shows the same shelves, all closed at first.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FOLDERS72 } from "@/lib/skills/folders";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { NextSet } from "@/lib/skills/next-set";
import { buildSkills, SECTIONS, type Section } from "./skills72";

const start = vi.fn();
const next = { now: null as NextSet | null };
vi.mock("server-only", () => ({}));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
vi.mock("./useNextSets", () => ({
  useNextSets: () => ({
    next: { Math: next.now, "Reading and Writing": next.now },
    start: (...a: unknown[]) => start(...a),
    layer: null,
  }),
}));
vi.mock("./practice", () => ({
  Icon: () => null,
  Today: () => null,
  Modes: () => null,
  EndlessButton: () => <button type="button">Endless mode</button>,
  TrialButton: () => <button type="button">Time trial</button>,
}));
vi.mock("./Workshops", () => ({ WorkshopBanner: () => null }));
vi.mock("./GrammarLessons", () => ({ GrammarLessons: () => <section aria-label="Grammar" /> }));

const { LibrarySkills } = await import("./LibrarySkills");
const { DomainPage } = await import("./Library");
const { cameBack, settled } = await import("./folders/left-open");

const wide = { now: true };
beforeEach(() => {
  sessionStorage.clear();
  Element.prototype.scrollIntoView = () => {};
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

const onSkill = vi.fn();
const set = (name: string) => {
  const s = SKILLS72.find((x) => x.name === name)!;
  return { skillId: s.id, name: s.name, planned: true } as unknown as NextSet;
};
const show = (section: Section, name: string) => {
  next.now = set(name);
  return render(<LibrarySkills section={section} onSkill={onSkill} />);
};
const folder = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}, \\d`) });

it("opens with only the first folder open", () => {
  wide.now = false;
  show("Math", "Quadratic graphs");
  expect(folder("Expressions")).toHaveAttribute("aria-expanded", "true");
  expect(folder("Quadratics")).toHaveAttribute("aria-expanded", "false");
  expect(folder("Quadratics")).toHaveAccessibleName(/^Quadratics, 4 skills/);
  expect(screen.queryByText("Start here")).toBeNull();
});

it("a folder's chevron points right while it is closed and down while it is open, with no word beside it", () => {
  wide.now = false;
  show("Math", "Quadratic graphs");
  for (const head of document.querySelectorAll('[data-part="head"]')) {
    const chevron = head.querySelector<SVGElement>('[data-part="chevron"]')!;
    const open = head.getAttribute("aria-expanded") === "true";
    expect(chevron.style.transform).toBe(open ? "rotate(90deg)" : "rotate(0deg)");
    expect(head).not.toHaveTextContent(/Open|Close/);
  }
});

it("a computer shows every shelf of the chosen domain, and any other domain is one press away", () => {
  wide.now = true;
  show("Math", "Quadratic graphs");
  const four = within(screen.getByRole("navigation", { name: "Domains" }));
  expect(four.getByRole("button", { name: /^Advanced Math/ })).toHaveAttribute("aria-current");
  // five shelves, and Up next over them
  expect(screen.getAllByRole("region")).toHaveLength(6);
  const shelf = within(screen.getByRole("region", { name: "Quadratics" }));
  fireEvent.click(shelf.getByRole("button", { name: "Start Solving quadratic equations" }));
  expect(start.mock.lastCall![0]).toMatchObject({ name: "Solving quadratic equations" });
  fireEvent.click(four.getByRole("button", { name: /^Geometry and Trigonometry/ }));
  expect(screen.queryByRole("region", { name: "Quadratics" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Circles and radians/ }));
  expect(onSkill).toHaveBeenLastCalledWith(
    expect.objectContaining({ name: "Circles and radians", domain: "Geometry and Trigonometry" })
  );
  cleanup();
  // back from the skill's page: the same domain, at that skill
  show("Math", "Quadratic graphs");
  expect(document.activeElement).toHaveTextContent("Circles and radians");
  expect(cameBack()).toBeNull();
});

it("opens and closes a folder, and its rows are out of reach while it is closed", () => {
  wide.now = false;
  show("Math", "Quadratic graphs");
  const rows = () => document.getElementById(folder("Quadratics").getAttribute("aria-controls")!)!;
  expect(rows()).toHaveAttribute("inert");
  fireEvent.click(folder("Quadratics"));
  expect(folder("Quadratics")).toHaveAttribute("aria-expanded", "true");
  expect(rows()).not.toHaveAttribute("inert");
  fireEvent.click(
    within(rows()).getByRole("button", { name: "Start Solving quadratic equations" })
  );
  expect(start.mock.lastCall![0]).toMatchObject({ name: "Solving quadratic equations" });
  fireEvent.click(within(rows()).getByRole("button", { name: /^Solving quadratic equations/ }));
  expect(onSkill).toHaveBeenLastCalledWith(
    expect.objectContaining({ name: "Solving quadratic equations", domain: "Advanced Math" })
  );
  fireEvent.click(folder("Quadratics"));
  expect(rows()).toHaveAttribute("inert");
});

it("remembers what was left open during the visit", () => {
  wide.now = false;
  show("Math", "Quadratic graphs");
  fireEvent.click(screen.getByRole("button", { name: /^Geometry and Trigonometry/ }));
  fireEvent.click(folder("Circles"));
  fireEvent.click(folder("Area and volume"));
  cleanup();
  show("Math", "Quadratic graphs");
  expect(folder("Circles")).toHaveAttribute("aria-expanded", "true");
  expect(folder("Area and volume")).toHaveAttribute("aria-expanded", "false");
});

it("comes back from a skill to its folder, open, at that skill", () => {
  wide.now = false;
  show("Math", "Quadratic graphs");
  fireEvent.click(screen.getByRole("button", { name: /^Geometry and Trigonometry/ }));
  fireEvent.click(folder("Circles"));
  fireEvent.click(screen.getByRole("button", { name: /^Circles and radians/ }));
  cleanup();
  show("Math", "Quadratic graphs");
  expect(folder("Circles")).toHaveAttribute("aria-expanded", "true");
  expect(document.activeElement).toHaveTextContent("Circles and radians");
  // once only
  expect(cameBack()).toBeNull();
});

it("a domain's page has its folders as closed bars, and comes back to the skill opened there", () => {
  wide.now = false;
  settled();
  const [algebra] = buildSkills().Math;
  const onDomain = vi.fn();
  const page = () =>
    render(<DomainPage section="Math" domain={algebra} onDomain={onDomain} onOpen={onSkill} />);
  page();
  const heads = [...document.querySelectorAll('[data-part="head"]')];
  expect(heads.length).toBeGreaterThan(3);
  for (const head of heads) expect(head).toHaveAttribute("aria-expanded", "false");
  // no filter over them, and the two ways to practice the whole domain
  expect(screen.queryByRole("group", { name: "Show" })).toBeNull();
  expect(screen.getByRole("button", { name: "Time trial" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Endless mode" })).toBeInTheDocument();
  // every domain of the subject stays on top, the open one marked, and any other is one press away
  const four = within(screen.getByRole("navigation", { name: "Domains" }));
  expect(four.getAllByRole("button")).toHaveLength(4);
  expect(four.getByRole("button", { name: /^Algebra/ })).toHaveAttribute("aria-current", "true");
  fireEvent.click(four.getByRole("button", { name: /^Algebra/ }));
  expect(onDomain).not.toHaveBeenCalled();
  fireEvent.click(four.getByRole("button", { name: /^Geometry and Trigonometry/ }));
  expect(onDomain).toHaveBeenCalledWith("Geometry and Trigonometry");
  fireEvent.click(folder("Inequalities"));
  const row = screen.getAllByRole("button").find((b) => b.dataset.skill && !b.closest("[inert]"))!;
  const name = row.dataset.skill!;
  fireEvent.click(row);
  expect(onSkill).toHaveBeenLastCalledWith(expect.objectContaining({ name, domain: "Algebra" }));
  cleanup();
  page();
  expect(folder("Inequalities")).toHaveAttribute("aria-expanded", "true");
  expect(document.activeElement).toHaveAttribute("data-skill", name);
});

it("measures the shelves for a new width, never for a list that only grew taller", () => {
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
  wide.now = false;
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

it("shows every skill of both subjects once, by its own name, in its domain", () => {
  wide.now = false;
  for (const section of SECTIONS) {
    show(section, SKILLS72.find((s) => s.section === section)!.name);
    const seen: string[] = [];
    for (const domain of within(screen.getByRole("navigation")).getAllByRole("button")) {
      fireEvent.click(domain);
      seen.push(
        ...[...document.querySelectorAll<HTMLElement>("li [data-skill]")].map(
          (x) => x.dataset.skill!
        )
      );
    }
    expect(seen.sort()).toEqual(
      SKILLS72.filter((s) => s.section === section)
        .map((s) => s.name)
        .sort()
    );
    cleanup();
  }
  expect(FOLDERS72.length).toBeGreaterThan(8);
});

it("has the skill to do next on top with its Start, whatever domain is open, and on a computer the six after it", () => {
  wide.now = true;
  show("Math", "Slope and rate of change");
  fireEvent.click(screen.getByRole("button", { name: /^Geometry and Trigonometry/ }));
  const strip = within(screen.getByRole("region", { name: "Up next" }));
  fireEvent.click(strip.getByRole("button", { name: "Start Slope and rate of change" }));
  expect(start.mock.lastCall![0]).toMatchObject({ name: "Slope and rate of change" });
  const rest = within(strip.getByRole("list", { name: "After that" })).getAllByRole("button");
  expect(rest).toHaveLength(6);
  fireEvent.click(rest[0]);
  expect(onSkill).toHaveBeenLastCalledWith(expect.objectContaining({ domain: "Algebra" }));
  cleanup();
  wide.now = false;
  show("Math", "Slope and rate of change");
  expect(screen.getByRole("region", { name: "Up next" })).toHaveTextContent("Slope and rate");
  expect(screen.queryByRole("list", { name: "After that" })).toBeNull();
});
