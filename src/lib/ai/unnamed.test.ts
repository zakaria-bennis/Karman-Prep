// No company, model or product of an AI is named anywhere a visitor, student, parent, tutor or school can read
// it, the code their browser downloads included (founder, 2027-01-01). The admin's own pages and the Studio
// are his, and may. Words in comments never leave the repository, so they are not read here.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../..");
const NAMED = /\b(?:deepseek|claude|anthropic|openai|chat-?gpt|gpt-?\d|whisper|gemini|llama)\b/i;
const HIS = /^(?:app\/(?:admin|studio|dev)|components\/admin)\//;
const SKIP = /\.(?:test|d)\.tsx?$|^test\//;

const files = (readdirSync(SRC, { recursive: true }) as string[])
  .map((f) => f.split(path.sep).join("/"))
  .filter((f) => /\.tsx?$/.test(f) && !SKIP.test(f));
const sources = new Map<string, string>();
const read = (f: string) => {
  if (!sources.has(f)) sources.set(f, readFileSync(path.join(SRC, f), "utf8"));
  return sources.get(f)!;
};

/** The code with its comments and types gone. */
const code = (f: string) =>
  ts.transpileModule(read(f), {
    fileName: f,
    compilerOptions: {
      removeComments: true,
      jsx: ts.JsxEmit.Preserve,
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
    },
  }).outputText;
const names = (f: string) => {
  if (!NAMED.test(read(f))) return [];
  return code(f)
    .split("\n")
    .filter((l) => NAMED.test(l) && !/^\s*import\b/.test(l))
    .map((l) => `${f}: ${l.trim().slice(0, 120)}`);
};

function found(from: string, at: string): string | null {
  const base = at.startsWith("@/")
    ? at.slice(2)
    : at.startsWith(".")
      ? path.posix.join(path.posix.dirname(from), at)
      : null;
  if (base === null) return null;
  return (
    [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find(
      (f) => /\.tsx?$/.test(f) && existsSync(path.join(SRC, f))
    ) ?? null
  );
}

it("is in nothing a browser downloads outside the admin's own pages", () => {
  const begins = (f: string, word: string) =>
    new RegExp(`^(?:\\s|//[^\\n]*|/\\*[\\s\\S]*?\\*/)*["']${word}["']`).test(read(f));
  const queue = files.filter((f) => !HIS.test(f) && begins(f, "use client"));
  expect(queue.length).toBeGreaterThan(100);
  const seen = new Set(queue);
  for (const f of queue)
    for (const { fileName } of ts.preProcessFile(
      // what is only a type is gone before the browser
      read(f).replace(/^(?:import|export) type\b[\s\S]*?from\s+["'][^"']+["'];?$/gm, "")
    ).importedFiles) {
      const to = found(f, fileName);
      // what stays on the server is not downloaded
      if (!to || seen.has(to) || begins(to, "use server")) continue;
      seen.add(to);
      queue.push(to);
    }
  expect([...seen].flatMap(names)).toEqual([]);
}, 60_000);

it("is in no page, no answer of the site and no email", () => {
  const shown = files.filter(
    (f) =>
      /^(?:app|components|emails|lib\/(?:mail|email-stop|student-email|marketing))\//.test(f) &&
      !HIS.test(f)
  );
  expect(shown.flatMap(names)).toEqual([]);
}, 60_000);
