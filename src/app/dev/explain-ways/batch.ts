import "server-only";
// A batch of written explanations on the real quiz screen, before any of it reaches the bank. The folder
// is on the founder's computer (EXPLAIN_BATCHES) and holds real questions, so nothing of it is ever in the
// repository; the page itself is not in a production build.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { StudentQuizQuestion } from "@/types/quiz";
import type { GuideSample } from "./samples";

const read = <T>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;

/** Every finished explanation of a batch, as this page's samples are written. */
export function batchSamples(name: string): GuideSample[] {
  const root = process.env.EXPLAIN_BATCHES;
  if (process.env.NODE_ENV === "production" || !root || !/^[a-z0-9-]+$/.test(name)) return [];
  const folder = join(root, name);
  if (!existsSync(join(folder, "guides"))) return [];
  const keys = read<Record<string, string>>(join(folder, "keys.json"));
  const skills = read<Record<string, string>>(join(folder, "skills.json"));
  return Object.keys(keys)
    .filter((id) => existsSync(join(folder, "guides", `${id}.json`)))
    .map((id) => {
      const q = read<StudentQuizQuestion>(join(folder, "questions", `${id}.json`));
      const { guide } = read<{ guide: { wrong: { answer: string }[] } }>(
        join(folder, "guides", `${id}.json`)
      );
      return {
        name: skills[id],
        title: skills[id],
        subject: q.subject as GuideSample["subject"],
        skill: skills[id],
        text: q.question_text,
        extra: q,
        choices: [],
        correct: keys[id],
        picked: guide.wrong[0]?.answer ?? "",
        guide,
      };
    });
}

export const batchNames = (): string[] => {
  const root = process.env.EXPLAIN_BATCHES;
  return process.env.NODE_ENV !== "production" && root && existsSync(root)
    ? readdirSync(root).filter((f) => !f.startsWith("."))
    : [];
};
