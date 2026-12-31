import { expect, it } from "vitest";
import { maskEmail, maskPhone } from "./mask";

it("a family knows its own email and number, and nobody else can use them", () => {
  expect(maskEmail("dana.carter@example.com")).toBe("d•••@example.com");
  expect(maskEmail("nothing")).toBe("");
  expect(maskPhone("+15125550142")).toBe("•••• 0142");
});
