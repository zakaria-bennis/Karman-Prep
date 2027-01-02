// A family that types the whole name where the first is asked for means the same student.
import { expect, it } from "vitest";
import { sameStudent, toldApart } from "./same-name";

it("is the same student with or without the last name, and never a brother or a sister", () => {
  expect(sameStudent("Tessa", "tessa  lindgren")).toBe(true);
  expect(sameStudent("Tessa Lindgren", "Tessa")).toBe(true);
  expect(sameStudent("Tessa", "Tess")).toBe(false);
  expect(sameStudent("Tessa Lindgren", "Zane Lindgren")).toBe(false);
  for (const none of ["", "  ", null]) expect(sameStudent(none, "Tessa")).toBe(false);
  expect(sameStudent("", "")).toBe(false);
});

it("takes the letter the card asks for as another student, and nothing else", () => {
  for (const other of ["Max B", "max b.", "Max  B"]) expect(toldApart("Max", other)).toBe(true);
  // the whole name is the same child typed another way, and the plain one is not told apart
  for (const same of ["Max", "Max Brown", "", null]) expect(toldApart("Max", same)).toBe(false);
  expect(toldApart("Max B", "Max")).toBe(false);
  expect(toldApart(null, "B")).toBe(false);
});
