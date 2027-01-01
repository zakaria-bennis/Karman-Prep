import { expect, it } from "vitest";
import { tellApart } from "./apart";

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
