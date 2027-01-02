import { describe, expect, it } from "vitest";
import { codeOf, COUNTRIES, findCountry, US } from "./countries";
import { STATES } from "./lists";
import { zoneFor } from "./where";

describe("where somebody teaches from", () => {
  it("has the United States on top, and every country once with its code", () => {
    expect(COUNTRIES[0]).toBe(US);
    expect(new Set(COUNTRIES).size).toBe(COUNTRIES.length);
    expect(COUNTRIES.every((c) => /^[A-Z]{2}$/.test(codeOf(c) ?? ""))).toBe(true);
  });
  it("finds a country by its name, its short name, and without its accents", () => {
    for (const t of ["usa", "us", "america", "united"]) expect(findCountry(t)[0]).toBe(US);
    expect(findCountry("uk")[0]).toBe("Ukraine");
    expect(findCountry("uk")).toContain("United Kingdom");
    expect(findCountry("cote")[0]).toBe("Côte d'Ivoire");
    expect(findCountry("korea")).toEqual(["North Korea", "South Korea"]);
    expect(findCountry("zzz")).toEqual([]);
  });
  it("knows a zone for every state", () => {
    expect(STATES.filter((x) => !zoneFor(US, x, "Asia/Tokyo"))).toEqual([]);
    expect(STATES.filter((x) => zoneFor(US, x, "Asia/Tokyo") === "Asia/Tokyo")).toEqual([]);
  });
  it("takes the device's own zone where the state has it, and the state's where it has not", () => {
    expect(zoneFor(US, "Texas", "America/Denver")).toBe("America/Denver");
    expect(zoneFor(US, "Texas", "America/New_York")).toBe("America/Chicago");
    expect(zoneFor(US, "Arizona", "America/Phoenix")).toBe("America/Phoenix");
    expect(zoneFor(US, "Indiana", "America/Indiana/Indianapolis")).toBe(
      "America/Indiana/Indianapolis"
    );
    expect(zoneFor(US, "", "America/Denver")).toBe("");
  });
});
