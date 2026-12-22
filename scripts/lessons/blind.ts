// Prints a lesson's questions WITHOUT their answers, for the second writer who works every answer out
// blind (src/lib/lessons/checks/). Usage: npx tsx scripts/lessons/blind.ts <skill-id>
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import type { Lesson } from "../../src/lib/lessons/types";

const id = process.argv[2];
if (!id) {
  console.error("usage: npx tsx scripts/lessons/blind.ts <skill-id>");
  process.exit(1);
}

const ask = (q: { passage?: string; text: string; choices: string[]; figure?: unknown }) => ({
  passage: q.passage,
  problem: q.text,
  figure: q.figure,
  choices: q.choices,
});

async function main(id: string) {
  const file = join(process.cwd(), "src/lib/lessons/skills", `${id}.ts`);
  const lesson = ((await import(pathToFileURL(file).href)) as { default: Lesson }).default;
  console.log(
    JSON.stringify(
      {
        id,
        note: "Work out each answer yourself; tries[i] is [question, twin].",
        quiz: lesson.quiz.map(ask),
        tries: lesson.tries.map((t) => [ask(t), ask(t.twin)]),
      },
      null,
      2
    )
  );
}

void main(id);
