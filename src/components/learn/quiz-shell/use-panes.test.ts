import { describe, expect, it } from "vitest";
import { panesFor } from "./use-panes";

describe("panesFor", () => {
  it("keeps two panes on a wide screen with nothing beside them", () => {
    for (const width of [1133, 1180, 1280, 1440, 2560])
      expect(panesFor("wide", width, false)).toBe("wide");
  });
  it("joins them beside the explanation on a tablet held sideways and a small laptop", () => {
    for (const width of [1133, 1180, 1280, 1366])
      expect(panesFor("wide", width, true)).toBe("medium");
    for (const width of [1440, 1728, 1920]) expect(panesFor("wide", width, true)).toBe("wide");
  });
  it("lets a picture keep its pane beside the explanation on a laptop, not on a tablet", () => {
    expect(panesFor("wide", 1180, true, true)).toBe("medium");
    for (const width of [1200, 1280, 1366])
      expect(panesFor("wide", width, true, true)).toBe("wide");
  });
  it("joins them beside the calculator, which takes half the screen, until 1728", () => {
    expect(panesFor("wide", 1440 / 2 - 12, false)).toBe("medium");
    expect(panesFor("wide", 1728 / 2 - 12, false)).toBe("wide");
  });
  it("never changes a phone or an upright tablet, nor a screen not measured yet", () => {
    expect(panesFor("compact", 390, true)).toBe("compact");
    expect(panesFor("medium", 1024, false)).toBe("medium");
    expect(panesFor("wide", null, true)).toBe("wide");
  });
});
