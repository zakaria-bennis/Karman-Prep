import { describe, expect, it } from "vitest";
import { payPath, payToken, readPayToken } from "./pay-link";

const ID = "da000000-0000-4000-8000-0000000000a1";
const OTHER = "da000000-0000-4000-8000-0000000000a2";

describe("the link a student sends a parent to pay", () => {
  it("names the one student it was made for", () => {
    const token = payToken(ID, "s3cret")!;
    expect(readPayToken(token, "s3cret")).toBe(ID);
    expect(payPath(token)).toMatch(/^\/join\/pay\/[A-Za-z0-9_-]{44}$/);
  });

  it("cannot be made for another student without the secret", () => {
    const token = payToken(ID, "s3cret")!;
    const swapped = payToken(OTHER, "guess")!.slice(0, 22) + token.slice(22);
    expect(readPayToken(swapped, "s3cret")).toBeNull();
    expect(readPayToken(payToken(ID, "guess")!, "s3cret")).toBeNull();
    for (const bad of ["", "x", `${token}x`, token.slice(1)])
      expect(readPayToken(bad, "s3cret")).toBeNull();
  });

  it("is never made or read where the secret is missing", () => {
    expect(payToken(ID, undefined)).toBeNull();
    expect(payToken("not an id", "s3cret")).toBeNull();
    expect(readPayToken(payToken(ID, "s3cret")!, undefined)).toBeNull();
  });
});
