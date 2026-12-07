/*
 * Runs one SQL file with the Supabase CLI (`supabase db query -f`), for a step too long for the API's
 * 8-second limit (the exam swap: src/lib/exams/replace-sql.ts). The CLI always writes to the same
 * database the script reads through the API: the local one when the env points at 127.0.0.1, otherwise
 * the linked project, and only when it is the project the env names.
 *
 * Known CLI quirks: a long statement given as an argument hangs, so always a file; the CLI may print its
 * answer and never exit, so we stop waiting after `waitMs` and keep what it printed. Whatever it prints,
 * the caller then reads the database to learn whether the step committed (never rerun blind).
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const LOCAL_DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

/** The CLI flags that point at the database this script reads; refuses any mismatch. */
export function cliTarget(): string[] {
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost")
    return ["--db-url", process.env.EXAM_LOCAL_DB_URL ?? LOCAL_DB];
  const workdir = process.env.SUPABASE_WORKDIR ?? process.cwd();
  let ref = "";
  try {
    ref = readFileSync(path.join(workdir, "supabase/.temp/project-ref"), "utf8").trim();
  } catch {
    throw new Error(`no linked project in ${workdir}; set SUPABASE_WORKDIR to the main checkout`);
  }
  if (!ref || url.hostname !== `${ref}.supabase.co`)
    throw new Error("the CLI's linked project is not the database this script reads; refusing");
  return ["--linked", "--workdir", workdir];
}

export type SqlRun = {
  file: string;
  status: number | null;
  timedOut: boolean;
  stdout: string;
  stderr: string;
  ms: number;
};

/** Writes `sql` to a file outside the repository and runs it once with the CLI. */
export function runSqlFile(sql: string, label: string, waitMs = 180_000): SqlRun {
  const target = cliTarget();
  const file = path.join(os.tmpdir(), `karman-${label}-${Date.now()}.sql`);
  writeFileSync(file, sql, { mode: 0o600 });
  const started = Date.now();
  const run = spawnSync(
    "supabase",
    ["db", "query", ...target, "-f", file, "-o", "json", "--agent", "no"],
    {
      encoding: "utf8",
      timeout: waitMs,
      killSignal: "SIGTERM",
      maxBuffer: 64 * 1024 * 1024,
      env: process.env,
    }
  );
  return {
    file,
    status: run.status,
    timedOut:
      !!run.signal || (run.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT",
    stdout: run.stdout ?? "",
    stderr: run.stderr ?? "",
    ms: Date.now() - started,
  };
}
