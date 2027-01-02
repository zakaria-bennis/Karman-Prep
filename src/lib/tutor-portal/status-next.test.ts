// What a status says of the next session and of its homework, as both stand now. Invented people.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  draftStatus,
  homeworkIn,
  homeworkOf,
  skillTitle,
  withHomework,
  type StatusInput,
} from "./status";
import { asNextIs, asOpened } from "./status-due";

const Z = "America/Chicago";
const at = (day: string, hour = 19) => ({
  id: `${day} ${hour}`,
  start: new Date(`${day}T${hour}:00:00-06:00`).toISOString(),
  end: new Date(`${day}T${hour + 1}:00:00-06:00`).toISOString(),
});
const base: StatusInput = {
  ...{ first: "Ana", tutorName: "Dana Reyes", zone: Z, covered: [], reviewed: 0 },
  ...at("2026-12-30"),
  facts: {
    ...{ exam: null, done: [], open: [], week: null, improving: [], habit: null, sat: null },
    weak: [{ skill: "Volume", missed: 3, of: 5 }],
  } as unknown as StatusInput["facts"],
  homework: ["Percentages"],
  due: "2027-01-02",
  next: at("2027-01-02"),
};
const words = (more: Partial<StatusInput> = {}) => draftStatus({ ...base, ...more }).text;
const of = { zone: Z, tutorZone: Z };
beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2027-01-01T18:00:00Z") }));
afterEach(() => vi.useRealTimers());

describe("the next session in a status's words", () => {
  const SAT = at("2027-01-02");
  const WED = at("2027-01-06", 17);
  const OURS = "The next session is scheduled for Saturday, January 2, from 7 to 8 PM";
  const mine = (said: string) => words().replace(`${OURS}.`, said);

  it("is the one there is now where our own sentence stands, with the homework due by it", () => {
    const text = mine(`${OURS}. See you then.`);
    expect(asNextIs(text, SAT, WED, of)).toEqual({
      text: text
        .replace("due Saturday, January 2", "due Wednesday, January 6")
        .replace("for Saturday, January 2, from 7 to 8", "for Wednesday, January 6, from 5 to 6"),
      changed:
        "The next session is now Wednesday, January 6, 5 to 6 PM. The homework is now due Wednesday, January 6.",
    });
    const none = asNextIs(text, SAT, null, of);
    expect(none.changed).toBe(
      "There is no next session on your Schedule now. The homework is now due Friday, January 8."
    );
    expect(none.text).toContain("due Friday, January 8");
    expect(none.text).toContain("continue with Volume. See you then.\n\nBest regards");
  });

  it("is the tutor's in any other words: not one of them is touched, whatever changed", () => {
    for (const said of [
      `${OURS}, and please call me at 6 PM that day if Ana is sick.`,
      `${OURS}, and we will start from 12 practice questions on volume.`,
      `${OURS}, and the one after it is Monday, January 11, at 5 PM.`,
      `${OURS}! Ana should bring her calculator and be there by 6:55 PM.`,
      "The next session is scheduled for Saturday, January 2 at 7 ET.",
      "The next session is scheduled for Saturday, January 2 at seven in the evening.",
      "We meet again on Saturday.",
    ])
      for (const now of [WED, null, at("2027-01-02", 17)]) {
        const got = asNextIs(mine(said), SAT, now, of);
        expect(got).toEqual({ text: mine(said), changed: expect.any(String) });
        expect(asNextIs(got.text, now, now, of)).toEqual({ text: got.text, changed: null });
      }
  });

  it("goes as it is while the session is the same one, and a new one is told of once", () => {
    expect(asNextIs("Anything at all.", SAT, { ...SAT }, of).changed).toBeNull();
    expect(asNextIs("Anything at all.", null, null, of).changed).toBeNull();
    expect(asNextIs("Anything at all.", null, WED, of)).toEqual({
      text: "Anything at all.",
      changed: "The next session is now Wednesday, January 6, 5 to 6 PM.",
    });
  });

  it("is ours alone in words kept without the session they were written for", () => {
    expect(asNextIs(mine(`${OURS}!`), undefined, WED, of).changed).toBeNull();
    expect(asNextIs(words(), undefined, SAT, of)).toEqual({ text: words(), changed: null });
    expect(asNextIs(words(), undefined, WED, of).text).toBe(
      words({ next: WED, due: "2027-01-06" })
    );
    // it may be one of theirs that isn't on the Schedule
    expect(asNextIs(words(), undefined, null, of)).toMatchObject({
      text: words(),
      changed: expect.any(String),
    });
  });

  it("leaves a day for the homework that is the tutor's own, and says so when one that has come or passed moves", () => {
    const own = words().replace("due Saturday, January 2", "due Jan 5");
    expect(asNextIs(own, SAT, WED, of).text).toContain("due Jan 5.");
    expect(asOpened(own, WED, WED, of)).toEqual({ text: own, changed: null });
    vi.setSystemTime(Date.parse("2027-01-05T18:00:00Z"));
    expect(asOpened(own, WED, WED, of)).toEqual({
      text: own.replace("due Jan 5", "due Wednesday, January 6"),
      changed: "The homework is now due Wednesday, January 6.",
    });
    // opened on the day of the next session: it is due after that one, so there is none of it to go over there
    vi.setSystemTime(Date.parse("2027-01-02T15:00:00Z"));
    const today = asOpened(words(), SAT, SAT, of);
    expect(today).toEqual({
      text: words()
        .replace("due Saturday, January 2", "due Saturday, January 9")
        .replace("missed questions from the homework", "missed questions"),
      changed: "The homework is now due Saturday, January 9.",
    });
    expect(homeworkOf(today.text, [], "2027-01-09", "2027-01-02")).toMatchObject({
      skills: ["Percentages"],
      due: "2027-01-09",
    });
    expect(asOpened(today.text, SAT, SAT, of)).toEqual({ text: today.text, changed: null });
  });

  it("is read where the family's time zone is named, and across two days", () => {
    const far = { zone: "Asia/Kolkata", zoneNamed: true };
    const text = words(far);
    expect(text).toContain("Sunday, January 3, from 6:30 to 7:30 AM GMT+5:30.");
    const now = asNextIs(text, SAT, at("2027-01-09"), { ...of, ...far }).text;
    expect(now).toContain("Sunday, January 10, from 6:30 to 7:30 AM GMT+5:30.");
    expect(now).toContain("due Sunday, January 10.");
  });

  it("has its homework due by the family's own day of it, also in words kept with the tutor's", () => {
    // 11 PM on Saturday for the family, and already Sunday for the tutor
    const late = { id: "b9", start: "2027-01-03T05:00:00Z", end: "2027-01-03T06:00:00Z" };
    const away = { zone: "America/Chicago", tutorZone: "Europe/London" };
    const kept = words({ next: late, due: "2027-01-03", ...away });
    vi.setSystemTime(Date.parse("2027-01-01T18:00:00Z"));
    const now = asOpened(kept, late, late, away);
    expect(now.text).toContain("due Saturday, January 2.");
    expect(now.changed).toBe("The homework is now due Saturday, January 2.");
    expect(asOpened(now.text, late, late, away)).toEqual({ text: now.text, changed: null });
  });
});

