/*
 * The tutor under a question, tried on real questions with a real model. It sends what the site would send
 * (the same rules, question brief and form, through the same call) and keeps every answer to be read by a
 * person: it judges only what code can (got_it, urgent, form, length). It costs money, so it needs the
 * founder's word, and it stops for good at --most dollars, counted over every run into the same folder.
 * No student is in it: what the "students" write is made up, in asks files beside the picked questions
 * (./tutor-pick.ts), outside the repository, which is public.
 *
 *   NODE_OPTIONS=--conditions=react-server npx tsx scripts/ai/tutor-test.ts <folder> <asks.json> \
 *     --env <.env.local> --most 1.20 [--only 00,01] [--run name]
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { askClaude } from "../../src/lib/ai/claude";
import { aiHost } from "../../src/lib/ai/host";
import { costOf } from "../../src/lib/ai/spend";
import { guideFor } from "../../src/lib/explanations/guide";
import {
  ASK_SHAPE,
  askInput,
  askMessages,
  askOutput,
  questionBrief,
} from "../../src/lib/question-ask/model";
import { askSystem } from "../../src/lib/question-ask/tutor";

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

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const [folder, asksFile] = args;
const most = Number(flag("--most"));
const envFile = flag("--env");
if (!folder || !asksFile || !envFile || !(most > 0))
  throw new Error("usage: see the header of this file");
const run = flag("--run") ?? "first";
const only = flag("--only")?.split(",");
for (const l of readFileSync(envFile, "utf8").split("\n")) {
  const m = l.match(/^(ANTHROPIC_API_KEY|DEEPSEEK_API_KEY)=(.*)$/);
  if (m) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}

const answersFile = join(folder, "answers.jsonl");
type Kept = { run: string; id: string; micros: number };
const kept: Kept[] = existsSync(answersFile)
  ? readFileSync(answersFile, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Kept)
  : [];
let spent = kept.reduce((n, k) => n + k.micros, 0);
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

async function one(a: Ask): Promise<void> {
  const host = aiHost(process.env, "tutor");
  const snap = snaps.get(a.skill);
  if (!snap || host?.kind !== "claude") throw new Error(`cannot ask ${a.id}`);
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
  const began = Date.now();
  const tried = await askClaude(
    host,
    {
      job: "tutor",
      schema: askOutput,
      shape: ASK_SHAPE,
      system: askSystem(brief, a.known ?? null),
      messages: askMessages({ question: asked, earlier, how }),
      maxTokens: 4000,
    },
    AbortSignal.timeout(60_000),
    fetch
  );
  const micros = tried.tokens ? costOf(tried.model ?? host.model, tried.tokens) : 0;
  spent += micros;
  const parsed = "text" in tried ? askOutput.safeParse(JSON.parse(tried.text)) : null;
  appendFileSync(
    answersFile,
    `${JSON.stringify({
      run,
      ...a,
      question,
      model: tried.model,
      ms: Date.now() - began,
      tokens: tried.tokens,
      micros,
      ...(parsed?.success
        ? { said: parsed.data }
        : { failed: "why" in tried ? tried.why : "form" }),
    })}\n`
  );
}

async function main() {
  const done = new Set(kept.filter((k) => k.run === run).map((k) => k.id));
  const asks = (JSON.parse(readFileSync(asksFile, "utf8")) as Ask[]).filter(
    (a) => !done.has(a.id) && (!only || only.includes(a.id))
  );
  /** Room for the four that may be out at once, at their worst. */
  const room = 4 * 45_000;
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, asks.length) }, async () => {
      while (next < asks.length) {
        if (spent + room > most * 1e6) return;
        await one(asks[next++]);
      }
    })
  );
  console.log(`${next} of ${asks.length} asked; $${(spent / 1e6).toFixed(3)} spent in all`);
}
void main();
