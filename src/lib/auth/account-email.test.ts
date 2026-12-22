import { expect, it } from "vitest";
import { accountEmail } from "./account-email";

const address = (id: string, status: string | null) => ({
  id,
  emailAddress: `${id}@example.com`,
  verification: status ? { status } : null,
});

it("is the verified primary address, wherever it stands in the list", () => {
  const emailAddresses = [address("old", "verified"), address("main", "verified")];
  expect(accountEmail({ primaryEmailAddressId: "main", emailAddresses })).toBe("main@example.com");
});

it("never prefers an address nobody has proved they own", () => {
  const emailAddresses = [address("typed", "unverified"), address("mine", "verified")];
  expect(accountEmail({ primaryEmailAddressId: "typed", emailAddresses })).toBe("mine@example.com");
  expect(accountEmail({ primaryEmailAddressId: null, emailAddresses })).toBe("mine@example.com");
});

it("keeps the primary address of an account with nothing verified yet, and copes with none", () => {
  const emailAddresses = [address("a", null), address("b", "unverified")];
  expect(accountEmail({ primaryEmailAddressId: "b", emailAddresses })).toBe("b@example.com");
  expect(accountEmail({ primaryEmailAddressId: null, emailAddresses: [] })).toBe("");
  expect(accountEmail(null)).toBe("");
});
