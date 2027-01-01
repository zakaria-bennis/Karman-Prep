// What a status says of the next session and of its homework, as both stand now. Invented people.
import { describe, expect, it } from "vitest";
import { asNextStands, draftStatus, withHomework, type StatusInput } from "./status";

const Z = "America/Chicago";
const at = (day: string, hour = 19) => ({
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
const of = {
  ...{ zone: Z, tutorZone: Z, today: "2027-01-01" },
  ...{ due: "2027-01-02", then: "2027-01-09" },
};
const MINE = "Ana asked great questions.";

describe("the next session in the tutor's own words", () => {
  const mine = words().replace("Best regards", `${MINE}\n\nBest regards`);

  it("is the one that stands now, with the homework due by it, and the rest untouched", () => {
    const now = asNextStands(mine, at("2027-01-09", 17), of);
    expect(now.due).toBe("2027-01-09");
    expect(now.text).toBe(
      mine
        .replace("due Saturday, January 2", "due Saturday, January 9")
        .replace(
          "for Saturday, January 2, from 7 to 8 PM",
          "for Saturday, January 9, from 5 to 6 PM"
        )
    );
  });

  it("goes when there is none, whatever comes before or after it", () => {
    const now = asNextStands(mine, null, { ...of, then: "2027-01-08" });
    expect(now.text).not.toMatch(/is scheduled/);
    expect(now.text).toContain("due Friday, January 8");
    expect(now.text).toContain(`continue with Volume.\n\n${MINE}`);
    const more = mine.replace("7 to 8 PM.", "7 to 8 PM on Zoom. See you then.");
    expect(asNextStands(more, null, of).text).toContain("continue with Volume. See you then.");
  });

  it("keeps what was added after the hours, and hours that were taken out stay out", () => {
    const more = mine.replace("from 7 to 8 PM.", "from 7 to 8 PM on Zoom.");
    expect(asNextStands(more, at("2027-01-09"), of).text).toContain(
      "January 9, from 7 to 8 PM on Zoom."
    );
    const less = mine.replace(", from 7 to 8 PM.", ".");
    expect(asNextStands(less, at("2027-01-02", 10), of).text).toBe(less);
    expect(asNextStands(less, at("2027-01-09"), of).text).toContain("for Saturday, January 9.");
  });

  it("is told in our hours when the tutor wrote the time in words of their own", () => {
    const own = (said: string) => mine.replace(", from 7 to 8 PM.", said);
    for (const said of [
      " at 7 PM.",
      " at 7:00 pm on Zoom.",
      " at 7 p.m.",
      " at 7 p.m. on Zoom.",
      " at 7 p.m. CST.",
      ", 7-8pm",
      " at 7.",
      " from 7 to 8.",
      " at noon.",
      ", from 7 to 8 PM (8 PM in New York).",
    ])
      for (const next of [at("2027-01-06", 17), at("2027-01-02", 17)]) {
        const now = asNextStands(own(said), next, of);
        const day = next.start < "2027-01-04" ? "Saturday, January 2" : "Wednesday, January 6";
        const end = said.endsWith(".") ? "." : "";
        expect(now.text).toContain(`scheduled for ${day}, from 5 to 6 PM${end}\n\n${MINE}`);
        expect(asNextStands(now.text, next, of).text).toBe(now.text);
      }
    for (const said of [
      " at 7 Main Street.",
      " on Zoom. We start at 7 PM.",
      " at 7 p.m. See you then.",
    ])
      expect(asNextStands(own(said), at("2027-01-06", 17), of).text).toContain(
        said.includes("p.m.") ? "January 6, from 5 to 6 PM. See you then." : `January 6${said}`
      );
  });

  it("changes nothing while it stands, and a day for the homework that is the tutor's own stays", () => {
    expect(asNextStands(mine, at("2027-01-02"), of)).toEqual({ text: mine, due: of.due });
    const own = mine.replace("due Saturday, January 2", "due Tuesday, January 5");
    const now = asNextStands(own, at("2027-01-09"), { ...of, due: "2027-01-05" });
    expect(now.due).toBe("2027-01-05");
    expect(now.text).toContain("due Tuesday, January 5");
  });

  it("is read where the family's time zone is named, and across two days", () => {
    const far = { zone: "Asia/Kolkata", zoneNamed: true };
    const text = words(far);
    expect(text).toContain("Sunday, January 3, from 6:30 to 7:30 AM GMT+5:30.");
    const now = asNextStands(text, at("2027-01-09"), { ...of, ...far });
    expect(now.text).toContain("Sunday, January 10, from 6:30 to 7:30 AM GMT+5:30.");
    expect(now.due).toBe("2027-01-09");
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
