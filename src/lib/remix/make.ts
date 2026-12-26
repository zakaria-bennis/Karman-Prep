/*
 * Makes one remix: write, check by code, have it solved blind and set beside the original, and write again
 * with the faults named when anything is wrong. Nothing is handed on until every check passes; after the
 * last try there is simply no remix. The Claude calls come in as `ask` (claude.ts), so this is tested
 * without them.
 */
import { parseNumericAnswer } from "@/lib/numeric-answer";
import {
  bareChoice,
  drawnChoices,
  figureOf,
  questionText,
  sourceText,
  type RemixSource,
} from "./brief";
import { askedFor, PLAIN, WANTED, type Aim } from "./aim";
import { checkRemix, type Remix } from "./check";
import type { BlindSolve, RemixDraft, SideBySide } from "./draft";
import { retryNote, writerFor } from "./prompt";

export interface Seen {
  text: string;
  /** The original's figure, where it is known only as a picture. */
  picture: string | null;
}
export interface RemixAsk {
  write(input: Seen, system: string): Promise<RemixDraft | null>;
  solve(input: Seen): Promise<BlindSolve | null>;
  judge(input: Seen): Promise<SideBySide | null>;
}

export const TRIES = 3;

const letterOf = (t: string) => /^\s*\(?([A-D])\b/i.exec(t)?.[1].toUpperCase();

/** Whether the blind answer is the key: the same letter, or the same number however it is written. */
export function agrees(solved: string, remix: Pick<Remix, "answer" | "alsoRight">): boolean {
  const key = letterOf(remix.answer);
  if (key) return letterOf(solved) === key;
  const value = parseNumericAnswer(solved.replace(/[$,\s]/g, ""));
  return (
    value !== null &&
    [remix.answer, ...remix.alsoRight].some((a) => {
      const right = parseNumericAnswer(a);
      return right !== null && Math.abs(right - value) < 1e-9;
    })
  );
}

/** The faults the two readers found, in words the writer can act on. */
export function faultsFound(
  remix: Pick<Remix, "answer" | "alsoRight">,
  solved: BlindSolve,
  judged: SideBySide,
  aim: Aim = PLAIN
): string[] {
  const out: string[] = [];
  if (!agrees(solved.answer, remix))
    out.push(
      `Someone solving it without your key got ${solved.answer}, not ${remix.answer}. Their work: ${solved.work}`
    );
  const others = solved.also_defensible.filter((o) => !agrees(o, remix));
  if (others.length) out.push(`Another answer can be defended: ${others.join("; ")}`);
  out.push(...solved.problems);
  if (!judged.same_idea)
    out.push("It does not test the same idea by the same steps as the original.");
  if (!judged.same_trap)
    out.push("A student who still makes the mistake in asked_for would not be caught by yours.");
  if (judged.difficulty !== WANTED[aim.level])
    out.push(
      `It is ${judged.difficulty === "same" ? "as hard as" : `${judged.difficulty} than`} the original, and it was to be ${aim.level ? `a step ${WANTED[aim.level]}` : "as hard"}.`
    );
  if (judged.too_close) out.push("It is too close to the original: change what it is about.");
  if (!judged.explanation_right) out.push("Something in the explanation is not right.");
  return [...out, ...judged.problems];
}

const asText = (d: Remix, withKey: boolean) => {
  const q = d.question;
  const spec = q.figure_spec;
  return [
    questionText({
      ...q,
      question: q.question_text,
      figure:
        spec == null
          ? { kind: "none" }
          : figureOf({ ...q, figure_spec: spec } as unknown as RemixSource),
      choices: q.answer_choices.map((c) => ({
        letter: c.letter,
        text: c.choice_text ?? "",
        figure: bareChoice(c.choice_figure_spec),
      })),
    }),
    ...(withKey
      ? [
          `<answer>${[d.answer, ...d.alsoRight].join(" or ")}</answer>`,
          `<explanation>${JSON.stringify(d.explanation)}</explanation>`,
        ]
      : []),
  ].join("\n");
};

export interface Made {
  remix: Remix;
  /** Kept with it: what the readers said, and how many tries it took. */
  record: { tries: number; solved: BlindSolve; judged: SideBySide };
}

export async function makeRemix(
  source: RemixSource,
  aim: Aim,
  ask: RemixAsk
): Promise<Made | null> {
  const original = `<original>\n${sourceText(source)}\n</original>\n${askedFor(aim)}`;
  const old = figureOf(source);
  const picture = old.kind === "picture" ? old.url : null;
  const writer = writerFor(
    source.subject,
    old.kind !== "none"
      ? drawnChoices(source)
        ? "both"
        : "question"
      : drawnChoices(source)
        ? "choices"
        : "none"
  );
  let again = "";
  for (let tries = 1; tries <= TRIES; tries++) {
    const draft = await ask.write({ text: original + again, picture }, writer);
    if (!draft) return null;
    const checked = checkRemix(source, draft, aim.level);
    let faults: string[];
    if (checked.ok) {
      const { remix } = checked;
      const [solved, judged] = await Promise.all([
        ask.solve({ text: asText(remix, false), picture: null }),
        ask.judge({ text: `${original}\n<new>\n${asText(remix, true)}\n</new>`, picture }),
      ]);
      // a reader that could not answer is not a yes
      if (!solved || !judged) return null;
      faults = faultsFound(remix, solved, judged, aim);
      if (!faults.length) return { remix, record: { tries, solved, judged } };
    } else faults = checked.faults;
    again = `\n\n<your_last_try>\n${JSON.stringify(draft)}\n</your_last_try>\n\n${retryNote(faults)}`;
  }
  return null;
}
