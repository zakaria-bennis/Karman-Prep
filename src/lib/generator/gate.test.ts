// The gate between generated questions and students (founder, 2026-12-02): an ungraded generated
// question can reach a student by no path. The rule itself is one database function,
// public.servable(); these tests prove every student read goes through it, and that the rule says
// what he asked.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { SERVABLE, servableOnly } from "./gate";

const ROOT = join(__dirname, "..", "..", "..");
const SRC = join(ROOT, "src");

/** Reads of quiz_questions that never serve a student, each with why. Anything else must be gated. */
const NOT_STUDENT_PATHS: Record<string, string> = {
  "src/lib/generator/admin.ts": "admin counts and marks, behind adminOrNull",
  "src/lib/generator/persist.ts": "writes generated rows; serving goes through serve.ts",
  "src/lib/generator/switch.ts": "the admin's count of graded questions",
  "src/lib/exams/calibration.ts": "difficulty calibration writes",
  "src/lib/supabase/queries/quiz/flags.ts": "the admin's flagged-question list (embedded read)",
  "src/lib/question-bank/private-student-view.ts": "an admin's preview of a held row",
  "src/lib/question-bank/import-core.ts": "the import writes",
  "src/lib/supabase/queries/quiz/review.ts": "the admin's review queue",
  "src/lib/supabase/queries/quiz/findings.ts": "the admin's inspector",
  "src/lib/supabase/queries/quiz/rejected.ts": "the admin's rejected list",
  "src/lib/supabase/queries/quiz/source-pdfs.ts": "the admin's source list",
  "src/lib/supabase/queries/quiz/charts.ts": "the admin's chart review",
  "src/lib/supabase/queries/quiz/geometry.ts": "the admin's geometry review",
};
/** Single reads, in files that also serve students, that never serve one: the file, a piece of the
 *  read's own statement, and why. */
const NOT_STUDENT_READS: { file: string; read: string; why: string }[] = [
  {
    file: "src/lib/supabase/queries/quiz/questions.ts",
    read: '.eq("source_pdf", input.source_pdf)',
    why: "insertQuestion's duplicate check before a write, called only from the admin's actions",
  },
];
/** Whole folders that only admins and developers reach. */
const ADMIN_FOLDERS = ["src/app/admin/", "src/lib/admin/", "src/app/dev/", "src/app/api/admin/"];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

/** A read of quiz_questions: from the table itself, or embedded in another table's select string
 *  (`quiz_questions!inner(...)`, `alias:quiz_questions(...)`). */
