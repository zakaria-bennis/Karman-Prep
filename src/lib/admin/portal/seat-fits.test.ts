import { expect, it } from "vitest";
import { classesFor } from "./seat-fits";

const LOW = "1000 to 1200";
const MID = "1200 to 1400";
const open = [
  { id: "may-low", band: LOW, sat: "2027-05-01" },
  { id: "may-mid", band: MID, sat: "2027-05-01" },
  { id: "june-mid", band: MID, sat: "2027-06-05" },
  { id: "no-sat", band: LOW, sat: null },
];
const ids = (band: string | null, sat: string | null) =>
  classesFor({ band, sat }, open).map((c) => c.id);

it("offers the classes on the SAT the family paid for, in the student's band", () => {
  expect(ids(MID, "2027-05-01")).toEqual(["may-mid"]);
  expect(ids(LOW, "2027-05-01")).toEqual(["may-low", "no-sat"]);
});

it("with none in the band, offers the others on that SAT, and never a class on another", () => {
  expect(classesFor({ band: LOW, sat: "2027-06-05" }, open.slice(0, 3)).map((c) => c.id)).toEqual([
    "june-mid",
  ]);
  expect(classesFor({ band: LOW, sat: "2027-08-28" }, open.slice(0, 3))).toEqual([]);
});

it("with no SAT known, goes by the band alone", () => {
  expect(ids(MID, null)).toEqual(["may-mid", "june-mid"]);
  expect(ids(null, null)).toHaveLength(4);
});
