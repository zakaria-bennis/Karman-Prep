import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GOES_WITH, HANDLED, KEPT, STAFF } from "./erase-map";

const DIR = "supabase/migrations/";
const PERSON =
  /(user_ids?|clerk_ids?|student_ids?|parent_ids?|sender_id|recipient_id|recipient_emails|attended_emails|email|phone|first_name|last_name|parent_name|author_name|email_signature|_collected)$/;

/** Every column that names a person, as the migrations leave the database. */
function personColumns(): Set<string> {
  const cols = new Set<string>();
  const add = (table: string, col: string) => PERSON.test(col) && cols.add(`${table}.${col}`);
  const of = (table: string) => [...cols].filter((c) => c.startsWith(`${table}.`));
  for (const file of readdirSync(DIR).sort()) {
    const sql = readFileSync(DIR + file, "utf8").replace(/--.*$/gm, "");
    for (const m of sql.matchAll(
      /create table (?:if not exists )?(?:public\.)?"?(\w+)"?\s*\(([\s\S]*?)\n\s*\)\s*;/gi
    ))
      for (const line of m[2].split("\n")) {
        const col = line.match(/^\s*"?(\w+)"?\s+[a-z]/i)?.[1];
        if (col) add(m[1], col);
      }
    for (const [, table, body] of sql.matchAll(
      /alter table (?:if exists )?(?:only )?(?:public\.)?"?(\w+)"?([\s\S]*?);/gi
    )) {
      for (const a of body.matchAll(/add column (?:if not exists )?"?(\w+)"?/gi)) add(table, a[1]);
      for (const a of body.matchAll(/drop column (?:if exists )?"?(\w+)"?/gi))
        cols.delete(`${table}.${a[1]}`);
      for (const a of body.matchAll(/rename column "?(\w+)"? to "?(\w+)"?/gi)) {
        cols.delete(`${table}.${a[1]}`);
        add(table, a[2]);
      }
      const renamed = body.match(/rename to "?(\w+)"?/i)?.[1];
      if (renamed)
        for (const c of of(table)) {
          cols.delete(c);
          cols.add(renamed + c.slice(table.length));
        }
    }
    for (const m of sql.matchAll(/drop table (?:if exists )?([^;]+);/gi))
      for (const t of m[1].split(","))
        for (const c of of(
          t
            .trim()
            .replace(/^public\./, "")
            .split(/\s/)[0]
        ))
          cols.delete(c);
  }
  return cols;
}

// the newest one is the one the database runs
const newest = (fn: string) =>
  readdirSync(DIR)
    .sort()
    .map((f) => readFileSync(DIR + f, "utf8"))
    .findLast((s) => s.includes(`create or replace function public.${fn}(`))!;
const sql = newest("erase_person");
const deletedBy = new Set([...sql.matchAll(/'(\w+\.\w+)'/g)].map((m) => m[1]));

describe("deleting a person", () => {
  const all = personColumns();

  it("reads the migrations", () => expect(all.size).toBeGreaterThan(150));

  it("every column that names a person has a decision", () => {
    const sorted = new Set([
      ...deletedBy,
      ...[HANDLED, KEPT, GOES_WITH].flatMap((m) => Object.keys(m)),
      ...Object.keys(STAFF),
    ]);
    // a new table with a person in it: add it to erase_person in a new migration, or say here why it stays
    expect([...all].filter((c) => !sorted.has(c))).toEqual([]);
  });

  it("decides nothing about a column that is gone", () => {
    const named = [
      ...[HANDLED, KEPT, GOES_WITH].flatMap((m) => Object.keys(m)),
      ...Object.keys(STAFF),
    ];
    expect(named.filter((c) => !all.has(c))).toEqual([]);
  });

  it("what goes with another row: that row is deleted", () => {
    for (const parent of Object.values(GOES_WITH))
      expect(
        [...deletedBy].some((c) => c.startsWith(`${parent}.`)),
        parent
      ).toBe(true);
  });

  it("everything said to be handled is in the function", () => {
    for (const c of Object.keys(HANDLED)) {
      const [table, column] = c.split(".");
      expect(sql, c).toMatch(
        new RegExp(`(update|delete from) public\\.${table}\\b[^;]*\\b${column}\\b`)
      );
    }
  });

  it("a tutor who was a student before loses what a student does, by the same function", () => {
    const theirs = newest("erase_staff");
    expect(theirs).toMatch(/perform public\.erase_person\(p_user, p_check\)/);
    // its refusals come before anything is deleted
    expect(theirs.indexOf("perform public.erase_person")).toBeLessThan(
      theirs.indexOf("foreach spot")
    );
  });

  it("what does not stay when a tutor or a teacher goes is in their function", () => {
    const theirs = newest("erase_staff");
    for (const [c, why] of Object.entries(STAFF))
      if (!why)
        expect(theirs, c).toMatch(
          new RegExp(`'${c.split(".")[0]}\\.|(update|delete from) public\\.${c.split(".")[0]}\\b`)
        );
  });
});
