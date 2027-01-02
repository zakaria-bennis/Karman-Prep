import { expect, it } from "vitest";
import { chatNames } from "./chatNames";

const who = (clerkId: string, first: string, last: string, cohortId?: string | null) => ({
  ...{ id: clerkId, clerkId, first, name: `${first} ${last}`.trim() },
  ...(cohortId === undefined ? {} : { cohortId }),
});
const classes = [{ id: "c", name: "Tuesday class" }];

it("leaves names nobody shares as they are", () => {
  expect(
    chatNames([who("a", "Maya", "Chen", "c"), who("b", "Maya", "Diaz", "c")], classes)
  ).toEqual(new Map());
});

it("gives two with one first name and initial their whole names", () => {
  const all = [
    who("a", "Maya", "Chen", "c"),
    who("b", "Maya", "Cole", null),
    who("o", "Omar", "Haddad", "c"),
  ];
  expect([...chatNames(all, classes)]).toEqual([
    ["a", "Maya Chen"],
    ["b", "Maya Cole"],
  ]);
});

it("says the class, or Private, where the whole name is the same", () => {
  const all = [
    who("a", "Maya", "Chen", "c"),
    who("b", "Maya", "Chen", null),
    who("d", "Maya", "Chen"),
  ];
  expect([...chatNames(all, classes).values()]).toEqual([
    "Maya Chen, Tuesday class",
    "Maya Chen, Private",
    "Maya Chen",
  ]);
});
