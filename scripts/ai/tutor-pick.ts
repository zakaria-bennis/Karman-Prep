/*
 * Picks one question for each of the 72 skills, for the tutor's test (./tutor-test.ts): one with a finished
 * explanation in steps where a skill has one, else one from the live bank. It only reads. The questions are
 * real, so they are written to a folder outside the repository, which is public.
 *
 *   npx tsx scripts/ai/tutor-pick.ts <folder of written sets> <.env.local> <out folder>
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { guideText } from "../../src/lib/explanations/guide-text";
import { SKILLS72 } from "../../src/lib/skills/ids72";
import { explanationExtras, toStudentQuizQuestion } from "../../src/lib/student-quiz-payload";
import type { QuizQuestionWithChoices } from "../../src/types/quiz";

const [sets, envFile, out] = process.argv.slice(2);
if (!out || resolve(out).startsWith(process.cwd()))
  throw new Error("the out folder must be outside");
const json = <T>(f: string) => JSON.parse(readFileSync(f, "utf8")) as T;
const env = Object.fromEntries(
  readFileSync(envFile, "utf8")
    .split("\n")
    .flatMap((l) => {
      const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
      return m ? [[m[1], m[2].trim().replace(/^["']|["']$/g, "")]] : [];
    })
);
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

/** Skill id or name to id. */
const idOf = new Map(SKILLS72.flatMap((s) => [[s.id, s.id] as const, [s.name, s.id] as const]));
const written = new Map<string, unknown>();
for (const set of readdirSync(sets)) {
  const at = join(sets, set);
  if (!existsSync(join(at, "skills.json")) || !existsSync(join(at, "guides"))) continue;
  const skills = json<Record<string, string>>(join(at, "skills.json"));
  const keys = json<Record<string, string>>(join(at, "keys.json"));
  for (const [id, name] of Object.entries(skills)) {
    const skill = idOf.get(name);
    const file = join(at, "guides", `${id}.json`);
    if (!skill || written.has(skill) || !existsSync(file)) continue;
    const { guide } = json<{ guide: Parameters<typeof guideText>[0] }>(file);
    written.set(skill, {
      skill,
      from: set,
      snap: {
        student: json(join(at, "questions", `${id}.json`)),
        answer: { correctAnswer: keys[id], numericTolerance: null },
        review: {
          explanation_text: guideText(guide, keys[id]),
          explanation_per_choice: null,
          desmos_strategy: null,
          explanation_parts: guide,
        },
      },
    });
  }
}

async function live(skill: string) {
  const { data: tags, error } = await db
    .from("question_skills72")
    .select("question_id")
    .eq("skill_id", skill)
    .eq("poor_fit", false)
    .limit(60);
  if (error) throw error;
  const { data, error: failed } = await db
    .from("quiz_questions")
    .select("*, answer_choices(*)")
    .in(
      "id",
      (tags ?? []).map((t) => t.question_id as string)
    )
    .eq("is_live", true)
    .limit(12);
  if (failed) throw failed;
  const q = (data as unknown as QuizQuestionWithChoices[])[7 % Math.max(1, data.length)];
  return (
    q && {
      skill,
      from: "live",
      snap: {
        student: toStudentQuizQuestion(q),
        answer: { correctAnswer: q.correct_answer, numericTolerance: q.numeric_tolerance },
        review: {
          explanation_text: q.explanation_text,
          explanation_per_choice: q.explanation_per_choice,
          desmos_strategy: q.desmos_strategy,
          ...explanationExtras(q),
        },
      },
    }
  );
}

async function main() {
  const picked = [];
  for (const s of SKILLS72) {
    const one = written.get(s.id) ?? (await live(s.id));
    if (one) picked.push(one);
    else console.log("none for", s.id);
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "picked.json"), JSON.stringify(picked, null, 1));
  console.log(`${picked.length} picked, ${written.size} with an explanation in steps`);
}
void main();
