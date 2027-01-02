// The status in the founder's layout and length, from facts alone. Every name and number is invented.
import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { METHODS } from "./methods";
import {
  draftStatus,
  dueIn,
  homeworkIn,
  withDue,
  homeworkSentence,
  lengthWords,
  mailtoLink,
  skillsNamed,
  skillTitle,
  statusSubject,
  timeRange,
  withHomework,
  type StatusInput,
} from "./status";
import type { StatusFacts } from "./status-facts";

// 2026-11-29 03:00 UTC is Saturday 7 PM in Los Angeles
const start = "2026-11-29T03:00:00Z";
const end = "2026-11-29T04:00:00Z";
const LA = "America/Los_Angeles";

const facts: StatusFacts = {
  exam: {
    total: 1390,
    change: 40,
    reading: 690,
    math: 700,
    fresh: true,
    costly: ["Percentages", "Circle equations", "Boundaries: sentences"],
  },
  done: ["Verb tense"],
  open: ["Probability"],
  week: { answered: 84, right: 79 },
  improving: [{ skill: "Verb tense", from: 55, to: 80 }],
  weak: [
    { skill: "Percentages", missed: 4, of: 9 },
    { skill: "Boundaries: sentences", missed: 3, of: 10 },
  ],
  habit: "changing answers that were already right",
  sat: "2027-03-13",
};
const NOTHING: StatusFacts = {
  exam: null,
  done: [],
  open: [],
  week: null,
  improving: [],
  weak: [],
  habit: null,
  sat: null,
};
const base: StatusInput = {
  first: "Maya",
  tutorName: "Dana Reyes",
  start,
  end,
  zone: LA,
  covered: ["Percentages", "Circle equations", "Transitions: contrast"],
  reviewed: 6,
  facts,
  homework: ["Percentages", "Transitions: contrast"],
  due: "2026-12-05",
  next: { start: "2026-12-06T03:00:00Z", end: "2026-12-06T04:00:00Z" },
};
const summaryOf = (text: string) => text.split("Session Summary\n\n")[1].split("\n\nNext Steps")[0];

describe("the header", () => {
  it("reads in the family's time zone, with an en dash and the length", () => {
    expect(timeRange(start, end, LA)).toBe("7–8 PM");
    expect(timeRange("2026-11-29T16:00:00Z", "2026-11-29T17:00:00Z", "America/New_York")).toBe(
      "11 AM–12 PM"
    );
    expect(timeRange("2026-07-29T22:30:00Z", "2026-07-29T23:30:00Z", "America/Chicago")).toBe(
      "5:30–6:30 PM"
    );
    expect(lengthWords(start, end)).toBe("1 hour");
    expect(lengthWords(start, "2026-11-29T04:30:00Z")).toBe("90 minutes");
  });
  it("puts the session's date in the subject, no year, no leading zeros", () => {
    expect(statusSubject("Maya", start, LA)).toBe("Maya Status (11/28)");
    expect(statusSubject("Maya", "2026-03-05T18:00:00Z", LA)).toBe("Maya Status (3/5)");
  });
});

