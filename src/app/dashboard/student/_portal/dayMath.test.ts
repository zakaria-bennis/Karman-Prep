// The portal's dates step by calendar days (review of PR 474, 2026-12-08): across a daylight-saving
// change a 24-hour step lands at 23:00 the day before and shows the wrong date. Run in Central, east
// and west of it (New York, Los Angeles) and in Tokyo (no daylight saving, far from Central), so a
// version on "this browser's clock" cannot pass.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dayStart } from "@/lib/dates/calendar-days";
import { dateOf, short, type Student } from "./progressData";
import { realWeek, weekOf } from "./homeworkData";
import { standIn, standInSat } from "./scheduleData";

const student = (today: string, days: number) =>
  ({ label: "real", days, exams: [], now: 0, testIn: null, today }) as unknown as Student;
const dates = (week: { date: Date; from: number }[]) => week.map((d) => [d.date.getDate(), d.from]);

describe.each([
  "America/Chicago",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Asia/Tokyo",
])("in %s", (zone) => {
  const was = process.env.TZ;
  beforeAll(() => void (process.env.TZ = zone));
  afterAll(() => void (process.env.TZ = was));

  it("Progress: the first day of a log begun Mar 1 is Mar 1, seen from after the spring change", () => {
    const s = student("2027-03-20", 19);
    expect(short(dateOf(s, 0))).toBe("Mar 1");
    expect(short(dateOf(s, 13))).toBe("Mar 14");
    expect(short(dateOf(s, 19))).toBe("Mar 20");
    // and across the fall change
    expect(short(dateOf(student("2026-11-08", 14), 0))).toBe("Oct 25");
  });

  it("Progress: a log begun in October, seen in December, steps across the Nov 1 fall-back", () => {
    // begun Oct 20; today Dec 9 is day 50
    const s = student("2026-12-09", 50);
    expect(short(dateOf(s, 0))).toBe("Oct 20");
    expect(short(dateOf(s, 11))).toBe("Oct 31");
    expect(short(dateOf(s, 12))).toBe("Nov 1");
    expect(short(dateOf(s, 13))).toBe("Nov 2");
    expect(short(dateOf(s, 50))).toBe("Dec 9");
    // the dates were right before too (stepping back from December lands at 1 am on the right day);
    // now each is the day's own midnight, as the calendar's day lookup expects
    expect(dateOf(s, 0).getHours()).toBe(0);
    expect(dateOf(s, 13).getHours()).toBe(0);
  });

  it("Homework: the week of the spring change runs Sunday 14 to Saturday 20", () => {
    const today = dayStart("2027-03-17"); // a Wednesday
    const want = [14, 15, 16, 17, 18, 19, 20].map((d, i) => [d, i - 3]);
    expect(dates(weekOf(0, today))).toEqual(want);
    expect(dates(realWeek(0, { work: [], classes: [] }, today))).toEqual(want);
    expect(weekOf(0, today)[0].date.getDay()).toBe(0);
    // next week from the Saturday before the change, and the week of the fall change
    expect(dates(weekOf(1, dayStart("2027-03-13")))[0]).toEqual([14, 1]);
    expect(dates(weekOf(0, dayStart("2026-11-04")))[0]).toEqual([1, -3]);
  });

  it("Homework: an outside tutor's session is on the student's own day and clock", () => {
    const today = dayStart("2026-12-22");
    const at = new Date(2026, 11, 23, 23, 30).getTime();
    const week = realWeek(
      0,
      { work: [], classes: [{ from: 2, time: "wrong", at, minutes: 60 }] },
      today
    );
    const day = week.find((d) => d.class)!;
    expect([day.date.getDate(), day.class, day.session]).toEqual([23, "11:30 PM", 60]);
  });

  it("Homework: a class is on the student's own day and clock too, at home and abroad", () => {
    const today = dayStart("2026-12-22"); // a Tuesday
    const at = Date.parse("2026-12-23T01:00:00Z"); // 7:00 PM Central, that Tuesday
    const week = realWeek(0, { work: [], classes: [{ from: 0, time: "7:00 PM", at }] }, today);
    const day = week.find((d) => d.class)!;
    const want: Record<string, [number, string]> = {
      "America/Chicago": [22, "7:00 PM"],
      "America/New_York": [22, "8:00 PM"],
      "America/Los_Angeles": [22, "5:00 PM"],
      "Europe/London": [23, "1:00 AM"],
      "Asia/Tokyo": [23, "10:00 AM"],
    };
    expect([day.date.getDate(), day.class]).toEqual(want[zone]);
  });

  it("Schedule: the design page's sessions keep their hour across the change, and its SAT its day", () => {
    const today = dayStart("2027-03-12"); // a Friday; the clocks change on Sunday
    const account = standIn("private-20", today.getTime(), {}, today);
    const next = account.sessions.filter((x) => x.state === "booked").map((x) => new Date(x.start));
    expect(next.map((d) => [d.getDate(), d.getHours(), d.getMinutes()])).toEqual([
      [14, 16, 30],
      [18, 10, 0],
    ]);
    expect(new Date(standInSat(dayStart("2027-02-28").getTime())).getDate()).toBe(20);
    expect(new Date(standInSat(dayStart("2026-10-20").getTime())).getHours()).toBe(0);
  });
});
