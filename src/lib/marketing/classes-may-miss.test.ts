// One number for how many live classes a cohort student may miss: CLASSES_MAY_MISS in offer.ts
// (founder, 2026-12-02: "You can't miss more than two"). The admin portal once worked out three on
// its own. These tests fail if any screen or rule works the number out for itself again.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { attendanceRisk } from "@/lib/admin/portal/classes";
import { slipOf } from "@/lib/tutor-portal/rules";
import { CLASSES_MAY_MISS, GUARANTEE, MARCH_PROGRAM } from "./offer";

const SRC = join(process.cwd(), "src");

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

describe("classes a cohort student may miss", () => {
  it("is two, and matches the classes the guarantee asks for", () => {
    expect(CLASSES_MAY_MISS).toBe(2);
    expect(CLASSES_MAY_MISS).toBe(MARCH_PROGRAM.totalClasses - GUARANTEE.minClassesAttended);
    expect(GUARANTEE.requirements[0]).toContain(
      `${GUARANTEE.minClassesAttended} of the ${MARCH_PROGRAM.totalClasses}`
    );
  });

  it("is worked out in offer.ts and nowhere else", () => {
    const sum =
      /totalClasses\s*-\s*[\w.]*minClassesAttended|[-+]\s*[\w.]*classMakeUpsAllowed|classMakeUpsAllowed\s*[-+]/;
    const elsewhere = sources(SRC)
      .filter((path) => !path.endsWith(join("lib", "marketing", "offer.ts")))
      .filter((path) => sum.test(readFileSync(path, "utf8")))
      .map((path) => path.slice(SRC.length + 1));
    expect(elsewhere).toEqual([]);
  });

  it("means the same to the admin and the tutor", () => {
    const student = {
      track: "cohort" as const,
      lastActive: null,
      joinedAt: null,
      late: [],
      awayUntil: null,
    };
    const now = Date.parse("2026-12-02T12:00:00Z");
    // missed all they may: the admin watches, the tutor is told
    expect(attendanceRisk(CLASSES_MAY_MISS)).toBe("watch");
    expect(slipOf({ ...student, absences: CLASSES_MAY_MISS }, now, "2026-12-02").slip).toBe(
      "classes"
    );
    // one more loses it; one fewer is fine on attendance
    expect(attendanceRisk(CLASSES_MAY_MISS + 1)).toBe("lost");
    expect(attendanceRisk(CLASSES_MAY_MISS - 1)).toBe("fine");
    expect(slipOf({ ...student, absences: CLASSES_MAY_MISS - 1 }, now, "2026-12-02").slip).not.toBe(
      "classes"
    );
  });
});
