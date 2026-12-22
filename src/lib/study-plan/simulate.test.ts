// Seven made-up students through eight weeks (the design, 2026-12-22): the plan reacts to each.
import { describe, expect, it } from "vitest";
import { skill72 } from "@/lib/skills/ids72";
import { DAILY_THINGS, MOST_THINGS } from "./engine";
import { MADE_UP, simulate, type SimDay } from "./simulate";

const DAYS = 56;
const run = Object.fromEntries(
  MADE_UP.map((who) => [who.name, simulate(who, "2026-12-26", DAYS)])
) as Record<string, SimDay[]>;
const given = (name: string) => run[name].flatMap((d) => d.tasks.filter((t) => t.since === d.day));
const share = (name: string, is: (t: ReturnType<typeof given>[number]) => boolean) => {
  const skills = given(name).filter((t) => t.type !== "cards");
  return skills.filter(is).length / skills.length;
};

describe("eight weeks of the plan", () => {
  it("never passes eight things or asks one skill two days running", () => {
    for (const days of Object.values(run))
      days.forEach((d, i) => {
        expect(d.tasks.length + DAILY_THINGS).toBeLessThanOrEqual(MOST_THINGS);
        const before = new Set(run && i ? days[i - 1].tasks.map((t) => t.skillId) : []);
        const again = d.tasks.filter(
          (t) =>
            t.since === d.day &&
            before.has(t.skillId) &&
            // a pack left undone is offered again
            t.type !== "cards" &&
            // the set that tries yesterday's lesson is meant to
            !t.why.startsWith("Try the lesson")
        );
        expect(again).toEqual([]);
      });
  });

  it("leans to the weak section, and never leaves the other", () => {
    const math = share("Weak in Math", (t) => skill72(t.skillId)?.section === "Math");
    expect(math).toBeGreaterThan(0.55);
    expect(math).toBeLessThan(0.75);
  });

  it("slows the one who rushes and times the one who is slow", () => {
    expect(share("Rushes", (t) => t.type === "trial")).toBeLessThan(0.05);
    expect(given("Rushes").some((t) => t.why.includes("slower"))).toBe(true);
    expect(given("Slow but right").filter((t) => t.type === "trial").length).toBeGreaterThan(5);
  });

  it("puts one to three skills of one section in a trial", () => {
    for (const name of Object.keys(run))
      for (const t of given(name).filter((x) => x.type === "trial")) {
        expect(t.skills!.length).toBeGreaterThanOrEqual(1);
        expect(t.skills!.length).toBeLessThanOrEqual(3);
        expect(new Set(t.skills!.map((id) => skill72(id)?.section)).size).toBe(1);
      }
  });

  it("pushes the strong and steps the struggling back", () => {
    const harder = (n: string) => share(n, (t) => t.aim === "harder");
    const easier = (n: string) => share(n, (t) => t.aim === "easier");
    expect(harder("Strong")).toBeGreaterThan(harder("Stuck"));
    expect(easier("Stuck")).toBeGreaterThan(easier("Strong"));
    expect(share("Strong", (t) => t.type === "lesson")).toBeLessThan(
      share("Stuck", (t) => t.type === "lesson")
    );
  });

  it("does not grind on a skill that will not move", () => {
    const wall = given("Stuck").filter((t) => t.skillId === "rw-precise-word-choice");
    expect(wall.length).toBeGreaterThan(1);
    expect(wall.length).toBeLessThan(16);
  });

  it("fits two hours a week, on the days they study", () => {
    for (const d of run["Two hours a week"])
      if (![1, 3, 6].includes(new Date(`${d.day}T12:00:00`).getDay()))
        expect(d.tasks.filter((t) => t.since === d.day)).toEqual([]);
    expect(given("Two hours a week").length).toBeLessThan(50);
  });
});
