// Every table the migrations make has row rules switched on, in the same or a later migration. Without
// them, a right granted by mistake opens the whole table; with them, it opens nothing.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DIR = path.resolve(__dirname, "../../../../supabase/migrations");
const NAME = String.raw`(?:only\s+)?(?:"?public"?\.)?"?([a-z_][a-z0-9_]*)"?`;

/** Tables made in public, less those dropped or renamed away, that never get row rules. */
export function tablesWithoutRules(files: string[]): string[] {
  const made = new Set<string>();
  const ruled = new Set<string>();
  for (const text of files) {
    const sql = text.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    const each = (re: string, use: (m: RegExpMatchArray) => void) =>
      [...sql.matchAll(new RegExp(re, "gi"))].forEach(use);
    each(
      String.raw`(?:^|[;\s])create\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?${NAME}(?=[\s(])`,
      (m) => {
        made.add(m[1].toLowerCase());
      }
    );
    each(
      String.raw`alter\s+table\s+(?:if\s+exists\s+)?${NAME}\s+enable\s+row\s+level\s+security`,
      (m) => {
        ruled.add(m[1].toLowerCase());
      }
    );
    // a loop over a list of names: DO $$ ... array['a','b'] ... execute format('... enable row level ...')
    each(String.raw`\bdo\s+(\$\w*\$)([\s\S]*?)\1`, (m) => {
      if (/execute[\s\S]*enable\s+row\s+level\s+security/i.test(m[2]))
        for (const [, name] of m[2].matchAll(/'([a-z_][a-z0-9_]*)'/gi))
          ruled.add(name.toLowerCase());
    });
    each(String.raw`drop\s+table\s+(?:if\s+exists\s+)?${NAME}`, (m) => {
      made.delete(m[1].toLowerCase());
    });
  }
  return [...made].filter((t) => !ruled.has(t)).sort();
}

const migrations = () =>
  readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => readFileSync(path.join(DIR, f), "utf8"));

describe("tables and their row rules", () => {
  it("every table has row rules", () => {
    expect(tablesWithoutRules(migrations())).toEqual([]);
  });

  it("a new table without them is named", () => {
    expect(tablesWithoutRules([...migrations(), "create table public.made_up (id int);"])).toEqual([
      "made_up",
    ]);
    expect(
      tablesWithoutRules([
        "create table made_up (id int); alter table public.made_up enable row level security;",
      ])
    ).toEqual([]);
  });
});
