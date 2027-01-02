/*
 * The thinking behind publish-round.ts, without files and without a database: what one question becomes
 * when its repairs and its new explanation go in together, and which questions are left alone and why.
 * Everything a student sees is under one seal (catalog-question-scope.ts) and, for a question with several
 * right answers, under a hash of its text (numeric-answer-set.ts), so both are renewed here with it.
 */
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { guideSchema } from "../../src/lib/explanations/guide-schema";
import { guideText } from "../../src/lib/explanations/guide-text";
import { catalogQuestionPayloadHash } from "../../src/lib/question-bank/catalog-question-scope";
import { isBlocking, questionDisplayProblems } from "../../src/lib/question-bank/display-check";
import {
  numericAnswerSetFromEvidence,
  reviewedNumericAnswers,
} from "../../src/lib/question-bank/numeric-answer-set";
import { clusterLabelsForDomain, type SATDomain } from "../../src/lib/question-bank/taxonomy";
import type { QuizQuestionWithChoices, StudentQuizQuestion } from "../../src/types/quiz";
import { writtenProblems, type WrittenFile } from "./guide-rules";

export type Json = Record<string, unknown>;
export type Key = { id: string; raw_model_response: unknown };
/** One question as the bank holds it: its row, its choices by letter, its answer key entries. */
export type Live = { row: Json; choices: Json[]; keys: Key[] };

const change = z.object({ path: z.string().min(1), old: z.unknown(), new: z.unknown() });
export const repairSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["must", "fact", "typo", "clear"]),
  field: z.string().min(1),
  old: z.unknown(),
  new: z.unknown(),
  sure: z.boolean(),
  /** The day it was written into the bank, for the thirteen of Dec 24. */
  live: z.string().optional(),
  guide: z.array(change).nullish(),
});
export type Repair = z.infer<typeof repairSchema>;

/** A question as its set holds it (batches/<set>). */
export type SetItem = {
  id: string;
  set: string;
  question: Json;
  key: string;
  accepted?: string[];
  written: WrittenFile | null;
  repairs: Repair[];
  held: string | null;
};

/** What stands in the three tables, only the parts that are written. */
export type State = { row: Json; choices: Record<string, Json>; key: Key | null };
/** `stale`: the seal did not hold before, so no reader gave the question to students. */
export type Move = { id: string; from: State; to: State; stale?: true };
export type Planned = {
  outcome: "write";
  id: string;
  set: string;
  move: Move;
  /** Answer list and seal, as they were found: true when renewed. */
  sealed: boolean;
  answers: boolean;
  repairs: number;
  unsure: number;
  notes: string[];
};
export type Skipped = {
  outcome: "skip";
  id: string;
  set: string;
  reason: string;
  detail: string;
  unsure: number;
};

const empty = (v: unknown) => v === null || v === undefined || v === "";
const isObject = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
export const sha = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");
const shaOf = (v: unknown) =>
  v == null ? null : sha(typeof v === "string" ? v : JSON.stringify(v));

/** Puts one change on a copy. The old words must stand there exactly once, an old value must be the
 *  stored one. (The same rules as tools/repaired-set.py, by which the sets were checked.) */
export function put(on: unknown, path: string, old: unknown, next: unknown): void {
  const steps = [...path.matchAll(/([^.[\]]+)|\[(\d+)\]/g)].map((m) => m[1] ?? Number(m[2]));
  let at = on as Record<string | number, unknown>;
  for (const k of steps.slice(0, -1)) {
    at = at?.[k] as typeof at;
    if (at === null || typeof at !== "object") throw new Error(`${path}: no such place`);
  }
  const last = steps[steps.length - 1];
  const now = at[last];
  if (typeof now === "string" && typeof old === "string" && old && typeof next === "string") {
    const times = now.split(old).length - 1;
    if (times !== 1) throw new Error(`${path}: the old words stand there ${times} times`);
    at[last] = now.replace(old, () => next);
    return;
  }
  if (!isDeepStrictEqual(now, old) && !(empty(now) && empty(old)))
    throw new Error(`${path}: the stored value is another one`);
  if (Array.isArray(at)) {
    if (typeof last !== "number" || last > at.length) throw new Error(`${path}: no such place`);
    if (next === null) at.splice(last, 1);
    else at[last] = next;
  } else if (next === null) delete at[last];
  else at[last] = next;
}

