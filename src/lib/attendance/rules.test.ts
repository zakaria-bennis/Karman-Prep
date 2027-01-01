// What Zoom's record of a session means. Made-up times.
import { describe, expect, it } from "vitest";
import { cameWords, judge, shownStatus, timesOf, WAIT_MINUTES, type Visit } from "./rules";
import { personOf, type Person } from "./who";

const START = Date.parse("2027-01-05T22:00:00Z");
const slot = { start: "2027-01-05T22:00:00.000Z", end: "2027-01-05T23:00:00.000Z" };
/** Minutes from the start: in, then out, then in again. */
const were = (who: Visit["who"], ...minutes: number[]): Visit[] =>
  minutes.map((m, i) => ({
    who,
    what: i % 2 ? "out" : "in",
    at: new Date(START + m * 60_000).toISOString(),
  }));
const waits = (who: Visit["who"], m: number): Visit => ({
  who,
  what: "wait",
  at: new Date(START + m * 60_000).toISOString(),
});

describe("held", () => {
  it("counts a late student, however late, with the minutes", () => {
    const v = [...were("tutor", -2, 60), ...were("student", 40, 60)];
    expect(judge(v, slot)).toEqual({ outcome: "held", why: null });
    expect(timesOf(v, slot).student?.late).toBe(40);
    expect(timesOf(v, slot).tutor?.late).toBe(0);
  });
  it("counts a line that dropped, and a room nobody was seen leaving", () => {
    const v = [...were("tutor", 0), ...were("student", 1, 20, 31)];
    expect(judge(v, slot).outcome).toBe("held");
    expect(timesOf(v, slot).student).toMatchObject({ late: 1, to: slot.end });
  });
});

describe("one person on two devices", () => {
  it("is there until the last of them leaves", () => {
    const student = [...were("student", 0, 6), ...were("student", 5, 60)];
    expect(judge([...student, ...were("tutor", 10, 60)], slot)).toEqual({
      outcome: "held",
      why: null,
    });
    expect(timesOf(student, slot).student).toMatchObject({ late: 0, to: slot.end });
    const tutor = [...were("tutor", -2, 1), ...were("tutor", -1, 20)];
    expect(judge(tutor, slot)).toEqual({ outcome: "missed", why: null });
  });
  it("is not two because the same join was told twice", () => {
    const v = [...were("student", 0, 10), ...were("student", 0), ...were("tutor", 20, 60)];
    expect(judge(v, slot).why).toBe("never_together");
  });
  it("is gone when the room closes, and back when it opens again", () => {
    const closed = { ...waits("room", 10), what: "out" as const };
    const v = [...were("student", 0), ...were("student", 1), closed, ...were("student", 30, 40)];
    expect(judge([...v, ...were("tutor", 15, 25)], slot).why).toBe("never_together");
    expect(judge([...v, ...were("tutor", 35, 60)], slot).outcome).toBe("held");
  });
});

it("a join and a leave in the same second is no stay, and a leave and a return is no gap", () => {
  expect(timesOf(were("student", 5, 5), slot).student).toBeNull();
  expect(judge(were("tutor", 0, 8, 8, 60), slot).outcome).toBe("missed");
});

describe("missed", () => {
  it("needs the tutor there from the start for the whole wait", () => {
    expect(judge(were("tutor", -3, WAIT_MINUTES + 1), slot).outcome).toBe("missed");
    expect(judge(were("tutor", 1, 60), slot).outcome).toBe("missed");
    for (const v of [were("tutor", 6, 60), were("tutor", 0, 9), were("tutor", 0, 4, 11, 60)])
      expect(judge(v, slot)).toEqual({ outcome: "unclear", why: "tutor_not_there_long_enough" });
  });
  it("is never said when a status went out, when they waited at the door, or when they left early", () => {
    const there = were("tutor", 0, 60);
    expect(judge(there, slot, true).why).toBe("status_sent");
    expect(judge([...there, waits("student", 5)], slot).why).toBe("never_let_in");
    expect(judge([...were("student", -6, -1), ...there], slot).why).toBe("left_before");
  });
});

