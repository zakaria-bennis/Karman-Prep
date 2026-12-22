import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));

import { peerNames } from "./extras";

const email = "maya.kim@example.com";

it("names a classmate by first name and last initial, with their full name beside it", () => {
  expect(peerNames({ first_name: "Maya", last_name: "Kim", email })).toEqual({
    displayName: "Maya K.",
    realName: "Maya Kim",
  });
});

it("never gives a classmate's email address, even when they have no name saved", () => {
  const names = peerNames({ first_name: null, last_name: null, email });
  expect(JSON.stringify(names)).not.toContain("@");
  expect(names.realName).toBe(names.displayName);
});
