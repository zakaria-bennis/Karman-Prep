import { describe, expect, it } from "vitest";
import { exactly } from "./exact-email";

describe("exactly", () => {
  it("escapes the ilike wildcards so an email matches only itself", () => {
    expect(exactly("a_b@x.com")).toBe("a\\_b@x.com");
    expect(exactly("50%off@x.com")).toBe("50\\%off@x.com");
    expect(exactly("back\\slash@x.com")).toBe("back\\\\slash@x.com");
    expect(exactly("plain@x.com")).toBe("plain@x.com");
  });
});
