import { describe, expect, it } from "vitest";
import { classMoney, classPayOf, rateAt, roleAt, type ClassFacts } from "./class-rules";

const NOW = Date.parse("2027-02-10T12:00:00Z");
const held: ClassFacts = {
  status: "scheduled",
  start: "2027-02-09T23:30:00Z",
  end: "2027-02-10T00:30:00Z",
  marked: true,
  role: "tutor",
  school: false,
  rate: 40,
  from: "2027-01-01T12:00:00Z",
};
const of = (over: Partial<ClassFacts>) => classPayOf({ ...held, ...over }, NOW);

describe("whether a class is paid", () => {
  it("is, once it is over and its attendance was taken, whatever its status says", () => {
    expect(of({})).toBe("pay");
    expect(of({ status: "completed" })).toBe("pay");
    expect(of({ rate: 0 })).toBe("pay");
  });
  it("is not decided before it ends", () => expect(of({ end: "2027-02-10T12:00:01Z" })).toBeNull());
  it("says why not", () => {
    expect(of({ status: "cancelled" })).toBe("called_off");
    expect(of({ marked: false })).toBe("unmarked");
    expect(of({ rate: null })).toBe("no_rate");
    expect(of({ role: "admin" })).toBe("admin");
    expect(of({ role: "affiliate_tutor" })).toBe("not_ours");
    expect(of({ school: true })).toBe("school");
    expect(of({ from: "2027-02-09T23:31:00Z" })).toBe("before");
    expect(of({ from: null })).toBe("unread");
  });
});

describe("the money of a class", () => {
  it("is its exact planned minutes at the rate, rounded to the cent once", () => {
    expect(classMoney(60, 40)).toEqual({ hours: 1, amount: 40 });
    expect(classMoney(50, 40)).toEqual({ hours: 0.83, amount: 33.33 });
    expect(classMoney(40, 40)).toEqual({ hours: 0.67, amount: 26.67 });
    expect(classMoney(119, 42.5)).toEqual({ hours: 1.98, amount: 84.29 });
    expect(classMoney(90, 35.01)).toEqual({ hours: 1.5, amount: 52.52 });
  });
});

describe("the role of the class's day", () => {
  it("is the one before the first change after it, two changes at one moment too", () => {
    const at = "2027-02-10T00:00:00Z";
    const changes = [
      { was: 40, role_was: "tutor", changed_at: at },
      { was: 40, role_was: "student", changed_at: at },
    ];
    expect(roleAt("admin", changes, "2027-02-09T00:00:00Z")).toBe("tutor");
    expect(roleAt("admin", changes, "2027-02-11T00:00:00Z")).toBe("admin");
  });
});

describe("the rate of the class's day", () => {
  const changes = [
    { was: "50.00", role_was: "tutor", changed_at: "2027-03-01T00:00:00Z" },
    { was: "40.00", role_was: "tutor", changed_at: "2027-02-10T00:00:00Z" },
  ];
  it("is the one before the first change after it, in any order", () => {
    expect(rateAt(60, changes, "2027-02-09T00:00:00Z")).toBe(40);
    expect(rateAt(60, changes, "2027-02-11T00:00:00Z")).toBe(50);
    expect(rateAt("60.00", changes, "2027-03-02T00:00:00Z")).toBe(60);
  });
  it("is the first one set, when there was none then", () => {
    const first = [
      { was: null, role_was: "tutor", changed_at: "2027-02-10T00:00:00Z" },
      changes[0],
    ];
    expect(rateAt(60, first, "2027-02-09T00:00:00Z")).toBe(50);
    expect(rateAt(null, [], "2027-02-09T00:00:00Z")).toBeNull();
  });
});
