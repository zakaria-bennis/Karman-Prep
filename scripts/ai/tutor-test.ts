/*
 * The tutor under a question, tried on real questions with a real model. It sends what the site would send
 * (the same rules, question brief and form, through the same call) and keeps every answer to be read by a
 * person: it judges only what code can (got_it, urgent, form, length). It costs money, so it needs the
 * founder's word, and it stops for good at --most dollars, counted over every run into the same folder.
 * No student is in it: what the "students" write is made up, in asks files beside the picked questions
 * (./tutor-pick.ts), outside the repository, which is public.
 *
 *   NODE_OPTIONS=--conditions=react-server npx tsx scripts/ai/tutor-test.ts <folder> <asks.json> \
 *     --env <.env.local> --most 0.25 [--only 00,01] [--run name]
 *
 * With no --most it asks nothing, and says what a run would cost. AI_MODEL_TUTOR asks another model, to read
 * the two side by side.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { formed } from "../../src/lib/ai/ask-json";
import { guideFor } from "../../src/lib/explanations/guide";
import {
  ASK_SHAPE,
  askInput,
  askMessages,
  askOutput,
  questionBrief,
} from "../../src/lib/question-ask/model";
import { askSystem } from "../../src/lib/question-ask/tutor";
import { args, flag, guess, openPurse } from "./paid";

type Snap = Parameters<typeof questionBrief>[0];
interface Ask {
  id: string;
  skill: string;
  /** What the student answered, in the question's own letters. */
  given: string;
  question?: string;
  /** The "Step 2" button, in place of words of their own. */
  step?: number;
  how: "ask" | "back";
  known?: string;
  seed?: string;
  earlier?: { from: "student" | "karman"; text: string }[];
  wantGotIt?: boolean | null;
}

const [folder, asksFile] = args;
if (!folder || !asksFile) throw new Error("usage: see the header of this file");
const run = flag("--run") ?? "first";
const only = flag("--only")?.split(",");
const purse = flag("--most") ? openPurse(folder, "answers.jsonl", run) : null;
const picked = JSON.parse(readFileSync(join(folder, "picked.json"), "utf8")) as {
  skill: string;
  snap: Snap;
}[];
const snaps = new Map(picked.map((p) => [p.skill, p.snap]));

/** As the ask bar's own button writes it (AskBar.tsx). */
function stepWords(snap: Snap, step: number): string {
  const guide = guideFor(
    snap.student as never,
    {
      ...snap.review,
      correct_answer: snap.answer.correctAnswer,
    } as never
  );
  const name = guide?.steps[step - 1]?.lead;
  return `Step ${step} is not clear to me${name ? `: ${name}` : ""}. Can you explain it another way?`;
}

function callFor(a: Ask) {
  const snap = snaps.get(a.skill);
  if (!snap) throw new Error(`cannot ask ${a.id}`);
  const question = a.question ?? stepWords(snap, a.step!);
  const {
    question: asked,
    earlier,
    how,
  } = askInput.parse({
    runId: crypto.randomUUID(),
    questionId: crypto.randomUUID(),
    question,
    how: a.how,
    earlier: a.earlier ?? [],
  });
  const brief = questionBrief(
    snap,
    { answer: a.given, correct: a.given === snap.answer.correctAnswer },
    a.seed
  );
  return {
    question,
    call: {
      job: "tutor" as const,
      schema: askOutput,
      shape: ASK_SHAPE,
      system: askSystem(brief, a.known ?? null),
      messages: askMessages({ question: asked, earlier, how }),
      maxTokens: 6000,
    },
  };
}

/** What code can judge of this run. Whether an answer teaches well is for a person to read. */
const score = { twice: 0, formless: 0, gotItWrong: 0, ms: [] as number[] };

async function one(a: Ask): Promise<void> {
  const { question, call } = callFor(a);
  const { text, why, ...rest } = await purse!.ask(call);
  const fits = formed(text ?? "", askOutput);
  if (typeof fits === "string") score.formless++;
  else if (a.wantGotIt !== undefined && fits.said.got_it !== a.wantGotIt) score.gotItWrong++;
  if (rest.twice) score.twice++;
  score.ms.push(rest.ms);
  purse!.keep({
    ...a,
    question,
    ...rest,
    ...(typeof fits === "string" ? { failed: why ?? fits, text } : fits),
  });
}

async function main() {
  const asks = (JSON.parse(readFileSync(asksFile, "utf8")) as Ask[]).filter(
    (a) => !purse?.done.has(a.id) && (!only || only.includes(a.id))
  );
  if (!purse) {
    const micros = asks.reduce((n, a) => n + guess(callFor(a).call, 700), 0);
    console.log(`${asks.length} calls, about $${(micros / 1e6).toFixed(3)}. Nothing was asked.`);
    return;
  }
  /** Room for the four that may be out at once, at their worst. */
  const room = 4 * 12_000;
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, asks.length) }, async () => {
      while (next < asks.length) {
        if (!purse.room(room)) return;
        await one(asks[next++]);
      }
    })
  );
  const slow = score.ms.sort((a, b) => a - b);
  console.log(
    `${score.twice} asked twice, ${score.formless} with no usable answer, ${score.gotItWrong} with the wrong "got it"; half came within ${slow[slow.length >> 1] ?? 0} ms, the slowest in ${slow.at(-1) ?? 0} ms`
  );
  console.log(`${next} of ${asks.length} asked; ${purse.spent()} spent in all`);
}
void main();
