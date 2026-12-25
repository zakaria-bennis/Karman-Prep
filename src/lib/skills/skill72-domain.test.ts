import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SKILLS72 } from "./ids72";

// The database allows only the listed skill ids (public.skill72_id). The newest migration that sets the
// list, and the copy the Postgres tests build from, must name every skill the site has.
const ids = SKILLS72.map((s) => s.id).sort();
const listed = (sql: string) => {
  const list = /skill72_id\b[^;]*?check \(value in \(([^)]*)\)\)/i.exec(sql)?.[1] ?? "";
  return [...list.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]).sort();
};

describe("the skill ids the database allows", () => {
  it("are the site's, in the newest migration that sets them", () => {
    const dir = join(process.cwd(), "supabase/migrations");
    const newest = readdirSync(dir)
      .sort()
      .map((f) => listed(readFileSync(join(dir, f), "utf8")))
      .filter((l) => l.length)
      .at(-1);
    expect(newest).toEqual(ids);
  });

  it("are the site's, in the Postgres tests' schema", () => {
    const sql = readFileSync(join(process.cwd(), "src/test/pg/catalog-pool-schema.sql"), "utf8");
    expect(listed(sql)).toEqual(ids);
  });
});
