import { expect, it } from "vitest";
import { readSignedId, signId } from "./signed-id";

const ID = "11111111-1111-4111-8111-111111111111";

it("opens only with its own secret, for its own purpose, unchanged", () => {
  const token = signId("private-order", ID, "secret")!;
  expect(token).toMatch(/^[A-Za-z0-9_-]{44}$/);
  expect(readSignedId("private-order", token, "secret")).toBe(ID);
  expect(readSignedId("private-order", token, "other")).toBeNull();
  // a student's invitation is not the family's payment page
  expect(readSignedId("private-hours", token, "secret")).toBeNull();
  const turned = (token[0] === "A" ? "B" : "A") + token.slice(1);
  expect(readSignedId("private-order", turned, "secret")).toBeNull();
  expect(readSignedId("private-order", "", "secret")).toBeNull();
  expect(readSignedId("private-order", token, undefined)).toBeNull();
});
