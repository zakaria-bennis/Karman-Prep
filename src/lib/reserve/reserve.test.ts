import { describe, expect, it } from "vitest";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { allPrograms, openPrograms } from "./programs";
import { STATIC_SAT_DATES } from "@/lib/sat-dates-static";
import { detailsSchema, emailSchema, registrationSchema, seatSchema } from "./schemas";

describe("the cohorts a family can reserve", () => {
  it("offers the cohorts for the next three SATs, each until a week before its first class", () => {
    const nov = openPrograms(new Date("2026-11-13T18:00:00Z"));
    expect(nov.map((p) => p.id)).toEqual([MARCH_PROGRAM.id, ...NEXT_PROGRAMS.map((p) => p.id)]);
    expect(nov.map((p) => p.month)).toEqual(["March", "May", "June"]);
    expect(openPrograms(new Date("2028-01-01T18:00:00Z"))).toEqual([]);
  });

  it("keeps registration open through the close day, until midnight Central", () => {
    const ids = (iso: string) => openPrograms(new Date(iso)).map((p) => p.id);
    expect(MARCH_PROGRAM.enrollmentClosesLabel).toBe("December 28, 2026");
    expect(ids("2026-12-27T18:00:00Z")).toContain(MARCH_PROGRAM.id); // Dec 27, noon CST
    expect(ids("2026-12-29T05:30:00Z")).toContain(MARCH_PROGRAM.id); // Dec 28, 23:30 CST (Dec 29 in UTC)
    expect(ids("2026-12-29T06:30:00Z")).not.toContain(MARCH_PROGRAM.id); // Dec 29, 00:30 CST
    expect(ids("2027-01-02T18:00:00Z")).not.toContain(MARCH_PROGRAM.id); // long closed
  });

  it("names each cohort by its SAT in the same words as before, from a real College Board date", () => {
    const all = allPrograms();
    expect(all.map((p) => p.sat)).toEqual(["March 6", "May 1", "June 5"]);
    expect(all.map((p) => p.closeDay)).toEqual(["2026-12-28", "2027-02-22", "2027-03-29"]);
    const official = STATIC_SAT_DATES.map((d) => d.test_date);
    for (const p of all) expect(official, p.id).toContain(p.satDate);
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