describe("draftStatus", () => {
  const { text } = draftStatus(base);
  const paragraphs = summaryOf(text).split("\n\n");

  it("follows the founder's layout", () => {
    const lines = text.split("\n");
    expect(lines[0]).toBe("Session Duration");
    expect(lines[2]).toBe("7–8 PM (1 hour)");
    expect(lines[4]).toBe("Session Summary");
    expect(lines).toContain("Next Steps");
    expect(lines.slice(-2)).toEqual(["Best regards,", "Dana Reyes"]);
  });

  it("gives no end and no length to one ended before the time it was to start", () => {
    expect(draftStatus({ ...base, end: base.start }).text.split("\n")[2]).toBe("From 7 PM");
    // nor for one ended by mistake, or as nobody came
    const after = (min: number) => new Date(Date.parse(base.start) + min * 60_000).toISOString();
    const line = (min: number) => draftStatus({ ...base, end: after(min) }).text.split("\n")[2];
    expect([line(1), line(9), line(20)]).toEqual([
      "From 7 PM",
      "From 7 PM",
      "7–7:20 PM (20 minutes)",
    ]);
  });

  it("runs to his length: four full paragraphs, about two hundred words", () => {
    expect(paragraphs).toHaveLength(4);
    const words = text.split(/\s+/).length;
    expect(words).toBeGreaterThan(190);
    expect(words).toBeLessThan(340);
  });

  it("opens with the last exam, both halves, the change and where the points went", () => {
    expect(paragraphs[0]).toContain(
      "Maya completed a full practice exam since our last session and scored a 1390 (690 Reading and Writing, 700 Math), 40 points higher than on the exam before."
    );
    expect(paragraphs[0]).toContain("Percentages and Circle Equations were the skills that cost");
    expect(paragraphs[0]).toContain("Maya also finished the homework on Verb Tense.");
    expect(paragraphs[0]).toContain("84 questions in the portal and got 79 percent");
  });

  it("names each skill, section by section, and never guesses how it was taught", () => {
    expect(paragraphs[1]).toBe(
      "In Math, we covered Percentages and Circle Equations. Maya had missed four of the last nine questions on Percentages."
    );
    expect(paragraphs[2]).toMatch(/^In Reading and Writing, we covered [^,]+\./);
  });

  it("says what is improving, what is left and what it is for", () => {
    expect(paragraphs[3]).toContain(
      "improving in Verb Tense, where accuracy has gone from 55 to 80"
    );
    expect(paragraphs[3]).toContain(
      "Boundaries (Sentences) remains the priority going forward as we prepare for the SAT on Saturday, March 13."
    );
  });

  it("ends with the homework in the portal, what comes next and when", () => {
    expect(text).toContain(
      "For homework, Maya was assigned practice sets on Percentages and Transitions (Contrast) in the Karman portal, due Saturday, December 5."
    );
    expect(text).toContain("The earlier homework on Probability is still open.");
    expect(text).toContain(
      "The next session is scheduled for Saturday, December 5, from 7 to 8 PM."
    );
  });

  it("names homework set since, or not due yet, with its day, and not as still open", () => {
    const ahead = [
      { name: "Volume", due: "2026-12-08" },
      { name: "Transitions: contrast", due: "2026-12-08" },
    ];
    const said = draftStatus({ ...base, facts: { ...facts, open: [], ahead } }).text;
    expect(said).toContain("Maya also has homework on Volume, due Tuesday, December 8.");
    expect(said).not.toContain("earlier homework");
  });

  it("says an exam that was already told once, without calling it new", () => {
    const old = draftStatus({
      ...base,
      facts: { ...facts, exam: { ...facts.exam!, fresh: false, change: -20 } },
    });
    expect(old.text).toContain("On the most recent practice exam, Maya scored a 1390");
    expect(old.text).toContain("20 points lower than on the exam before");
  });

  it("keeps two skills apart when their own names hold an and", () => {
    const two = draftStatus({ ...base, homework: ["Area and perimeter", "Unit conversion"] });
    expect(two.text).toContain("practice sets on Area and Perimeter, and Unit Conversion in the");
    const closed = ["Central ideas and details: key facts", "Volume"];
    expect(draftStatus({ ...base, homework: closed }).text).toContain(
      "practice sets on Central Ideas and Details (Key Facts) and Volume in the"
    );
  });

  it("knows which homework a written status names", () => {
    const skills = ["Circle equations", "Transitions: contrast"];
    expect(homeworkIn(draftStatus({ ...base, homework: skills }).text)).toEqual(skills);
    expect(homeworkIn("A line of the tutor's own.")).toBeNull();
  });

  it("still reads with nothing known, taught, set or booked, and claims nothing", () => {
    const bare = draftStatus({
      ...base,
      covered: [],
      reviewed: 0,
      facts: NOTHING,
      homework: [],
      due: null,
      next: null,
    });
    expect(bare.text).not.toMatch(/Session Summary|covered|session, Maya and I/);
    expect(bare.text).toContain("keep up with the study plan");
    expect(bare.text).not.toMatch(/scheduled|undefined|null|NaN/);
  });
});

