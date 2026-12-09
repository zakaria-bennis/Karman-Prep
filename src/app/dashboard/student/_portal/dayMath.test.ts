// The portal's dates step by calendar days (review of PR 474, 2026-12-08): across a daylight-saving
// change a 24-hour step lands at 23:00 the day before and shows the wrong date. Run in Central and in
// Tokyo (no daylight saving, far from Central), so a version on "this browser's clock" cannot pass.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dayStart } from "@/lib/dates/calendar-days";
import { dateOf, short, type Student } from "./progressData";
import { realWeek, weekOf } from "./homeworkData";
import { standIn, standInSat } from "./scheduleData";

const student = (today: string, days: number) =>
  ({ label: "real", days, exams: [], now: 0, testIn: null, today }) as unknown as Student;
const dates = (week: { date: Date; from: number }[]) => week.map((d) => [d.date.getDate(), d.from]);

describe.each(["America/Chicago", "Asia/Tokyo"])("in %s", (zone) => {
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
