import { describe, expect, it } from "vitest";
import {
  draftStatus,
  homeworkSentence,
  withHomework,
  lengthWords,
  mailtoLink,
  skillsNamed,
  statusSubject,
  timeRange,
} from "./status";

// 2026-11-29 03:00 UTC is Saturday 7 PM in Los Angeles
const start = "2026-11-29T03:00:00Z";
const end = "2026-11-29T04:00:00Z";
const LA = "America/Los_Angeles";

describe("the header", () => {
  it("reads in the family's time zone, with an en dash and the length", () => {
    expect(timeRange(start, end, LA)).toBe("7–8 PM Pacific");
    expect(timeRange("2026-11-29T16:00:00Z", "2026-11-29T17:00:00Z", "America/New_York")).toBe(
      "11 AM–12 PM Eastern"
    );
    expect(timeRange("2026-11-29T22:30:00Z", "2026-11-29T23:30:00Z", "America/Chicago")).toBe(
      "4:30–5:30 PM Central"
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
  const status = draftStatus({
    first: "Maya",
    tutorName: "Dana Reyes",
    start,
    end,
    zone: LA,
    covered: ["Circles", "Boundaries"],
    reviewed: 6,
    priority: ["Circles", "Linear equations in one variable"],
    homework: ["Circles", "Boundaries"],
    next: { start: "2026-12-06T03:00:00Z", end: "2026-12-06T04:00:00Z" },
  });
  const lines = status.text.split("\n");
  it("follows the founder's layout", () => {
    expect(lines[0]).toBe("Session Duration");
    expect(lines[2]).toBe("Saturday, November 28, 7–8 PM Pacific (1 hour)");
    expect(lines[4]).toBe("Session Summary");
    expect(lines).toContain("Next Steps");
    expect(lines.slice(-2)).toEqual(["Best regards,", "Dana Reyes"]);
  });
  it("writes two summary paragraphs in the third person, past tense", () => {
    const summary = status.text.split("Session Summary\n\n")[1].split("\n\nNext Steps")[0];
    const paragraphs = summary.split("\n\n");
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0]).toMatch(/^In this session, Maya worked on Circles and Boundaries/);
    expect(paragraphs[0]).toContain("went back over six questions missed in practice");
    expect(paragraphs[1]).toBe(
      "Building consistency in Linear equations in one variable remains the priority going forward."
    );
    expect(status.text).not.toMatch(/\bI\b|\bwe\b|question \d|#\d/);
  });
  it("names the homework and the next session", () => {
    expect(status.text).toContain(
      "For homework, Maya was assigned practice sets on Circles and Boundaries in the Karman portal."
    );
    expect(status.text).toContain(
      "The next session is scheduled for Saturday, December 5, from 7–8 PM Pacific."
    );
  });
  it("still reads with nothing planned, set or booked", () => {
    const bare = draftStatus({
      first: "Sam",
      tutorName: "Dana",
      start,
      end,
      zone: LA,
      covered: [],
      reviewed: 0,
      priority: [],
      homework: [],
      next: null,
    });
    expect(bare.text).toContain("keep up the Daily 10");
    expect(bare.text).toContain("remains the priority");
    expect(bare.text).not.toContain("next session is scheduled");
  });
  it("keeps the tutor's own remark", () => {
    const s = draftStatus({
      first: "Sam",
      tutorName: "Dana",
      start,
      end,
      zone: LA,
      covered: ["Circles"],
      reviewed: 0,
      priority: [],
      homework: [],
      next: null,
      remark: "Sam was sharper on timing than last week.",
    });
    expect(s.text).toContain("Sam was sharper on timing than last week. Building consistency");
  });
});

describe("skillsNamed", () => {
  it("finds the 72 skills a transcript names, in order", () => {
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
  });
});

describe("the homework sentence follows the homework card", () => {
  const base = {
    first: "Maya",
    tutorName: "Dana Reyes",
    start,
    end,
    zone: LA,
    covered: ["Circles"],
    priority: [],
    next: { start: "2026-12-06T03:00:00Z", end: "2026-12-06T04:00:00Z" },
  };

  it("names exactly the picks, one or several", () => {
    expect(homeworkSentence("Maya", ["Circles"])).toBe(
      "For homework, Maya was assigned a Circles practice set in the Karman portal."
    );
    expect(homeworkSentence("Maya", [])).toBe(
      "For homework, Maya should keep up the Daily 10 in the Karman portal."
    );
  });

  it("swaps in new picks when the tutor changes them, keeping the rest", () => {
    const { text } = draftStatus({ ...base, reviewed: 0, homework: ["Circles", "Boundaries"] });
    const changed = withHomework(text, "Maya", ["Linear functions"]);
    expect(changed).toContain(
      "For homework, Maya was assigned a Linear functions practice set in the Karman portal. The next session is scheduled for"
    );
    expect(changed).not.toContain("Boundaries");
    expect(changed.replace(/For homework[^\n]*?portal\./, "")).toBe(
      text.replace(/For homework[^\n]*?portal\./, "")
    );
    expect(withHomework("Rewritten by hand.", "Maya", ["Circles"])).toBe("Rewritten by hand.");
  });

  it("reads naturally for one reviewed question", () => {
    const { text } = draftStatus({ ...base, reviewed: 1, homework: [] });
    expect(text).toContain(
      "Maya also went back over one question missed in practice since the last session, working out where the approach went wrong"
    );
  });
});