describe("the homework a status sets", () => {
  const said = (work: string) =>
    homeworkOf(`For homework, Ana ${work}\n\nDana`, ["Verb tense"], "2027-01-02", "2027-01-01");

  it("is what its sentence says, in the tutor's own words too", () => {
    const set = "was assigned a practice set on";
    expect(said(`${set} percentages and verb tense, due Jan 8.`)).toMatchObject({
      ...{ skills: ["Percentages", "Verb tense"], due: "2027-01-08", stop: null },
    });
    for (const day of ["by January 8th", "due on Friday, January 8, before we meet"])
      expect(said(`${set} verb tense ${day}.`).due).toBe("2027-01-08");
    expect(said(`${set} verb tense.`)).toMatchObject({ due: "2027-01-02", stop: null });
  });

  it("is what is ticked when the words have no such sentence", () => {
    expect(homeworkOf("Ana did well.", ["Verb tense"], "2027-01-02", "2027-01-01")).toEqual({
      ...{ skills: ["Verb tense"], due: "2027-01-02", none: false, stop: null },
    });
  });

  it("is none, or is not sent, when it can't be read, and the page says why", () => {
    expect(said("should finish chapter 3 of her book.")).toMatchObject({ skills: [], none: true });
    expect(said("should keep up with the study plan in the Karman portal.").none).toBe(false);
    for (const day of ["due next Friday", "due 1/8", "by Friday"])
      expect(said(`has a practice set on Verb tense, ${day}.`).stop).toMatch(/Write it like this/);
    expect(said("has Verb tense, Percentages, Probability and Circle equations.").stop).toMatch(
      /at most/
    );
  });

  it("is read back as it was written, for every skill", () => {
    const names = SKILLS72.map((k) => k.name);
    for (const [n, a] of names.entries()) {
      const b = names[(n + 1) % names.length];
      expect(homeworkIn(withHomework("For homework, x.", "Ana", [a, b]))).toEqual([a, b]);
      expect(homeworkIn(`For homework, Ana has ${skillTitle(a).toLowerCase()}.`)).toEqual([a]);
    }
  });
});

const GO = "In our next session, we will go over any missed questions";
describe("what the next session goes over", () => {
  it("is the homework only when there is some", () => {
    expect(words()).toContain(`${GO} from the homework and continue with Volume.`);
    expect(words({ homework: [] })).toContain(`${GO} and continue with Volume.`);
  });

  it("follows what is ticked", () => {
    const none = withHomework(words(), "Ana", [], base.due);
    expect(none).toContain(`${GO} and continue with Volume.`);
    expect(withHomework(none, "Ana", ["Percentages"], base.due)).toBe(words());
    const own = words().replace(`${GO} from the homework and`, "Next time we");
    expect(withHomework(own, "Ana", [], base.due)).toContain("Next time we continue with Volume.");
  });

  it("is not homework due after it, also over the new year", () => {
    expect(words({ due: "2027-01-08" })).toContain(`${GO} and continue`);
    expect(words({ next: at("2026-12-31") })).toContain(`${GO} and continue`);
    expect(words({ due: "2026-12-31" })).toContain(`${GO} from the homework`);
    expect(words({ next: null })).toContain(`${GO} from the homework`);
  });
});
