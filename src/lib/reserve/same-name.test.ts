// A family that types the whole name where the first is asked for means the same student.
import { expect, it } from "vitest";
import { sameStudent } from "./same-name";

it("is the same student with or without the last name, and never a brother or a sister", () => {
  expect(sameStudent("Tessa", "tessa  lindgren")).toBe(true);
  expect(sameStudent("Tessa Lindgren", "Tessa")).toBe(true);
  expect(sameStudent("Tessa", "Tess")).toBe(false);
  expect(sameStudent("Tessa Lindgren", "Zane Lindgren")).toBe(false);
  for (const none of ["", "  ", null]) expect(sameStudent(none, "Tessa")).toBe(false);
  expect(sameStudent("", "")).toBe(false);
});
