import "server-only";
/*
 * "Check my work", from the request to what is shown (founder, 2026-12-24). Only after a wrong answer whose
 * explanation the student can already read, so nothing here gives away a question still open. Calculator
 * work is typed already and costs nothing; writing is read by Karman's AI once, and counted against the
 * day. The picture is used for that one call and kept nowhere: the writing on the screen, or a photo of
 * paper (founder, 2026-12-25). Where the student went wrong is remembered as a note on the skill (slip.ts).
 */
import { z } from "zod";
import { aiReady } from "@/lib/ai/host";
import { withinCap } from "@/lib/ai/ledger";
import { askJson } from "@/lib/ai/ask-json";
import { aiOn } from "@/lib/ai/switches";
import { alertUrgent } from "@/lib/chat-assistant/alert";
import { guideFor } from "@/lib/explanations/guide";
import { DANGER_REPLY } from "@/lib/moderation/danger";
import { getPlan } from "@/lib/plans";
import { answeredBy, skillAndStudent, type Given } from "@/lib/question-ask/ask";
import { takePaid } from "@/lib/question-ask/limit";
import { dailyAsks } from "@/lib/question-ask/model";
import { bareFigure } from "@/lib/remix/brief";
import { cleanNote } from "@/lib/student-memory/notes";
import { keepNotes, takeBack, WORK_ON } from "@/lib/student-memory/store";
import { judgePieces, type Piece, type WorkFound } from "./pieces";
import { READ_SHAPE, READ_SYSTEM, readOutput, type ReadOutput, type Top } from "./read";
import { slipOf } from "./slip";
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
    /** The writing on the screen (PNG), or a photo of paper (JPEG), as a small picture. */
    picture: z
      .string()
      .max(900_000)
      .regex(/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+=*$/)
      .optional(),
    /** What was read before, as the student has put it right: it is not read again. */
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
      /** The day's readings are used up, the picture could not be read this time, the AI is past the day's
       *  spending, or there was no math in it. */
      unread: "limit" | "error" | "away" | "blank" | null;
      /** They may be in danger: this is shown in place of everything else. */
      urgent: string | null;
    }
  | { ok: false; why: "off" | "closed" | "error" }
  /** The photo lies on its side or upside down: it is to be turned and sent again. */
  | { ok: false; why: "turned"; top: Turned };

export type ReadWork = (question: string, picture: string) => Promise<ReadOutput | null>;

/** What is asked about one picture. */
export const readCall = (question: string, picture: string) => ({
  job: "work" as const,
  schema: readOutput,
  shape: READ_SHAPE,
  system: [READ_SYSTEM],
  messages: [
    {
      role: "user" as const,
      content: [
        { type: "image_url" as const, image_url: { url: picture } },
        { type: "text" as const, text: `THE QUESTION\n${question}` },
      ],
    },
  ],
  maxTokens: 6000,
  timeoutMs: 45_000,
  tryMs: 30_000,
});
const readWithKarman: ReadWork = (question, picture) => askJson(readCall(question, picture));

type Turned = Exclude<Top, "up">;
type Seen = {
  read: Piece[];
  unsure: ReadonlySet<string>;
  drawing: string | null;
  urgent: string | null;
  unread: "limit" | "error" | "away" | "blank" | null;
  /** Nothing was read: the photo is to be turned first. */
  top?: Turned;
};
const NOTHING = { read: [], unsure: new Set<string>(), drawing: null, urgent: null };

async function readPicture(
  studentId: string,
  question: string,
  picture: string,
  picked: string,
  read: ReadWork
): Promise<Seen> {
  // a plan that could not be read counts as Free: the lower limit, never none
  const plan = await getPlan(studentId)
    .then((p) => p.planId)
    .catch(() => "free" as const);
  const taken = await takePaid(`work:${studentId}`, dailyAsks(plan));
  if (!taken.ok) return { ...NOTHING, unread: taken.why };
  const said = await read(question, picture).catch(() => null);
  if (!said) {
    await taken.giveBack();
    return { ...NOTHING, unread: (await withinCap()) ? ("error" as const) : ("away" as const) };
  }
  if (said.urgent) {
    await alertUrgent(studentId, [
      "A student wrote something on a practice question that may mean they are in danger.",
      "",
      `Student account: ${studentId}`,
      "What they wrote is not stored or copied here. They were told to call 911 or Poison Control if they are hurt or took something, or 988, and to tell a trusted adult.",
    ]);
    return { ...NOTHING, unread: null, urgent: DANGER_REPLY };
  }
  if (said.top !== "up" && picture.startsWith("data:image/jpeg")) {
    await taken.giveBack(); // the upright one counts
    return { ...NOTHING, unread: null, top: said.top };
  }
  // a lone number left from a half-erased line, or one that is hardly legible, says nothing by itself:
  // unless it is the answer they gave
  const scrap = (p: ReadOutput["pieces"][number]) =>
    /^\s*-?[\d.]+\s*$/.test(p.math) &&
    (p.from === "erased" || (!p.sure && p.math.trim() !== picked.replace(/\$/g, "").trim()));
  const pieces = said.pieces.filter((p) => p.math.trim() && p.math.length <= 300 && !scrap(p));
  const drawing = said.drawing?.trim() || null;
  return {
    read: pieces.map((p): Piece => ({ math: p.math.trim(), from: p.from })),
    unsure: new Set(pieces.filter((p) => !p.sure).map((p) => p.math.trim())),
    drawing,
    unread: pieces.length || drawing ? null : ("blank" as const),
    urgent: null,
  };
}

/** Keeps where they went wrong as a note on the skill, for everything that knows the student. A line put
 *  right may change it, so what an earlier check of this question said goes first. Never a reason to fail. */
async function remember(studentId: string, given: Given, slip: string | null, whole: boolean) {
  const note = slip && cleanNote(slip);
  if (!note && !whole) return;
  try {
    const { skillId, userId } = await skillAndStudent(studentId, given);
    if (!skillId || !userId) return;
    const seenIn = `${WORK_ON}${given.sourceId}`;
    await takeBack(userId, seenIn);
    if (note) await keepNotes(userId, "work", seenIn, [{ skillId, kind: "mix-up", note }]);
  } catch (error) {
    console.error("[check-work] a note was not kept:", (error as Error).message);
  }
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
  const seen: Seen = !input.picture
    ? { ...NOTHING, unread: null }
    : aiReady(process.env, "work")
      ? await readPicture(studentId, question, input.picture, textOf(given.answer), read)
      : { ...NOTHING, unread: "error" as const };
  if (seen.top) return { ok: false, why: "turned", top: seen.top };
  const written = seen.urgent ? [] : [...(input.pieces ?? []), ...seen.read];

  const typed = input.calculator.map(
    (c): Piece => ({ math: c.math, from: c.gone ? "deleted" : "calculator" })
  );
  const found = judgePieces(
    [...written, ...typed],
    truthOf({ text: q.question_text, choices: choices.map((c) => c.choice_text ?? ""), steps }),
    steps,
    { picked: textOf(given.answer), correct: textOf(correct) },
    seen.unsure
  );
  if (!seen.urgent) await remember(studentId, given, slipOf(found, steps), !seen.unread);
  return {
    ok: true,
    found,
    read: written,
    drawing: seen.drawing,
    unread: seen.unread,
    urgent: seen.urgent,
  };
}
