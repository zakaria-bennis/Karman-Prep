/*
 * What Karman remembers about how a student thinks (founder, 2026-12-22 and 23: one tutor that remembers,
 * and what it learns changes what they practice next). A note is one short line on one of the 72 skills:
 *   mix-up   the wrong idea behind a miss: "uses the diameter where the radius is needed"
 *   gap      a part of the skill they do not have yet
 *   taught   it was taught in a tutoring session or a class
 * Notes come from the ask bar, from a student saying an idea back in their own words, from their work when
 * it was checked ("Check my work"), and from the transcripts of sessions and classes. Nobody types one. They are read by the tutor under a question, the
 * study plan, the Daily 10, the tutor's page and the end of an exam.
 *
 * Whether a mix-up is over is worked out from the student's answers since, never from what they said. Pure.
 */
import { z } from "zod";
import { skill72 } from "@/lib/skills/ids72";
import { addDayKey } from "@/lib/dates/calendar-days";
import type { PlanAnswer } from "@/lib/student-profile/evidence";

export type NoteKind = "mix-up" | "gap" | "taught";
export type NoteSource = "ask" | "say-back" | "session" | "class" | "work";

export interface StudentNote {
  id: string;
  skillId: string;
  kind: NoteKind;
  note: string;
  source: NoteSource;
  /** How often it was seen, on different questions or sessions. */
  times: number;
  /** YYYY-MM-DD, the Central day. */
  lastOn: string;
}

export const NOTE_MAX = 140;
/** As far back as the study plan reads (study-plan/store.ts). */
export const NOTE_DAYS = 45;
/** The most a tutor is told about one skill, and about the student as a whole. */
const TELL_SKILL = 3;
const TELL_REST = 3;

/** What a model may hand over for one note. */
export const noticed = z.object({
  kind: z.enum(["mix-up", "gap"]),
  note: z.string(),
});
export type Noticed = z.infer<typeof noticed>;

/** Things a note is never about, whatever a model was told: who they are, how they feel, their health,
 *  their home, and anything that could find them. A note with one of these is dropped, not mended. */
const NOT_OURS =
  /@|https?:|www\.|\d{5,}|\b(?:anxi\w*|depress\w*|adhd|autis\w*|dyslexi\w*|therap\w*|medicat\w*|diagnos\w*|suicid\w*|self-?harm|abus\w*|divorc\w*|mom|dad|mother|father|parents?|sister|brother|boyfriend|girlfriend|religio\w*|immigra\w*|lazy|stupid|dumb|cheat\w*|address|phone|instagram|snapchat|tiktok|discord)\b/i;

/** The note as it is kept, or null when it is not one we keep. `names`: whoever was in the room. */
export function cleanNote(text: string, names: readonly string[] = []): string | null {
  const line = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["'“”]+|["'“”.]+$/g, "")
    .replace(/^(?:the )?student (?:still )?/i, "")
    .trim();
  if (line.length < 8 || line.length > NOTE_MAX || NOT_OURS.test(line)) return null;
  const words = new Set(line.toLowerCase().match(/\p{L}+/gu) ?? []);
  if (names.some((n) => n.length > 1 && words.has(n.toLowerCase()))) return null;
  return line;
}

const words = (note: string) =>
  new Set((note.toLowerCase().match(/[\p{L}\d]+/gu) ?? []).filter((w) => w.length > 3));

/** Opens a note that names a step of the question's own solution (check-work/slip.ts). */
export const AT_STEP = "goes wrong at the step: ";

/** Whether two notes on one skill say the same thing: most of the shorter one's words are in the other.
 *  "Add 6 to both sides" and "Divide both sides by 4" are nearly the same words, so two steps must be equal. */
export function sameNote(a: string, b: string): boolean {
  if (a.startsWith(AT_STEP) || b.startsWith(AT_STEP)) return a.toLowerCase() === b.toLowerCase();
  const [x, y] = [words(a), words(b)];
  const least = Math.min(x.size, y.size);
  if (!least) return a.toLowerCase() === b.toLowerCase();
  return [...x].filter((w) => y.has(w)).length / least >= 0.6;
}

/** The note this one repeats, if it is already known. A skill taught is one note, whatever its words. */
export const knownAs = (
  notes: readonly StudentNote[],
  fresh: Pick<StudentNote, "skillId" | "kind" | "note">
): StudentNote | undefined =>
  notes.find(
    (n) =>
      n.skillId === fresh.skillId &&
      (n.kind === "taught") === (fresh.kind === "taught") &&
      (n.kind === "taught" || sameNote(n.note, fresh.note))
  );

/** Right on a later day, three times or more with hardly a miss: the mix-up is over. Later the same day
 *  does not count, since what was just explained is easy to repeat. */
const PROVED = 3;
const MISSES = 0.2;
export function mended(
  note: Pick<StudentNote, "skillId" | "lastOn">,
  answers: readonly PlanAnswer[]
): boolean {
  const since = answers.filter((a) => a.skillId === note.skillId && a.day > note.lastOn);
  const missed = since.filter((a) => !a.ok).length;
  return since.length - missed >= PROVED && missed / since.length <= MISSES;
}

/** The mix-ups and gaps that still stand today. */
export const openNotes = (
  notes: readonly StudentNote[],
  answers: readonly PlanAnswer[],
  today: string
): StudentNote[] =>
  notes.filter(
    (n) => n.kind !== "taught" && n.lastOn >= addDayKey(today, -NOTE_DAYS) && !mended(n, answers)
  );

/** How much more a skill counts in the plan while a note on it stands: a little when it was seen once,
 *  more when it keeps coming back. It orders the work; what the work is stays with the answers. */
export function weightOf(skillId: string, open: readonly StudentNote[]): number {
  const times = open.filter((n) => n.skillId === skillId).reduce((n, x) => n + x.times, 0);
  return times === 0 ? 1 : times === 1 ? 1.25 : 1.5;
}

/** The skills with a note standing, the ones seen most and latest first. */
export const notedSkills = (open: readonly StudentNote[]): string[] => [
  ...new Set(
    [...open]
      .sort((a, b) => b.times - a.times || b.lastOn.localeCompare(a.lastOn))
      .map((n) => n.skillId)
  ),
];

/** What the tutor under a question is told: this skill first, then what else keeps coming back. */
export function tellTutor(open: readonly StudentNote[], skillId: string | null): string | null {
  const latest = [...open].sort((a, b) => b.lastOn.localeCompare(a.lastOn));
  const here = latest.filter((n) => n.skillId === skillId).slice(0, TELL_SKILL);
  const rest = latest.filter((n) => n.skillId !== skillId && n.times > 1).slice(0, TELL_REST);
  if (!here.length && !rest.length) return null;
  return [
    ...here.map((n) => `On this skill: ${n.note}${n.times > 1 ? ` (seen ${n.times} times)` : ""}`),
    ...rest.map((n) => `On ${skill72(n.skillId)?.name ?? "another skill"}: ${n.note}`),
  ].join("\n");
}
