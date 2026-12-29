import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MADE } from "./kit";

/* Each sculpture is fetched by itself, in any order. The book once wore two cloths that only the staircase's file made:
   until the staircase had come too, the book failed, and with it the fall into the museum. */
describe("a sculpture's materials", () => {
  const scripts = readdirSync(__dirname)
    .filter((f) => f.endsWith(".js"))
    .map((f) => ({ f, text: readFileSync(join(__dirname, f), "utf8") }));
  const own = (text: string) => [...text.matchAll(/^MADE\.(\w+) =/gm)].map((m) => m[1]);
  const shared = Object.keys(MADE);

  it.each(scripts)("$f uses only its own and the shared ones", ({ text }) => {
    const mine = new Set([...shared, ...own(text)]);
    const borrowed = scripts.flatMap((s) => own(s.text)).filter((k) => !mine.has(k));
    /* a mesh's columns have names of their own */
    const said = text.replace(/^.*setAttribute.*$/gm, "");
    expect(borrowed.filter((k) => new RegExp(`"${k}"|MADE\\.${k}\\b`).test(said))).toEqual([]);
  });
});
