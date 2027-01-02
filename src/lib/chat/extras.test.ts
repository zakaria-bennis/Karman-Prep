import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));

import { peerNames, shortName } from "./extras";

const email = "maya.kim@example.com";

it("names a classmate by first name and last initial, with their full name beside it", () => {
  expect(peerNames({ first_name: "Maya", last_name: "Kim", email })).toEqual({
    displayName: "Maya K.",
    realName: "Maya Kim",
  });
});

it("calls a person with no name on file by what they are to the one who reads it", () => {
  const nobody = { first_name: null, last_name: " ", email };
  const both = (name: string) => ({ displayName: name, realName: name });
  expect(peerNames({ ...nobody, role: "student" })).toEqual(both("Classmate"));
  expect(peerNames({ ...nobody, role: "student" }, "Student")).toEqual(both("Student"));
  expect(peerNames({ ...nobody, role: "tutor" })).toEqual(both("Tutor"));
  expect(shortName({ ...nobody, role: "affiliate_tutor" }, "Your tutor")).toBe("Your tutor");
  // who they are was not read
  expect(shortName(nobody)).toBe("Someone");
});
