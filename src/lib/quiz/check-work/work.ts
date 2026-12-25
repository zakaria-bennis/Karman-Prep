import "server-only";
/*
 * "Check my work", from the request to what is shown (founder, 2026-12-24). Only after a wrong answer whose
 * explanation the student can already read, so nothing here gives away a question still open. Calculator
 * work is typed already and costs nothing; writing is read by Karman's AI once, and counted against the
 * day. The picture is used for that one call and kept nowhere.
 */
import { z } from "zod";
import { aiReady } from "@/lib/ai/host";
import { askJson } from "@/lib/ai/ask-json";
import { aiOn } from "@/lib/ai/switches";
import { alertUrgent } from "@/lib/chat-assistant/alert";
import { guideFor } from "@/lib/explanations/guide";
import { DANGER_REPLY } from "@/lib/moderation/danger";
import { getPlan } from "@/lib/plans";
import { answeredBy } from "@/lib/question-ask/ask";
import { takeAsk } from "@/lib/question-ask/limit";
import { dailyAsks } from "@/lib/question-ask/model";
import { bareFigure } from "@/lib/remix/brief";
import { judgePieces, type Piece, type WorkFound } from "./pieces";
import { READ_SHAPE, READ_SYSTEM, readOutput, type ReadOutput } from "./read";
import { truthOf } from "./truth";

const math = z.string().trim().min(1).max(300);
export const workInput = z
  .object({
    runId: z.string().uuid().optional(),
    remixId: z.string().uuid().optional(),
    questionId: z.string().uuid(),
    /** Typed in the calculator, oldest first; `gone` when it was deleted. */
    calculator: z
      .array(z.object({ math, gone: z.boolean() }))
      .max(30)
      .default([]),
    /** The writing, as a small picture. */
    picture: z
      .string()
      .max(900_000)
      .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/)
      .optional(),
    /** The pieces as the student has put them right, in place of a picture: nothing is read again. */
    pieces: z
      .array(z.object({ math, from: z.enum(["writing", "erased", "figure"]) }))
      .max(40)
      .optional(),
  })
  .strict();
export type WorkInput = z.infer<typeof workInput>;

export type WorkResult =
  | {
      ok: true;
      found: WorkFound;
      /** What was read in the writing, to be put right and sent back. */
      read: Piece[];
      drawing: string | null;
      /** The writing could not be read this time, or the day's readings are used up. */
      unread: "limit" | "error" | null;
      /** They may be in danger: this is shown in place of everything else. */
      urgent: string | null;
    }
  | { ok: false; why: "off" | "closed" | "error" };

export type ReadWork = (question: string, picture: string) => Promise<ReadOutput | null>;

const readWithKarman: ReadWork = (question, picture) =>
  askJson({
    job: "work",
    schema: readOutput,
    shape: READ_SHAPE,
    system: [READ_SYSTEM],
    messages: [
      {
        role: "user",
        content: [
          { type: "image_url", image_url: { url: picture } },
          { type: "text", text: `THE QUESTION\n${question}` },
        ],
      },
    ],
    maxTokens: 3000,
    timeoutMs: 40_000,
  });

const NOTHING = { read: [] as Piece[], unsure: new Set<string>(), drawing: null, urgent: null };

async function readPicture(
  studentId: string,
  question: string,
  picture: string,
  picked: string,
  read: ReadWork
) {
  // a plan that could not be read counts as Free: the lower limit, never none
  const plan = await getPlan(studentId)
    .then((p) => p.planId)
    .catch(() => "free" as const);
  const taken = await takeAsk(`work:${studentId}`, dailyAsks(plan));
  if (!taken.ok) return { ...NOTHING, unread: taken.why };
  const said = await read(question, picture).catch(() => null);
  if (!said) {
    await taken.giveBack();
    return { ...NOTHING, unread: "error" as const };
  }
  if (said.urgent) {
    await alertUrgent([
      "A student wrote something on a practice question that may mean they are in danger.",
      "",
      `Student account: ${studentId}`,
      "What they wrote is not stored or copied here. They were told to call or text 988, or 911 in an emergency, and to tell a trusted adult.",
    ]);
    return { ...NOTHING, unread: null, urgent: DANGER_REPLY };
  }
  // a lone number left from a half-erased line, or one that is hardly legible, says nothing by itself:
  // unless it is the answer they gave
  const scrap = (p: ReadOutput["pieces"][number]) =>
    /^\s*-?[\d.]+\s*$/.test(p.math) &&
    (p.from === "erased" || (!p.sure && p.math.trim() !== picked.replace(/\$/g, "").trim()));
  const pieces = said.pieces.filter((p) => p.math.trim() && p.math.length <= 300 && !scrap(p));
  return {
    read: pieces.map((p): Piece => ({ math: p.math.trim(), from: p.from })),
    unsure: new Set(pieces.filter((p) => !p.sure).map((p) => p.math.trim())),
    drawing: said.drawing?.trim() || null,
    unread: null,
    urgent: null,
  };
}

export async function checkStudentWork(
  studentId: string,
  input: WorkInput,
  read: ReadWork = readWithKarman
): Promise<WorkResult> {
  if (!(await aiOn("work", studentId))) return { ok: false, why: "off" };
  const given = await answeredBy(studentId, input);
  if (!given || given.correct || given.snap.student.subject !== "math")
    return { ok: false, why: "closed" };
  const q = given.snap.student;
  const correct = given.snap.answer.correctAnswer;
  const guide = guideFor(q, { ...given.snap.review, correct_answer: correct });
  const steps = guide?.steps ?? [];
  const choices = q.answer_choices ?? [];
  const textOf = (a: string) => choices.find((c) => c.letter === a)?.choice_text ?? a;

  const figure = bareFigure(q.figure_spec) ?? q.figure_geometry_data;
  const question = [q.question_text, figure ? `Its figure, as data: ${JSON.stringify(figure)}` : ""]
    .filter(Boolean)
    .join("\n\n");
  const seen = input.pieces
    ? { ...NOTHING, read: input.pieces, unread: null }
    : input.picture
      ? aiReady(process.env, "work")
        ? await readPicture(studentId, question, input.picture, textOf(given.answer), read)
        : { ...NOTHING, unread: "error" as const }
      : { ...NOTHING, unread: null };

  const typed = input.calculator.map(
    (c): Piece => ({ math: c.math, from: c.gone ? "deleted" : "calculator" })
  );
  const found = judgePieces(
    [...seen.read, ...typed],
    truthOf({ text: q.question_text, choices: choices.map((c) => c.choice_text ?? ""), steps }),
    steps,
    { picked: textOf(given.answer), correct: textOf(correct) },
    seen.unsure
  );
  return {
    ok: true,
    found,
    read: seen.read,
    drawing: seen.drawing,
    unread: seen.unread,
    urgent: seen.urgent,
  };
}