describe("methods", () => {
  it("has a way of teaching every skill, each reading after its name", () => {
    expect(Object.keys(METHODS).sort()).toEqual(SKILLS72.map((s) => s.id).sort());
    for (const how of Object.values(METHODS)) expect(how).toMatch(/^[a-z][^.]*[^.\s]$|\d\.\d/);
  });
  it("writes a skill's name the way it stands in a sentence", () => {
    expect(skillTitle("Subject-verb agreement")).toBe("Subject-Verb Agreement");
    expect(skillTitle("Slope and rate of change")).toBe("Slope and Rate of Change");
    expect(skillTitle("Transitions: contrast")).toBe("Transitions (Contrast)");
  });
});

describe("skillsNamed", () => {
  it("finds the skills a transcript names, in order", () => {
    expect(
      skillsNamed("ok so today verb tense first, then we did some probability. Verb tense again")
    ).toEqual(["Verb tense", "Probability"]);
    expect(skillsNamed("nothing to see")).toEqual([]);
  });
});

describe("mailtoLink", () => {
  it("fills the subject and body", () => {
    const link = mailtoLink(["a@b.co"], { subject: "Maya Status (11/28)", text: "Hi\nthere" });
    expect(link).toBe("mailto:a%40b.co?subject=Maya%20Status%20(11%2F28)&body=Hi%0Athere");
    expect(mailtoLink(["a@b.co", "c@d.co"], { subject: "S", text: "T" })).toBe(
      "mailto:?bcc=a%40b.co,c%40d.co&subject=S&body=T"
    );
  });
});

describe("the homework sentence follows the homework card", () => {
  it("names exactly the picks, one or several", () => {
    expect(homeworkSentence("Maya", ["Probability"])).toBe(
      "For homework, Maya was assigned a practice set on Probability in the Karman portal."
    );
    expect(homeworkSentence("Maya", [])).toBe(
      "For homework, Maya should keep up with the study plan in the Karman portal."
    );
  });

  it("swaps in new picks when the tutor changes them, keeping the rest", () => {
    const { text } = draftStatus(base);
    const changed = withHomework(text, "Maya", ["Linear functions"], "2026-12-05");
    expect(changed).toContain(
      "For homework, Maya was assigned a practice set on Linear Functions in the Karman portal, due Saturday, December 5. The earlier homework on Probability"
    );
    expect(changed.replace(/For homework[^.]*\./, "")).toBe(
      text.replace(/For homework[^.]*\./, "")
    );
  });

  it("leaves words the tutor rewrote alone", () => {
    expect(withHomework("Rewritten by hand.", "Maya", ["Probability"])).toBe("Rewritten by hand.");
  });
});

describe("the day the homework is due", () => {
  const says = (due: string) => `For homework, Leo was assigned a set in the portal${due}.`;
  it.each([
    [", due Friday, January 8"],
    [", due January 8"],
    [" due Jan 8"],
    [" due on Jan. 8th"],
    [", due January 8, 2027"],
  ])("is read as the tutor typed it: %s", (due) => {
    expect(dueIn(says(due), "2026-12-31")).toBe("2027-01-08");
    expect(withDue(says(due), "2027-01-10", null, "UTC").text).toBe(
      says(", due Sunday, January 10")
    );
  });
  it("is not guessed from anything else", () => {
    expect(dueIn(says(", due next week"), "2026-12-31")).toBeNull();
    expect(dueIn(says(""), "2026-12-31")).toBeNull();
  });
});
