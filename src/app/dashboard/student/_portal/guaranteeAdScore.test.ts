import { describe, expect, it } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { adStart, programGain, SAMPLE, sectionGains } from "./guaranteeAdScore";
import { hasGuarantee, sellsGuarantee } from "./settingsFolders";

const student = (exams: { day: number; score: number; rw?: number; math?: number }[], now = 0) =>
  ({ label: "", days: 30, exams, now, testIn: null }) as const;

describe("the score the Guarantee advertisement starts from", () => {
  it("is the latest full-length exam, with its own two sections", () => {
    const data = {
      planId: "free" as const,
      student: student([
        { day: 3, score: 1010, rw: 500, math: 510 },
        { day: 9, score: 1090, rw: 520, math: 570 },
      ]),
    };
    expect(adStart(data)).toEqual({ total: 1090, rw: 520, math: 570 });
  });

  it("is a Practice student's predicted score when they have no exam, never a Free student's", () => {
    expect(adStart({ planId: "practice", student: student([], 1130) }).total).toBe(1130);
    expect(adStart({ planId: "free", student: student([], 1130) })).toEqual(SAMPLE);
  });

  it("is the sample with no score, or a score at which a program sets no target", () => {
    expect(adStart({ planId: "practice", student: student([]) })).toEqual(SAMPLE);
    expect(programGain("pro", 1450)).toBeNull();
    expect(adStart({ planId: "practice", student: student([{ day: 1, score: 1450 }]) })).toEqual(
      SAMPLE
    );
    expect(adStart(null)).toEqual(SAMPLE);
  });
});

describe("how a gain is shared between the two sections", () => {
  const rolls = [0, 0.2, 0.4, 0.6, 0.8, 0.99];
  it.each([
    [100, [60, 70]],
    [160, [90, 100]],
    [200, [110, 120, 130]],
    [50, [30]],
  ])("%i points: the larger share is one of %j, and the two add up", (points, bigs) => {
    for (const a of rolls)
      for (const b of rolls) {
        const seq = [a, b];
        const g = sectionGains(points, SAMPLE, () => seq.shift()!);
        expect(g.rw + g.math).toBe(points);
        expect(g.rw).not.toBe(g.math);
        expect(bigs).toContain(Math.max(g.rw, g.math));
      }
  });

  it("gives either section the larger share", () => {
    const first = sectionGains(200, SAMPLE, () => 0);
    const seq = [0, 0.9];
    const second = sectionGains(200, SAMPLE, () => seq.shift()!);
    expect(first.rw).toBeGreaterThan(first.math);
    expect(second.math).toBeGreaterThan(second.rw);
  });

  it("never takes a section past 800", () => {
    const g = sectionGains(200, { total: 1380, rw: 760, math: 620 }, () => 0);
    expect(760 + g.rw).toBeLessThanOrEqual(800);
    expect(g.rw + g.math).toBe(200);
  });
});

describe("who is shown the advertisement in the Guarantee folder", () => {
  const who = (planId: PortalData["planId"], covered?: boolean) =>
    ({ planId, proGuarantee: covered === undefined ? null : { covered } }) as PortalData;

  it("is a student on Free", () => {
    expect(sellsGuarantee(who("free"))).toBe(true);
    expect(sellsGuarantee(who("practice", false))).toBe(true);
    expect(hasGuarantee(who("free"), "practice")).toBe(true);
  });

  it("is never a student in a school's class, also once the school's time is over", () => {
    expect(sellsGuarantee({ ...who("practice", false), inSchool: true })).toBe(false);
    expect(sellsGuarantee({ ...who("free"), inSchool: true })).toBe(false);
  });

  it("is never one whose Pro comes from an outside tutor, who has no Guarantee folder", () => {
    const theirs = { ...who("practice"), proFromTutor: true } as PortalData;
    expect(sellsGuarantee(theirs)).toBe(false);
    expect(hasGuarantee(theirs, "practice")).toBe(false);
  });

  it("is never a covered Pro student, a school seat, or a Cohort or Private student", () => {
    expect(sellsGuarantee(who("pro", true))).toBe(false);
    expect(hasGuarantee(who("pro", true), "practice")).toBe(true);
    for (const plan of ["pro", "school", "cohort", "private-10"] as const)
      expect(sellsGuarantee(who(plan, false))).toBe(false);
    for (const plan of ["pro", "school"] as const)
      expect(hasGuarantee(who(plan, false), "practice")).toBe(false);
  });
});
