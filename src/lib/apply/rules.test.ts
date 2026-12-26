import { describe, expect, it } from "vitest";
import { APPLY_ERRORS, APPLY_RULES, FILE_MAX, MB, clock, fileProblem, plainType } from "./rules";
import { aboutSchema, teachingSchema } from "./schema";

describe("an application's answers", () => {
  it("takes a real SAT score, or none", () => {
    for (const ok of ["", " ", "400", "1580", "1600"]) expect(APPLY_RULES.score(ok), ok).toBe("");
    for (const bad of ["390", "1610", "1585", "15", "abc", "1600.0"])
      expect(APPLY_RULES.score(bad), bad).toBe(APPLY_ERRORS.score);
  });

  it("asks for an adult, a role and a subject from the lists", () => {
    expect(APPLY_RULES.adult("")).toBe(APPLY_ERRORS.adult);
    expect(APPLY_RULES.adult("yes")).toBe("");
    expect(APPLY_RULES.occupation("Astronaut")).toBe(APPLY_ERRORS.occupation);
    expect(APPLY_RULES.subjects("Both")).toBe("");
  });

  it("is checked again on the server, and cleaned", () => {
    const about = { name: " Dana\n Reyes ", email: "Dana@Example.org ", phone: "", adult: "yes" };
    expect(aboutSchema.parse(about)).toMatchObject({
      name: "Dana Reyes",
      email: "dana@example.org",
      phone: null,
    });
    expect(aboutSchema.safeParse({ ...about, website: "spam" }).success).toBe(false);
    expect(aboutSchema.safeParse({ ...about, adult: "no" }).success).toBe(false);
    const teaching = {
      occupation: "PhD student",
      subjects: "Math",
      score: "",
      experience: "I taught algebra for two years.",
    };
    expect(teachingSchema.parse(teaching).score).toBeNull();
    expect(teachingSchema.parse({ ...teaching, score: "1540" }).score).toBe(1540);
    expect(teachingSchema.safeParse({ ...teaching, experience: "Yes" }).success).toBe(false);
  });
});

describe("an application's files", () => {
  it("takes a PDF and a video, whatever codec the browser names", () => {
    expect(plainType("video/webm;codecs=vp8,opus")).toBe("video/webm");
    expect(fileProblem("video", { size: MB, type: "video/webm;codecs=vp8,opus" })).toBe("");
    expect(fileProblem("resume", { size: MB, type: "application/pdf" })).toBe("");
    expect(fileProblem("resume", { size: MB, type: "image/png" })).toMatch(/PDF/);
    expect(fileProblem("video", { size: MB, type: "application/pdf" })).toMatch(/video/);
  });

  it("refuses an empty one and one that is too big", () => {
    expect(fileProblem("video", { size: 0, type: "video/mp4" })).toMatch(/empty/);
    expect(fileProblem("video", { size: FILE_MAX + 1, type: "video/mp4" })).toMatch(/50 MB/);
    expect(fileProblem("resume", { size: 11 * MB, type: "application/pdf" })).toMatch(/10 MB/);
  });

  it("says a length as a clock", () => {
    expect([clock(0), clock(65.4), clock(120)]).toEqual(["0:00", "1:05", "2:00"]);
  });
});
