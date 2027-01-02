import { describe, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import type { PracticeAnswer } from "@/lib/progress-glance/levels";
import { classMap, examMonths, stuckOn, suggest, tally, weekOf, weeklySeries } from "./insights";
import { DOMAINS72, type Domain72Levels } from "./skills72";

const NOW = new Date("2026-11-29T18:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();
const LINEAR = "m-linear-functions";
const answers = (skillId: string, pattern: string, d: number): PracticeAnswer[] =>
  [...pattern].map((c, i) => ({ skillId, correct: c === "T", at: daysAgo(d + i * 0.001) }));

function levelsWith(set: Record<string, 0 | 1 | 2 | 3>): Domain72Levels[] {
  return DOMAINS72.map((d) => ({
    ...d,
    skills: d.skills.map((k) => ({ ...k, level: set[k.id] ?? 0 })),
  }));
}

describe("a student's week", () => {
  it("counts the last seven days only, and the days practiced", () => {
    const a = [
      ...answers(LINEAR, "TTF", 1),
      ...answers(LINEAR, "TF", 3),
      ...answers(LINEAR, "TTTT", 9),
    ];
    expect(weekOf(a, NOW)).toEqual({
      answered: 5,
      right: 3,
      days: 2,
      // each of the seven days, today last
      byDay: [0, 0, 0, 2, 0, 3, 0],
    });
  });
});

describe("the skill an answer counts for", () => {
  it("is its question's own, as the students' pages count it, before the older id beside it", () => {
    const idOf = (name: string) => SKILLS72.find((k) => k.name === name)!.id;
    const [central, details] = [idOf("Central ideas"), idOf("Supporting details")];
    const a = answers("central-ideas-and-details", "TTF", 1).map((x, i) => ({
      ...x,
      subSkillId: "central-ideas-and-details",
      skill72: i < 2 ? central : details,
    }));
    const t = tally(a, 0);
    expect([t.get(central)?.total, t.get(details)?.total]).toEqual([2, 1]);
    expect(t.size).toBe(2);
  });
});

describe("stuck", () => {
  it("names the skill a student keeps missing, with at least four tries under half right", () => {
    const skill = DOMAINS72.flatMap((d) => d.skills).find((k) => k.id === LINEAR);
    expect(skill).toBeDefined();
    const s = stuckOn(answers(LINEAR, "FTFFF", 2), NOW);
    expect(s).toMatchObject({ skillId: LINEAR, right: 1, total: 5 });
  });

  it("is not stuck at half right, on three tries, or on old misses", () => {
    expect(stuckOn(answers(LINEAR, "TFTF", 2), NOW)).toBeNull();
    expect(stuckOn(answers(LINEAR, "FFF", 2), NOW)).toBeNull();
    expect(stuckOn(answers(LINEAR, "FFFFF", 20), NOW)).toBeNull();
  });
});

describe("the class map and the next skill", () => {
  const ids = DOMAINS72.flatMap((d) => d.skills.map((k) => k.id));
  const [a, b] = ids;

  it("counts students at each level on each skill", () => {
    const map = classMap([
      { domains: levelsWith({ [a]: 3 }) },
      { domains: levelsWith({ [a]: 1 }) },
    ]);
    const cell = map.flatMap((d) => d.skills).find((k) => k.id === a)!;
    expect(cell.counts).toEqual([0, 1, 0, 1, 0]);
    expect(cell.mean).toBe(2);
    expect(map).toHaveLength(8);
    expect(map.flatMap((d) => d.skills)).toHaveLength(SKILLS72.length);
  });

  it("suggests the skill the class misses most lately, skipping open homework", () => {
    const map = classMap([{ domains: levelsWith({}) }]);
    const tries = [answers(LINEAR, "FFTFFTF", 2)];
    expect(suggest(map, tries, NOW)[0].skillId).toBe(LINEAR);
    expect(suggest(map, tries, NOW, new Set([LINEAR]))).toEqual([]);
  });

  it("falls back to the lowest started skill, and to nothing with no practice", () => {
    const map = classMap([{ domains: levelsWith({ [a]: 1, [b]: 2 }) }]);
    expect(suggest(map, [[]], NOW).map((x) => x.skillId)).toEqual([a, b]);
    expect(suggest(classMap([{ domains: levelsWith({}) }]), [[]], NOW)).toEqual([]);
  });
});

describe("the school page's sums", () => {
  it("counts active students and questions by week, oldest first", () => {
    const pts = weeklySeries([answers(LINEAR, "TT", 0), answers(LINEAR, "T", 8)], NOW, 3);
    expect(pts.map((p) => p.active)).toEqual([0, 1, 1]);
    expect(pts[2].answered).toBe(2);
    // the seven days that end today (Nov 29), as a student's own week
    expect(pts[2].start).toBe("2026-11-23");
  });

  it("averages full-length scores by month, to the nearest ten", () => {
    expect(
      examMonths([
        { completedAt: "2026-10-03T00:00:00Z", total: 1000 },
        { completedAt: "2026-11-03T00:00:00Z", total: 1100 },
        { completedAt: "2026-11-20T00:00:00Z", total: 1215 },
      ])
    ).toEqual([
      { month: "2026-10", average: 1000, exams: 1 },
      { month: "2026-11", average: 1160, exams: 2 },
    ]);
  });
});

it("an exam finished in the evening of a month's last day counts in that month", () => {
  // 8:30 PM on November 30 in Central time
  expect(examMonths([{ completedAt: "2026-12-01T02:30:00Z", total: 1200 }])[0].month).toBe(
    "2026-11"
  );
});

describe("the assign sheet's lists", () => {
  it("every Domain it offers makes a Domain quiz, and every skill a practice set", async () => {
    const { homeworkTitle } = await import("./homework");
    for (const d of DOMAINS72) {
      expect(homeworkTitle("domain_quiz", d.id)).toBe(`Domain quiz: ${d.label}`);
      for (const k of d.skills)
        expect(homeworkTitle("skill_practice", k.id)).toBe(`Practice: ${k.name}`);
    }
  });
});