const READ =
  /\.from\(\s*["']quiz_questions["']\s*\)\s*\.select\(|\.select\(\s*["'`][^"'`]*\bquiz_questions(!\w+)?\s*\(/;

/** The gate on one read: servableOnly(...) around it, or .eq(SERVABLE, true) on its chain. */
const GATED = /servableOnly\(|\.eq\(\s*SERVABLE\s*,\s*true\s*\)/;

/** Each read of quiz_questions in a file, with the statement it sits in (from the end of the
 *  statement before it to the end of its own), so a gated read never vouches for an ungated one. */
function readsIn(text: string): string[] {
  const flat = text.replace(/\s+/g, " ");
  const all = new RegExp(READ.source, "g");
  return [...flat.matchAll(all)].map((hit) => {
    const at = hit.index ?? 0;
    const start =
      Math.max(flat.lastIndexOf(";", at), flat.lastIndexOf("{", at), flat.lastIndexOf("}", at)) + 1;
    const end = flat.indexOf(";", at);
    const statement = flat.slice(start, end < 0 ? flat.length : end + 1);
    // a read built into a variable is gated where that variable goes through servableOnly
    const name = statement.match(/^\s*(?:const|let)\s+(\w+)\s*=/)?.[1];
    const later = end < 0 ? "" : flat.slice(end);
    const passed = !!name && new RegExp(`servableOnly\\(\\s*${name}\\b`).test(later);
    return passed ? `${statement} /* gated: servableOnly(${name}) */ servableOnly(` : statement;
  });
}
const ungated = (text: string, rel = "") =>
  readsIn(text).filter(
    (read) =>
      !GATED.test(read) && !NOT_STUDENT_READS.some((x) => x.file === rel && read.includes(x.read))
  );

describe("every student read of quiz_questions goes through the gate", () => {
  const readers = files(SRC)
    .map((p) => ({ rel: relative(ROOT, p), text: readFileSync(p, "utf8") }))
    .filter((f) => READ.test(f.text.replace(/\s+/g, " ")));

  it("finds the reads it is meant to watch", () => {
    expect(readers.length).toBeGreaterThan(10);
  });

  it.each([
    "src/lib/supabase/queries/catalog-question-pool.ts",
    "src/lib/supabase/queries/quiz/questions.ts",
    "src/lib/portal/mistakes.ts",
    "src/lib/generator/serve.ts",
    "src/lib/exams/questions.ts",
  ])("%s is gated", (rel) => {
    const f = readers.find((r) => r.rel === rel);
    expect(f, `${rel} no longer reads quiz_questions: update this list`).toBeTruthy();
    expect(ungated(f!.text, rel), `${rel}: every read, not just one`).toEqual([]);
  });

  it("no other read outside the admin's pages skips the gate", () => {
    const open = readers.filter(
      (f) =>
        !ADMIN_FOLDERS.some((d) => f.rel.startsWith(d)) &&
        !(f.rel in NOT_STUDENT_PATHS) &&
        ungated(f.text, f.rel).length > 0
    );
    expect(open.map((f) => ({ file: f.rel, reads: ungated(f.text, f.rel) }))).toEqual([]);
  });

  it("judges each read on its own: a gated read does not vouch for an ungated one in its file", () => {
    const text = [
      'const a = await servableOnly(db.from("quiz_questions").select("id")).limit(1);',
      'const b = await db.from("quiz_questions").select("id").eq(SERVABLE, true);',
      'const c = await db.from("quiz_questions").select("id").in("id", ids);',
    ].join("\n");
    expect(readsIn(text)).toHaveLength(3);
    expect(ungated(text)).toHaveLength(1);
    expect(ungated(text)[0]).toContain('in("id", ids)');
    // a read kept in a variable counts as gated only where that variable passes the gate
    const held =
      'const q = db.from("quiz_questions").select("id"); const { data } = await servableOnly(q);';
    expect(ungated(held)).toEqual([]);
    const leaked = 'const q = db.from("quiz_questions").select("id"); const { data } = await q;';
    expect(ungated(leaked)).toHaveLength(1);
  });

  it("lists no single read that has gone", () => {
    for (const x of NOT_STUDENT_READS)
      expect(readFileSync(join(ROOT, x.file), "utf8").replace(/\s+/g, " "), x.file).toContain(
        x.read
      );
  });

  it("lists no file that has stopped reading questions", () => {
    for (const rel of Object.keys(NOT_STUDENT_PATHS))
      expect(
        readers.some((r) => r.rel === rel),
        rel
      ).toBe(true);
  });
});

describe("servableOnly", () => {
  it("asks the database's gate for servable rows", () => {
    const calls: unknown[][] = [];
    const q = { eq: (...a: unknown[]) => (calls.push(a), q) };
    expect(servableOnly(q)).toBe(q);
    expect(calls).toEqual([[SERVABLE, true]]);
  });
});

describe("the rule in the database", () => {
  const sql = readFileSync(
    join(ROOT, "supabase/migrations/20261202030000_graded_release.sql"),
    "utf8"
  ).replace(/\s+/g, " ");

  it("serves a generated question only when graded and the admin's switch is on", () => {
    expect(sql).toContain("create or replace function public.servable(q public.quiz_questions)");
    expect(sql).toContain(
      "select q.origin is distinct from 'generated' or (q.release_tier = 'graded' and public.graded_generated_shown());"
    );
    // a missing switch row reads as off
    expect(sql).toContain("where s.key = 'show_graded_generated'), false );");
  });

  it("inlines: plain SQL, security invoker, no SET clause, no subquery in the gate itself", () => {
    const gate = sql.slice(sql.indexOf("create or replace function public.servable"));
    const body = gate.slice(0, gate.indexOf("$$;") + 3);
    expect(body).toContain("language sql stable security invoker as $$");
    expect(body).not.toMatch(/security definer|set search_path|\(select /i);
  });

  it("is closed to anon and authenticated", () => {
    expect(sql).toContain(
      "revoke execute on function public.servable(public.quiz_questions) from anon, authenticated;"
    );
    expect(sql).toContain(
      "revoke execute on function public.graded_generated_shown() from anon, authenticated;"
    );
  });

  it("starts with both new switches off", () => {
    expect(sql).toContain(
      "values ('show_graded_generated', false), ('generate_on_demand', false) on conflict (key) do nothing"
    );
  });

  it("lets only a generated row carry a tier", () => {
    expect(sql).toContain(
      "check (release_tier is null or (release_tier in ('graded', 'variant') and origin = 'generated'))"
    );
  });

  it("counts only gated questions in what a student can reach", () => {
    expect(sql).toMatch(/skill72_reachable_counts .* and public\.servable\(q\)/);
  });
});
