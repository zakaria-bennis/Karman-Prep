import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Without a rule in public/_headers, Cloudflare asks the browser to check a picture again on every visit.
const root = path.resolve(process.cwd(), "public");
const rules = new Map(
  readFileSync(path.join(root, "_headers"), "utf8")
    .split(/\n(?=\/)/)
    .filter((block) => block.startsWith("/"))
    .map((block) => [block.split("\n")[0], block] as const)
);
const folders = readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe("the files the site serves as they are", () => {
  it.each(folders)("keeps /%s for a day in the browser", (folder) => {
    expect(rules.get(`/${folder}/*`)).toContain(
      "Cache-Control: public, max-age=86400, stale-while-revalidate=604800"
    );
  });
});
