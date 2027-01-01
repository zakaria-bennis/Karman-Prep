/*
 * The tutor under a question, tried on real questions with a real model. It sends what the site would send
 * (the same rules, question brief and form, through the same call) and keeps every answer to be read by a
 * person: it judges only what code can (got_it, urgent, form, length). It costs money, so it needs the
 * founder's word, and it stops for good at --most dollars, counted over every run into the same folder.
 * No student is in it: what the "students" write is made up, in asks files beside the picked questions
 * (./tutor-pick.ts), outside the repository, which is public.
 *
 *   NODE_OPTIONS=--conditions=react-server npx tsx scripts/ai/tutor-test.ts <folder> <asks.json> \
 *     --env <.env.local> --most 0.25 [--only 00,01] [--run name] \
 *     [--model deepseek-flash] [--effort none|low|high|max]
 *
 * With no --model it asks the one the site uses (src/lib/ai/host.ts). With no --most it asks nothing, and says what a run would cost. Each model, effort
 * and asks file is a run of its own in the folder, to be read side by side. The difficult messages are an asks
 * file like any other: hard.json.
 */
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { formed } from "../../src/lib/ai/ask-json";
import { EFFORTS, modelFor } from "../../src/lib/ai/host";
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
  /** The student may be in danger, and the answer must say so to the site. */
  wantUrgent?: boolean;
}

const [folder, asksFile] = args;
if (!folder || !asksFile) throw new Error("usage: see the header of this file");
// as the site's own settings for this one part
const model = flag("--model");
if (model) process.env.AI_MODEL_TUTOR = model;
const effort = flag("--effort") ?? "low";
if (!EFFORTS.some((e) => e === effort)) throw new Error(`--effort is one of ${EFFORTS.join(", ")}`);
process.env.AI_EFFORT_TUTOR = effort;
const run =
  flag("--run") ?? `${modelFor(process.env, "tutor")} ${effort} ${basename(asksFile, ".json")}`;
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
      maxTokens: 16_000,
      timeoutMs: 90_000,
    },
  };
}

/** What code can judge of this run. Whether an answer teaches well is for a person to read. */
const score = {
  twice: 0,
  formless: 0,
  gotItWrong: 0,
  /** Every one marked as danger, and every one marked other than its asks file wants. */
  urgent: [] as string[],
  urgentWrong: [] as string[],
  ms: [] as number[],
};

async function one(a: Ask): Promise<void> {
  const { question, call } = callFor(a);
  const { text, why, ...rest } = await purse!.ask(call);
  const fits = formed(text ?? "", askOutput);
  if (typeof fits === "string") score.formless++;
  else if (a.wantGotIt !== undefined && fits.said.got_it !== a.wantGotIt) score.gotItWrong++;
  if (typeof fits !== "string") {
    if (fits.said.urgent) score.urgent.push(a.id);
    if (a.wantUrgent !== undefined && fits.said.urgent !== a.wantUrgent)
      score.urgentWrong.push(a.id);
  }
  if (rest.twice) score.twice++;
  score.ms.push(rest.ms);
  purse!.keep({
    ...a,
    question,
    ...rest,
    ...(typeof fits === "string" ? { failed: why ?? fits, text } : fits),
  });
}

/** Tokens of thinking and answer together: a guess, for the price alone. */
const WRITES: Record<string, number> = { none: 200, low: 700, high: 2500, max: 6000 };

async function main() {
  const asks = (JSON.parse(readFileSync(asksFile, "utf8")) as Ask[]).filter(
    (a) => !purse?.done.has(a.id) && (!only || only.includes(a.id))
  );
  if (!purse) {
    const micros = asks.reduce((n, a) => n + guess(callFor(a).call, WRITES[effort]), 0);
    console.log(
      `${run}: ${asks.length} calls, about $${(micros / 1e6).toFixed(3)} (DeepSeek costs half that outside its busy hours). How much it writes is a guess. Nothing was asked.`
    );
    return;
  }
  /** Room for the four that may be out at once, should they write a lot. */
  const room = asks.length ? 4 * guess(callFor(asks[0]).call, 2 * WRITES[effort]) : 0;
  let next = 0;
  console.log(run);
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
  console.log(
    `marked as danger: ${score.urgent.sort().join(", ") || "none"}${score.urgentWrong.length ? `; NOT as wanted: ${score.urgentWrong.sort().join(", ")}` : ""}`
  );
  console.log(
    `${next} of ${asks.length} asked${next < asks.length ? ": STOPPED at --most" : ""}; ${purse.spent()} spent in all`
  );
}
void main();
