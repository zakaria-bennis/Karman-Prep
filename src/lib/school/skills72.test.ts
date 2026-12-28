import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { SKILLS72, currentSkillId } from "@/lib/skills/ids72";
import { SUB_SKILLS } from "@/lib/subskills/taxonomy";
import {
  DOMAINS72,
  levels72,
  percent72,
  skills72Of,
  squareLevel,
  strong72,
  target72,
} from "./skills72";

describe("the school portal on the student skills", () => {
  it("has the eight Domains, four of each section, holding every skill once", () => {
    expect(DOMAINS72).toHaveLength(8);
    expect(DOMAINS72.filter((d) => d.section === "Reading and Writing")).toHaveLength(4);
    expect(DOMAINS72.slice(0, 4).every((d) => d.section === "Reading and Writing")).toBe(true);
    const ids = DOMAINS72.flatMap((d) => d.skills.map((k) => k.id));
    expect(ids.sort()).toEqual(SKILLS72.map((s) => s.id).sort());
    // Domain quizzes keep their stored ids
    expect(DOMAINS72.map((d) => d.id)).toContain("algebra");
    expect(DOMAINS72.every((d) => !d.id.includes(" "))).toBe(true);
  });

  it("files every old sub-skill and catalog skill under a skill of the list", () => {
    for (const id of [...SUB_SKILLS.map((s) => s.id), ...CATALOG_SKILLS.map((c) => c.id)])
      expect(target72(id), id).not.toBeNull();
    expect(Object.keys(BRIDGE).every((id) => SKILLS72.some((s) => s.id === id))).toBe(true);
  });

  it("reads skill set scopes, skill ids and old ids", () => {
    expect(skills72Of("set72:m-percentages")).toEqual(["m-percentages"]);
    expect(skills72Of("m-percentages")).toEqual(["m-percentages"]);
    expect(skills72Of("ma-skill-percentages--of")).toEqual(["m-percentages"]);
    // a skill that ended counts as the one that took it in
    expect(skills72Of("set72:m-radians")).toEqual(["m-circles"]);
    // a sub-skill two skills read counts for both
    expect(skills72Of("rw-skill-command-of-evidence--data")).toHaveLength(2);
    expect(skills72Of("nope")).toEqual([]);
  });

  it("gives the levels the student's portal shows, by Domain", () => {
    const own = (id: string) =>
      new Map(id === "m-percentages" ? [["ma-skill-percentages--change", 4 as const]] : []);
    const none = levels72(() => new Map());
    expect(percent72(none)).toBe(0);
    const levels = levels72(own);
    const pct = levels.flatMap((d) => d.skills).find((k) => k.id === "m-percentages");
    expect(pct?.level).toBe(3);
    expect(percent72(levels)).toBe(Math.round((3 / (SKILLS72.length * 4)) * 100));
    const pd = levels.find((d) => d.skills.some((k) => k.id === "m-percentages"))!;
    expect(strong72(pd)).toBe(1);
    expect(([0, 1, 2, 3, 4] as const).map(squareLevel)).toEqual([0, 2, 3, 4, 4]);
  });

  it("reads a skill's saved level first, as the student's portal does (data audit, 2026-12-04)", () => {
    const bridged = () => new Map([["ma-skill-percentages--change", 4 as const]]);
    // the set rule saved Bronze for Percentages; the old answers alone would read Gold
    const levels = levels72(bridged, new Map([["m-percentages", 1]]));
    const pct = levels.flatMap((d) => d.skills).find((k) => k.id === "m-percentages");
    expect(pct?.level).toBe(1);
    // a skill with no saved level still reads the bridge
    expect(
      levels72(bridged)
        .flatMap((d) => d.skills)
        .find((k) => k.id === "m-percentages")?.level
    ).toBe(3);
  });

  it("migrates every old id to the skill the app reads it as", () => {
    const sql = readFileSync(
      join(process.cwd(), "supabase/migrations/20261129200000_school_assignments_skills72.sql"),
      "utf8"
    );
    const rows = [...sql.matchAll(/\('([^']+)', '([^']+)', '((?:[^']|'')+)'\)/g)];
    expect(rows.length).toBe(
      new Set([...SUB_SKILLS.map((s) => s.id), ...CATALOG_SKILLS.map((c) => c.id)]).size
    );
    // the names in that file are those of its day: only the ids are read
    for (const [, oldId, newId] of rows) expect(target72(oldId)).toBe(currentSkillId(newId));
  });
});
