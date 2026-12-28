import { expect, it } from "vitest";
import { teacherOf } from "./teacher";

it("names the teacher by first name, with the site's own photo of that tutor when there is one", () => {
  expect(teacherOf({ first_name: "Zakaria", last_name: "Bennis" })).toEqual({
    name: "Zakaria",
    photo: "/site/tutors/people/zakaria-b.webp",
  });
  // the same first name, another person: no one else's face
  expect(teacherOf({ first_name: "Zakaria", last_name: "Khan" })?.photo).toBeNull();
  expect(teacherOf({ first_name: "David", last_name: null })).toEqual({
    name: "David",
    photo: null,
  });
});

it("says nothing when nobody teaches it yet", () => {
  expect(teacherOf(undefined)).toBeNull();
  expect(teacherOf({ first_name: " ", last_name: "Bennis" })).toBeNull();
});
