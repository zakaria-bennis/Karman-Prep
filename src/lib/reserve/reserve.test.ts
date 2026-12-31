import { describe, expect, it } from "vitest";
import { FIRST_COHORT, MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { allPrograms, openPrograms, seatSale } from "./programs";
import { STATIC_SAT_DATES } from "@/lib/sat-dates-static";
import { detailsSchema, emailSchema, registrationSchema, seatSchema } from "./schemas";

describe("the cohorts a family can reserve", () => {
  it("offers the cohorts that run, each until a week before its first class", () => {
    const nov = openPrograms(new Date("2026-11-13T18:00:00Z"));
    expect(nov.map((p) => p.id)).toEqual(NEXT_PROGRAMS.slice(0, 3).map((p) => p.id));
    expect(nov.map((p) => p.month)).toEqual(["May", "June", "August"]);
    // one closes and the class of the next published SAT opens by itself
    const march = openPrograms(new Date("2027-02-23T18:00:00Z"));
    expect(march.map((p) => p.sat)).toEqual(["June 5", "August 28", "September 18"]);
    // after the last published SAT's class there is nothing to sell
    expect(openPrograms(new Date("2028-04-01T18:00:00Z"))).toEqual([]);
  });

  it("keeps registration open through the close day, until midnight Central", () => {
    const ids = (iso: string) => openPrograms(new Date(iso)).map((p) => p.id);
    expect(FIRST_COHORT.enrollmentClosesLabel).toBe("February 22");
    expect(ids("2027-02-22T18:00:00Z")).toContain(FIRST_COHORT.id); // Feb 22, noon CST
    expect(ids("2027-02-23T05:30:00Z")).toContain(FIRST_COHORT.id); // Feb 22, 23:30 CST (Feb 23 in UTC)
    expect(ids("2027-02-23T06:30:00Z")).not.toContain(FIRST_COHORT.id); // Feb 23, 00:30 CST
  });

  it("never sells the class of January 4: it does not run (founder, 2026-12-27)", () => {
    for (const day of ["2026-11-13", "2026-12-27", "2026-12-28"])
      expect(openPrograms(new Date(`${day}T18:00:00Z`)).map((p) => p.id)).not.toContain(
        MARCH_PROGRAM.id
      );
    expect(seatSale(MARCH_PROGRAM.id, new Date("2026-12-27T18:00:00Z"))).toEqual({ open: false });
  });

  it("names each cohort by its SAT in the same words as before, from a real College Board date", () => {
    const all = allPrograms();
    expect(all.slice(0, 3).map((p) => p.sat)).toEqual(["March 6", "May 1", "June 5"]);
    expect(all.slice(0, 3).map((p) => p.closeDay)).toEqual([
      "2026-12-28",
      "2027-02-22",
      "2027-03-29",
    ]);
    // the ids and words of the two classes families have already paid for never change
    expect(all.slice(1, 3).map((p) => [p.id, p.startDate, p.starts])).toEqual([
      ["cohort-may-2027", "2027-03-01", "the week of March 1"],
      ["cohort-june-2027", "2027-04-05", "the week of April 5"],
    ]);
    // one class for each published SAT, none for any other day, each on its own
    const official = STATIC_SAT_DATES.map((d) => d.test_date);
    expect(all.map((p) => p.satDate)).toEqual(official.filter((d) => d >= MARCH_PROGRAM.satDate));
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    // the SAT comes after the first class
    for (const p of all) expect(p.satDate > p.startDate, p.id).toBe(true);
  });
});

describe("what the form may send", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  it("takes the email alone first, tidied", () => {
    const e = emailSchema.parse({ filledBy: "parent", email: " Parent@Example.com " });
    expect(e.email).toBe("parent@example.com");
    for (const bad of [{ email: "not-an-email" }, { filledBy: "tutor" }, { company: "bot" }])
      expect(emailSchema.safeParse({ filledBy: "parent", email: "a@b.co", ...bad }).success).toBe(
        false
      );
  });
  it("takes one full name, a first name and a mobile phone", () => {
    const d = {
      reservationId: id,
      parentName: "Mari O'Neil",
      studentFirst: "Amira",
      phone: "(512) 555-0142",
    };
    expect(detailsSchema.safeParse(d).success).toBe(true);
    expect(detailsSchema.safeParse({ ...d, phone: "" }).success).toBe(false);
    for (const bad of [
      { parentName: "Mari4" },
      { studentFirst: "<script>" },
      { parentName: "x'); DROP TABLE seat_reservations;--" },
      { phone: "12" },
      { reservationId: "1" },
    ])
      expect(detailsSchema.safeParse({ ...d, ...bad }).success).toBe(false);
  });
  it("asks for nothing but the cohort and the way of paying before payment", () => {
    const seat = { reservationId: id, programId: MARCH_PROGRAM.id, payment: "full" };
    expect(seatSchema.safeParse(seat).success).toBe(true);
    expect(seatSchema.safeParse({ ...seat, payment: "free" }).success).toBe(false);
    expect(Object.keys(seatSchema.shape)).toEqual(["reservationId", "programId", "payment"]);
  });
  it("takes the registration answers after payment, and refuses what they cannot be", () => {
    const answers = {
      token: id,
      startScore: "1180",
      goalScore: "1400",
      hardest: "math",
      times: ["saturday"],
      note: "Soccer on Tuesdays",
    };
    expect(registrationSchema.safeParse(answers).success).toBe(true);
    expect(registrationSchema.safeParse({ ...answers, startScore: "" }).success).toBe(true);
    for (const bad of [
      { startScore: "1185" },
      { goalScore: "" },
      { hardest: "everything" },
      { times: [] },
      { times: ["midnight"] },
      { note: "x".repeat(500) },
    ])
      expect(registrationSchema.safeParse({ ...answers, ...bad }).success).toBe(false);
  });
});
