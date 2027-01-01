import { describe, expect, it } from "vitest";
import type { MoveRun } from "@/lib/skills/moves";
import { dailyEmail, dailyHtml, dailySubject } from "./daily-email";
import { buildDailyReport, type DailyReportRows } from "./daily-report-build";

const TUE = "2027-01-12";
const NOW = new Date("2027-01-13T02:00:00Z");
const task = (id: string, from: number, over: object = {}) => ({
  id: `${from}:${id}`,
  kind: "math",
  sort: "skill",
  name: id,
  much: "8 questions",
  state: "todo",
  from,
  href: null,
  task: { type: "set", skillId: id, id, locked: false },
  ...over,
});
type Data = Parameters<typeof dailyEmail>[1];
const child = (over: object = {}, student: object = {}) =>
  ({
    prefs: { studyPlan: { hours: 5, days: [1, 2, 3, 4, 5] } },
    today: { dailyDone: true, challengeDone: false, kept: true },
    streak: 0,
    skills: { "Linear functions": { level: 4 }, "Circles and radians": { level: 4 } },
    student: { exams: [], days: 10, now: 0, log: [], ...student },
    homework: {
      work: [task("Slope", 0, { state: "done" }), task("Transitions", 0)],
      plan: { examDue: null, examForm: 99 },
    },
    ...over,
  }) as unknown as Data;
const report = (over: Partial<DailyReportRows> = {}) =>
  buildDailyReport(
    { answers: [], homework: [], notes: [], ...over },
    { day: TUE, timeZone: "America/Chicago", now: NOW }
  );
const answers = (right: number, of: number) =>
  Array.from({ length: of }, (_, i) => ({
    skillId: "m-circles",
    subSkillId: "m-circles",
    correct: i < right,
    at: "2027-01-12T20:00:00Z",
    seconds: 90,
  }));
const moved = (skillId: string, day: string): MoveRun => ({
  completed_at: `${day}T18:00:00Z`,
  level: { skillId, from: 3, to: 4 },
  moves: null,
});
const LINKS = {
  day: "https://x.test/p?child=1&page=day",
  stop: "https://x.test/s?a=1&b=2",
};
const none = child({
  today: { dailyDone: false, challengeDone: false, kept: false },
  homework: { work: [task("Transitions", 0)], plan: { examDue: null, examForm: 99 } },
});

