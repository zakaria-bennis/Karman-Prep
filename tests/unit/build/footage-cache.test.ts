import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { frameUrl } from "@/lib/footage/frames";

// The filmed descent is hundreds of small frames (public/footage). Without a cache rule Cloudflare serves
// them with max-age=0, and every visit asks for each frame again. This keeps the rule from being dropped.
const headers = readFileSync(join(process.cwd(), "public/_headers"), "utf8");

/** The header lines under one path rule in public/_headers. */
function rule(path: string): string[] {
  const lines = headers.split("\n");
  const at = lines.findIndex((l) => l.trim() === path);
  if (at < 0) return [];
  const out: string[] = [];
  for (const l of lines.slice(at + 1)) {
    if (!/^\s+\S/.test(l)) break;
    out.push(l.trim());
  }
  return out;
}

describe("the film's cache rule", () => {
  it("caches /footage/* the way /site/* is cached", () => {
    const footage = rule("/footage/*");
    expect(footage).toContain("Cache-Control: public, max-age=86400, stale-while-revalidate=604800");
    expect(footage).toEqual(rule("/site/*"));
  });

  it("is never immutable, since frame names stay the same when the frames change", () => {
    expect(rule("/footage/*").join(" ")).not.toContain("immutable");
  });

  it("covers the paths the frames are served from", () => {
    expect(frameUrl("dark", "phone", 0).startsWith("/footage/")).toBe(true);
  });
});

// The other folders of named pictures and files (launch checklist, 2026-12-10): the same day-long rule.
describe("the other public folders' cache rules", () => {
  for (const folder of ["film", "scenes", "figures", "question-figures", "vocabulary", "images", "brand"]) {
    it(`caches /${folder}/* the way /site/* is cached`, () => {
      expect(rule(`/${folder}/*`)).toEqual(rule("/site/*"));
    });
  }
});