/** The columns a repair may change; the others need a step of their own (see `elsewhere`). */
const ROW_FIELDS = [
  "passage",
  "passage_intro",
  "passage_a",
  "passage_b",
  "question_text",
  "figure_spec",
  "figure_table_data",
  "figure_kind",
  "image_alt",
  "topic_cluster",
];
const CHOICE_FIELDS = ["choice_text", "choice_table_data", "choice_figure_spec"];
const EXPLANATION_FIELDS = [
  "explanation_parts",
  "explanation_text",
  "explanation_per_choice",
  "hint",
];

/** Why a repair cannot go through here, or null. */
function elsewhere(r: Repair): string | null {
  const root = /^[a-z_0-9]+/i.exec(r.field)?.[0] ?? "";
  if (ROW_FIELDS.includes(root)) return null;
  const inChoice = /^answer_choices\[\d\]\.([a-z_]+)/.exec(r.field)?.[1];
  if (inChoice && CHOICE_FIELDS.includes(inChoice)) return null;
  return root;
}

/** The sure repairs of a question may lean on one that is not sure: a text that moves from one field to
 *  another, or a name that changes in all four choices. Half of such a change reads worse than none, so a
 *  person settles it first. */
export function halfRepaired(sure: Repair[], unsure: Repair[]): boolean {
  if (!sure.length || !unsure.length) return false;
  const choice = (r: Repair) => r.field.startsWith("answer_choices");
  const size = (v: unknown) => (typeof v === "string" ? v.length : 0);
  const moved = (r: Repair) => Math.abs(size(r.old) - size(r.new)) > 25;
  return sure.some(moved) || (sure.some(choice) && unsure.some(choice));
}

/** What the writer saw, against what is live now: the names of the fields that differ. `node_id` and
 *  `display_order` say where a question stands, not what a student reads. */
export function changedSince(item: SetItem, live: Live): string[] {
  const out = Object.entries(item.question)
    .filter(([k]) => !["answer_choices", "node_id", "display_order"].includes(k))
    .filter(([k, v]) => !isDeepStrictEqual(v ?? null, live.row[k] ?? null))
    .map(([k]) => k);
  const seen = (item.question.answer_choices ?? []) as Json[];
  if (seen.length !== live.choices.length) out.push("answer_choices");
  seen.forEach((c, i) => {
    for (const k of ["id", "letter", ...CHOICE_FIELDS])
      if (live.choices[i] && !isDeepStrictEqual(c[k] ?? null, live.choices[i][k] ?? null))
        out.push(`answer_choices[${i}].${k}`);
  });
  if (item.key !== live.row.correct_answer) out.push("correct_answer");
  return out;
}

/** The evidence that holds the approved tags (generated keys keep it one level down). */
export function evidenceOf(raw: unknown): Json | null {
  if (!isObject(raw)) return null;
  if (raw.kind !== "independently_confirmed_generated") return raw;
  return isObject(raw.evidence) ? raw.evidence : null;
}
export function sealOf(raw: unknown): string | null {
  const tags = evidenceOf(raw)?.approved_tags;
  const seal = isObject(tags) ? tags.question_payload_sha256 : null;
  return typeof seal === "string" ? seal : null;
}
export const whole = (live: Pick<Live, "row" | "choices">): QuizQuestionWithChoices =>
  ({ ...live.row, answer_choices: live.choices }) as unknown as QuizQuestionWithChoices;

type Binding = Parameters<typeof reviewedNumericAnswers>[0];
/** The answers the site accepts today: undefined without a list; throws when list and text differ. */
export const acceptedNow = (row: Json, raw: unknown) =>
  reviewedNumericAnswers(row as unknown as Binding, numericAnswerSetFromEvidence(raw));

/** Whether a sealed question passes the two checks of every reader in the app: what is wrong, or null. */
export function unservable(live: Live): string | null {
  const raw = live.keys[0]?.raw_model_response;
  const seal = sealOf(raw);
  if (seal !== null && seal !== catalogQuestionPayloadHash(whole(live))) return "the seal differs";
  try {
    acceptedNow(live.row, raw);
  } catch (e) {
    return (e as Error).message;
  }
  return null;
}

