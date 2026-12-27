import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { pairs, section } from "./site-copy";
import { TUTOR_PHOTOS, tutorsShown } from "./tutors";

it("every tutor has a photo that exists and a name of their own", () => {
  for (const { src } of TUTOR_PHOTOS)
    expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
  expect(new Set(TUTOR_PHOTOS.map((t) => t.name)).size).toBe(TUTOR_PHOTOS.length);
});

it("a tutor's kind is one the site's words name, and a tutor without one shows only the name", () => {
  const kinds = pairs(section(12).credentials);
  const names = kinds.map(([k]) => k);
  for (const { name, kind } of TUTOR_PHOTOS) if (kind) expect(names, name).toContain(kind);
  const shown = tutorsShown(kinds);
  TUTOR_PHOTOS.forEach((t, i) => {
    if (!t.kind && !t.line) expect(shown[i].line).toBeUndefined();
  });
});

it("a tutor's kind reads as one person, with the site's line for it", () => {
  const shown = tutorsShown([["Professors", "A made-up line."]]);
  const at = TUTOR_PHOTOS.findIndex((t) => t.kind === "Professors");
  expect(shown[at].line).toBe("Professor. A made-up line.");
});
