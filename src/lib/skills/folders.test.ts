import { describe, expect, it } from "vitest";
import { FOLDERS72, inFolders, nameInFolder } from "./folders";
import { SKILLS72 } from "./ids72";

describe("the skills page's folders", () => {
  it("hold every skill once, in its own domain", () => {
    expect(FOLDERS72.flatMap((f) => f.ids).sort()).toEqual(SKILLS72.map((s) => s.id).sort());
    const domain = new Map(SKILLS72.map((s) => [s.id, s.domain]));
    for (const f of FOLDERS72) for (const id of f.ids) expect(domain.get(id), id).toBe(f.domain);
  });

  it("hold two to four skills, so every stack fits beside its name", () => {
    for (const f of FOLDERS72) {
      expect(f.ids.length, f.name).toBeGreaterThanOrEqual(2);
      expect(f.ids.length, f.name).toBeLessThanOrEqual(4);
    }
    expect(new Set(FOLDERS72.map((f) => f.name)).size).toBe(FOLDERS72.length);
  });

  it("do not say the folder's name again on each skill", () => {
    expect(nameInFolder("Transitions", "Transitions: contrast")).toBe("Contrast");
    expect(nameInFolder("Quadratics", "Number of solutions: quadratic")).toBe(
      "Number of solutions: quadratic"
    );
    for (const d of new Set(SKILLS72.map((s) => s.domain)))
      for (const f of inFolders(d, SKILLS72)) {
        const names = f.skills.map((s) => nameInFolder(f.name, s.name));
        expect(names.length).toBeGreaterThan(1);
        expect(new Set(names).size).toBe(names.length);
      }
  });
});