/** The answer list bound to the repaired text: the same answers, the same proof. */
export function renewedAnswerSet(set: Json, row: Json): Json {
  const text = String(row.question_text);
  return {
    ...set,
    question_text_sha256: sha(text),
    raw_question_text_sha256: sha((row.raw_question_text as string | null | undefined) ?? text),
  };
}

/** The key entry that belongs to `after`: answer list and seal renewed where they held before, and a
 *  short record of what they were. The old words themselves are in the backup folder. */
function renewedKey(before: Live, after: Live, batch: string, at: string, repairs: Repair[]): Key {
  const key = before.keys[0];
  const raw = structuredClone(key.raw_model_response);
  const ev = evidenceOf(raw);
  if (!ev) return key;
  const seal = sealOf(raw);
  const list = ev.numeric_answer_set;
  if (isObject(list)) ev.numeric_answer_set = renewedAnswerSet(list, after.row);
  const newSeal = seal && catalogQuestionPayloadHash(whole(after));
  if (newSeal) (ev.approved_tags as Json).question_payload_sha256 = newSeal;
  const record = {
    at,
    by: "publish-round",
    run: batch,
    set: EXPLANATION_FIELDS,
    repaired: repairs.map((r) => `${r.kind} ${r.field}`),
    explanation_sha256: shaOf(after.row.explanation_text),
    previous_explanation_sha256: shaOf(before.row.explanation_text),
    hint_sha256: shaOf(after.row.hint),
    previous_hint_sha256: shaOf(before.row.hint),
    previous_question_payload_sha256: seal,
    resealed: seal !== null,
    ...(isObject(list) && !isDeepStrictEqual(list, ev.numeric_answer_set)
      ? {
          previous_numeric_answer_set: {
            question_text_sha256: list.question_text_sha256,
            raw_question_text_sha256: list.raw_question_text_sha256,
          },
        }
      : {}),
  };
  const earlier = Array.isArray(ev.explanation_replacements) ? ev.explanation_replacements : [];
  ev.explanation_replacements = [...earlier, record];
  return { id: key.id, raw_model_response: raw };
}

/** The question as the explanation's rules read it, in the shape of batches/<set>/questions. */
function asWritten(item: SetItem, live: Live): StudentQuizQuestion {
  const row = Object.fromEntries(Object.keys(item.question).map((k) => [k, live.row[k] ?? null]));
  return { ...row, answer_choices: live.choices } as unknown as StudentQuizQuestion;
}

