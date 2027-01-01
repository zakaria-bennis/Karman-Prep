import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { classLabels, tellApart } from "./apart";

it("adds the email to names two people share, and to no other", () => {
  const people = [
    { name: "Aisha Haddad", email: "a1@example.org" },
    { name: "Tomas Long", email: "t@example.org" },
    { name: "Aisha Haddad", email: "a2@example.org" },
  ];
  expect(tellApart(people, (p) => p.email).map((p) => p.name)).toEqual([
    "Aisha Haddad, a1@example.org",
    "Tomas Long",
    "Aisha Haddad, a2@example.org",
  ]);
});

// a day of this year is said without it
beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-01T18:00:00Z") }));
afterEach(() => void vi.useRealTimers());

// two classes of one name in a menu are told apart by the first thing that differs
const c = (over = {}) => ({
  name: "Tuesday",
  tutor: "Tia West",
  startsOn: "2026-11-17T23:00:00Z",
  satDate: "2027-03-13",
  createdAt: "2026-11-01T18:00:00Z",
  ...over,
});

it("leaves a name that is there once", () => {
  expect(classLabels([c(), c({ name: "Monday" })])).toEqual(["Tuesday", "Monday"]);
});

it("says the tutor, else the day it starts, the SAT, the day it was made, else a number", () => {
  expect(classLabels([c(), c({ tutor: "Theo Lane" })])).toEqual([
    "Tuesday, Tia West",
    "Tuesday, Theo Lane",
  ]);
  expect(classLabels([c(), c({ startsOn: "2026-11-24T23:00:00Z" })])[1]).toBe(
    "Tuesday, starts Nov 24"
  );
  expect(classLabels([c(), c({ satDate: "2027-05-01" })])[1]).toBe("Tuesday, SAT May 1, 2027");
  const later = c({ createdAt: "2026-11-09T18:00:00Z" });
  expect(classLabels([later, c()])).toEqual(["Tuesday, made Nov 9", "Tuesday, made Nov 1"]);
  expect(classLabels([c({ createdAt: "2026-11-01T19:00:00Z" }), c()])).toEqual([
    "Tuesday, 2",
    "Tuesday, 1",
  ]);
});