describe("the tutor never came", () => {
  it("when the student was in the room, or waiting at the door", () => {
    expect(judge(were("student", 0, 20), slot).outcome).toBe("tutor_absent");
    expect(judge([waits("student", -2)], slot).outcome).toBe("tutor_absent");
  });
});

describe("unclear", () => {
  it("with no record, or a room opened and closed before the start", () => {
    expect(judge([], slot)).toEqual({ outcome: "unclear", why: "no_record" });
    const early = [...were("tutor", -30, -25), { ...waits("room", -25), what: "out" as const }];
    expect(judge(early, slot)).toEqual({ outcome: "unclear", why: "no_record" });
  });
  it("when an unknown name may be the one who is missing", () => {
    expect(judge([...were("tutor", 0, 60), ...were("other", 2, 60)], slot).why).toBe(
      "unknown_name"
    );
    expect(judge([...were("student", 0, 60), ...were("other", 2, 60)], slot).why).toBe(
      "unknown_name"
    );
    const both = [...were("tutor", 0, 60), ...were("student", 0, 60), ...were("other", 2, 9)];
    expect(judge(both, slot).outcome).toBe("held");
  });
  it("when they were never there together", () => {
    expect(judge([...were("student", 0, 10), ...were("tutor", 20, 60)], slot).why).toBe(
      "never_together"
    );
  });
});

it("closing the room ends every stay", () => {
  const v = [
    ...were("tutor", 0),
    ...were("student", 3),
    { ...waits("room", 50), what: "out" as const },
  ];
  expect(timesOf(v, slot).student?.to).toBe(new Date(START + 50 * 60_000).toISOString());
});

it("names a session by its own status first", () => {
  expect(shownStatus("scheduled", "tutor_absent")).toBe("not_held");
  expect(shownStatus("scheduled", "unclear")).toBe("unclear");
  expect(shownStatus("scheduled", undefined)).toBe("scheduled");
  expect(shownStatus("cancelled", "unclear")).toBe("cancelled");
});

it("says the times in words", () => {
  const c = { from: "2027-01-05T22:03:00Z", to: "2027-01-05T23:00:00Z", late: 3 };
  expect(cameWords(c, "America/Chicago").replace(/\u202f/g, " ")).toBe(
    "4:03 to 5:00 PM, 3 minutes late"
  );
});

describe("whose name it is", () => {
  const one = (id: string, first: string, last: string | null, more = {}): Person => ({
    id,
    first_name: first,
    last_name: last,
    emails: [`${id}@example.com`],
    ...more,
  });
  const people = [one("s1", "José", "Vega"), one("t1", "Maya", "Reed", { zoomId: "Z9" })];
  const who = (g: Parameters<typeof personOf>[0], list = people, alone = true) =>
    personOf(g, list, alone)?.id ?? null;
  it("knows them by email, by their own Zoom, and by name in either order", () => {
    expect(who({ email: "S1@example.com", user_name: "iPad" })).toBe("s1");
    expect(who({ id: "Z9", user_name: "Karman" })).toBe("t1");
    for (const n of ["Jose Vega", "VEGA, José", "jose"]) expect(who({ user_name: n })).toBe("s1");
  });
  it("knows nobody by a device, part of a name, or a name two people share", () => {
    for (const n of ["iPad", "J Vega", "Jos", "", "   "]) expect(who({ user_name: n })).toBeNull();
    expect(who({ user_name: "Maya" }, [one("s1", "Maya", "Cole"), people[1]])).toBeNull();
    expect(who({ user_name: "Maya Reed" }, [one("s1", "Maya", "Reed"), people[1]])).toBeNull();
    expect(who({ user_name: "José" }, people, false)).toBeNull();
  });
});