/** Everything about one question: what is to be written, or why it is left alone. Changes nothing. */
export function planQuestion(
  item: SetItem,
  live: Live | null,
  batch: string,
  at: string,
  /** The text was changed after its approval and has been solved again since: make a new seal. */
  reseal = false
): Planned | Skipped {
  const waiting = item.repairs.filter((r) => !r.live);
  const sure = waiting.filter((r) => r.sure);
  const unsure = waiting.length - sure.length;
  const skip = (reason: string, detail = ""): Skipped => ({
    outcome: "skip",
    id: item.id,
    set: item.set,
    reason,
    detail,
    unsure,
  });
  if (item.held !== null) return skip("held", item.held);
  if (!item.written) return skip("no guide");
  if (!live) return skip("not in the bank");
  if (live.keys.length > 1) return skip("more than one key entry", `${live.keys.length}`);
  if (live.row.origin === "generated") return skip("generated question");
  if (live.row.explanation_parts != null) return skip("has an explanation in parts already");
  const changed = changedSince(item, live);
  if (changed.length) return skip("changed since it was written for", changed.join(", "));
  if (waiting.some((r) => !r.sure && r.kind === "must"))
    return skip("a must repair is not sure", "a student cannot rightly answer it without it");
  if (
    halfRepaired(
      sure,
      waiting.filter((r) => !r.sure)
    )
  )
    return skip("its repairs belong together and one is not sure");
  const other = [...new Set(sure.map(elsewhere).filter((f) => f !== null))];
  if (other.length) return skip("a repair needs its own step", other.join(", "));

  const raw = live.keys[0]?.raw_model_response ?? null;
  let answers: string[] | undefined;
  try {
    answers = acceptedNow(live.row, raw);
  } catch (e) {
    return skip("the answer list did not match before", (e as Error).message);
  }
  const seal = sealOf(raw);
  const stale = seal !== null && seal !== catalogQuestionPayloadHash(whole(live));
  if (stale && !reseal)
    return skip("the seal did not match before", "the site leaves this question out already");

  // the repairs, on copies
  const after = structuredClone(live);
  const written = structuredClone(item.written);
  try {
    for (const r of sure) {
      const on = r.field.startsWith("answer_choices")
        ? { answer_choices: after.choices }
        : after.row;
      put(on, r.field, r.old, r.new);
      for (const g of r.guide ?? []) put(written.guide, g.path, g.old, g.new);
    }
  } catch (e) {
    return skip("a repair does not fit", (e as Error).message);
  }
  // a column that `put` emptied is null in the bank, not missing
  for (const f of ROW_FIELDS) if (f in live.row) after.row[f] ??= null;
  after.choices.forEach((c, i) => {
    for (const f of CHOICE_FIELDS) if (f in live.choices[i]) c[f] ??= null;
  });
  if (
    after.row.topic_cluster !== live.row.topic_cluster &&
    !clusterLabelsForDomain(live.row.domain as SATDomain).includes(String(after.row.topic_cluster))
  )
    return skip("a repair needs its own step", "topic_cluster outside the question's own domain");

  // the explanation, held against the repaired question
  const problems = writtenProblems(asWritten(item, after), item.key, written, answers);
  if (problems.length) return skip("the explanation fails its check", problems.join(" | "));
  const guide = guideSchema.parse(written.guide);
  Object.assign(after.row, {
    explanation_parts: JSON.parse(JSON.stringify(guide)) as unknown,
    explanation_text: guideText(guide, item.key),
    explanation_per_choice: null,
    hint: written.hint!.trim(),
  });
  const broken = (l: Live) =>
    new Set(
      questionDisplayProblems(whole(l))
        .filter(isBlocking)
        .map((p) => p.code)
    );
  const had = broken(live);
  const fresh = [...broken(after)].filter((code) => !had.has(code));
  if (fresh.length) return skip("a repair breaks how the question is drawn", fresh.join(", "));

  if (live.keys[0]) after.keys = [renewedKey(live, after, batch, at, sure)];
  const wrong = unservable(after);
  if (wrong) return skip("would not be served", wrong);

  const notes: string[] = [];
  if (stale) notes.push("gets a new seal: students are given it again");
  if (unsure) notes.push("goes in without a repair that is not sure");
  if (live.row.figure_svg != null) notes.push("has an SVG figure the set never saw");
  if (answers && !isDeepStrictEqual([...answers].sort(), [...(item.accepted ?? [])].sort()))
    notes.push("accepted answers differ from the set's accepted.json");
  if (item.accepted && !answers) notes.push("the set names several answers, the bank has no list");
  return {
    outcome: "write",
    id: item.id,
    set: item.set,
    move: { ...moveBetween(item.id, live, after), ...(stale ? { stale } : {}) },
    sealed: seal !== null,
    answers: answers !== undefined && after.row.question_text !== live.row.question_text,
    repairs: sure.length,
    unsure,
    notes,
  };
}

/** Only the columns that differ, old and new. */
export function moveBetween(id: string, before: Live, after: Live): Move {
  const cols = [...ROW_FIELDS, ...EXPLANATION_FIELDS].filter(
    (f) => !isDeepStrictEqual(before.row[f] ?? null, after.row[f] ?? null)
  );
  const pick = (o: Json, fields: string[]) =>
    Object.fromEntries(fields.map((f) => [f, o[f] ?? null]));
  const from: State = { row: pick(before.row, cols), choices: {}, key: null };
  const to: State = { row: pick(after.row, cols), choices: {}, key: null };
  before.choices.forEach((c, i) => {
    const fields = CHOICE_FIELDS.filter(
      (f) => !isDeepStrictEqual(c[f] ?? null, after.choices[i][f] ?? null)
    );
    if (!fields.length) return;
    from.choices[String(c.id)] = pick(c, fields);
    to.choices[String(c.id)] = pick(after.choices[i], fields);
  });
  if (before.keys[0] && !isDeepStrictEqual(before.keys[0], after.keys[0])) {
    from.key = { id: before.keys[0].id, raw_model_response: before.keys[0].raw_model_response };
    to.key = after.keys[0];
  }
  return { id, from, to };
}
