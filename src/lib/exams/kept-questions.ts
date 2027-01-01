/*
 * Server only. An exam's questions, kept for two minutes: a school that hands in together asks for the very same
 * ones, 840 kB a student, and reading them was half of the database's work for it (crowd test, 2027-01-01). In the
 * Worker's shared cache (src/lib/cache/shared.ts) and, for the last few sets only, in this server's memory. Only
 * the answer is kept, never the read: on Cloudflare Workers one request must not await another's. A set with a
 * question missing is not kept, and a question that is corrected is read anew within the two minutes.
 */
import { createHash } from "node:crypto";
import { readShared, writeShared } from "@/lib/cache/shared";
import { loadExamQuestions, type ExamQuestion } from "./questions";

export const KEPT_MS = 2 * 60_000;
/** A set is up to a megabyte, and a Worker has 128. */
const IN_MEMORY = 4;

type Kept = { at: number; questions: [string, ExamQuestion][] };
const memory = new Map<string, Kept>();

const live = (kept: Kept | null | undefined) =>
  kept && typeof kept.at === "number" && Date.now() - kept.at < KEPT_MS ? kept : null;

export async function keptExamQuestions(
  ids: readonly string[]
): Promise<Map<string, ExamQuestion>> {
  const sorted = [...new Set(ids)].sort();
  const name = `exam-questions-${createHash("sha256").update(sorted.join(",")).digest("hex")}`;
  let kept = live(memory.get(name)) ?? live(await readShared<Kept>(name));
  if (!kept) {
    const read = await loadExamQuestions(sorted);
    if (read.size < sorted.length) return read;
    kept = { at: Date.now(), questions: [...read] };
    await writeShared(name, kept, KEPT_MS / 1000);
  }
  memory.delete(name);
  memory.set(name, kept);
  while (memory.size > IN_MEMORY) memory.delete(memory.keys().next().value!);
  return new Map(kept.questions);
}

export const forgetExamQuestions = () => memory.clear();