describe("a day with work done", () => {
  it("says how much, the win, the tasks, the week and the score", () => {
    const e = dailyEmail(
      "Maya",
      child(
        {},
        {
          exams: [
            { day: 1, score: 1200 },
            { day: 5, score: 1260 },
          ],
          now: 1260,
        }
      ),
      report({ answers: answers(7, 8) }),
      [],
      TUE
    );
    expect(dailySubject(e)).toBe("Maya did 2 of 4 today");
    expect(e.win).toBe("7 of 8 right on Circles and radians.");
    const html = dailyHtml(e, LINKS);
    for (const say of [
      "Tuesday, January 12",
      "12 minutes of practice.",
      "1 of 2 tasks done this week.",
      "Predicted score 1260.",
      "See Maya&#39;s day",
      "page=day",
      "s?a=1&amp;b=2",
    ])
      expect(html).toContain(say);
    // done first, then what waits
    expect(html.indexOf("Slope")).toBeLessThan(html.indexOf("Transitions"));
    expect(html).not.toContain("Remind");
  });

  it("tells one win: the best score, then a skill that reached Platinum that day, then a skill gone well", () => {
    const win = (data: Data, runs: MoveRun[] = [], right = 8) =>
      dailyEmail("Maya", data, report({ answers: answers(right, 8) }), runs, TUE).win;
    const today = moved("m-linear-functions", TUE);
    const best = child(
      {},
      {
        exams: [
          { day: 1, score: 1200 },
          { day: 10, score: 1260 },
        ],
      }
    );
    const lower = child(
      {},
      {
        exams: [
          { day: 1, score: 1200 },
          { day: 10, score: 1190 },
        ],
      }
    );
    expect(win(best, [today])).toBe("1260 on today's exam, the best score yet.");
    expect(win(child({}, { exams: [{ day: 10, score: 1180 }] }))).toContain("first full-length");
    expect(win(lower, [today])).toBe("Linear functions reached Platinum, the top level.");
    expect(win(child(), [today, moved("m-circles", TUE)])).toBe(
      "2 skills reached Platinum, the top level."
    );
    expect(win(child(), [moved("m-linear-functions", "2027-01-11")])).toContain("8 of 8 right");
    // an old mistake that did not come back in the exam: the skill and the count, never the mistake
    const mended = { name: "Circle equations", total: 2 };
    const old = "2 of 2 right on Circle equations, where Maya used to make a mistake.";
    const exam = (score: number) =>
      child(
        {},
        {
          exams: [
            { day: 1, score: 1200 },
            { day: 10, score, mended },
          ],
        }
      );
    expect(win(exam(1190), [today])).toBe(old);
    expect(win(exam(1260))).toBe(`1260 on today's exam, the best score yet. ${old}`);
    expect(win(child({}, { exams: [{ day: 9, score: 1180, mended }] }))).not.toContain(old);
    // nothing is made up on a day with nothing to praise
    expect(win(child(), [], 3)).toBeNull();
  });

  it("counts a tutor's piece finished early, and says when everything is done", () => {
    const all = child({
      today: { dailyDone: true, challengeDone: true, kept: true },
      homework: { work: [], plan: null },
    });
    const early = [
      { title: "Slope set", dueOn: "2027-01-14", completedAt: "2027-01-12T20:00:00Z" },
    ];
    const e = dailyEmail("Maya", all, report({ homework: early }), [], TUE);
    expect(e.done).toBe(3);
    expect(dailySubject(e)).toBe("Maya finished everything for today");
  });

  it("says the minutes when practice finished no task", () => {
    const e = dailyEmail("Maya", none, report({ answers: answers(1, 4) }), [], TUE);
    expect(dailySubject(e)).toBe("Maya practiced 6 minutes today");
  });

  it("shows the tutor's note for the family, cut short and made safe", () => {
    const notes = [{ body: `<b>${"a".repeat(400)}`, from: "Zak", at: "2027-01-12T20:00:00Z" }];
    const html = dailyHtml(dailyEmail("Maya", child(), report({ notes }), [], TUE), LINKS);
    expect(html).toContain("From Zak");
    expect(html).toContain("&lt;b&gt;a");
    expect(html).not.toContain("a".repeat(300));
  });
});

describe("a day with nothing done", () => {
  it("says so kindly: what waits, and one small thing to ask for", () => {
    const e = dailyEmail("Maya", none, report(), [moved("m-linear-functions", TUE)], TUE);
    expect(dailySubject(e)).toBe("Maya hasn't practiced today");
    expect(e.win).toBeNull();
    const html = dailyHtml(e, LINKS).replaceAll("\u00a0", " ");
    expect(html).toContain(
      "Ask Maya to do just the Challenge tonight. It&#39;s 2 questions, about 5 minutes."
    );
    // the button is on the day's page, not on Home
    expect(html).toMatch(/href="[^"]*page=day[^"]*"[^>]*>\s*Remind Maya/);
    expect(html).toContain("Transitions");
    expect(html).not.toContain("tasks done this week");
  });

  it("counts the rest of a long list instead of dropping it", () => {
    const work = Array.from({ length: 9 }, (_, i) => task(`Skill ${i + 1}`, 0));
    const long = child({
      today: { dailyDone: false, challengeDone: false, kept: false },
      homework: { work, plan: null },
    });
    expect(dailyHtml(dailyEmail("Maya", long, report(), [], TUE), LINKS)).toContain("And 6 more");
  });
});
