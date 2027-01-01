// The rules of an application to teach at Karman (/teach): what an answer must be, how big and how long a file may be,
// how long things are kept, and where somebody stands. Pure, and shared by the page and the server, so both say the same.
import { parsePhoneNumberFromString } from "libphonenumber-js/min";
import { okEmail, savedName } from "@/lib/marketing/lead-rules";
import { ASKED, askedAt, type AskedAt, type Field, type FieldKey, type Section } from "./ask";
import { codeOf } from "./countries";

/* ---------- the answers ---------- */

export type At = "open" | AskedAt | "reading" | "math" | "review" | "sent";
/** In this order, from the name to the last look. */
export const STEPS: readonly At[] = [
  "open",
  ...ASKED.map((x) => x.at),
  "reading",
  "math",
  "review",
  "sent",
];
/** The bar counts these: the two videos are one, and the last look is not counted. */
export const COUNTED: readonly At[] = [...ASKED.map((x) => x.at), "reading"];
export const sectionOf = (at: At): Section | undefined =>
  askedAt(at)?.section ?? (at === "reading" || at === "math" ? "videos" : undefined);

export type Said = string | readonly string[];
export type Typed = Partial<Record<FieldKey, Said>> & {
  adult?: boolean;
  /** Found, not asked (where.ts). */
  zone?: string;
};
export const SUBJECTS = ["reading", "math"] as const;
export type Subject = (typeof SUBJECTS)[number];
export const KINDS = ["score", "resume", ...SUBJECTS] as const;
/** What each of the four files is. */
export type Kind = (typeof KINDS)[number];
/** A file as its own applicant sees it: never a way to open it. */
export interface Arrived {
  name: string;
  seconds: number | null;
}
export type Files = Partial<Record<Kind, Arrived>>;
export type Problem = keyof typeof WRONG;
/** What is wrong, by name; the words are the page's (src/lib/marketing/teach-copy.ts). */
const WRONG = {
  first: 1,
  last: 1,
  email: 1,
  adult: 1,
  country: 1,
  phone: 1,
  state: 1,
  hours: 1,
  times: 1,
  starts: 1,
  one: 1,
  score: 1,
  resume: 1,
  reading: 1,
  math: 1,
} as const;

export const text = (v: Said | undefined) =>
  typeof v === "string" ? v.trim() : (v ?? []).join(", ");
/** Whether it is asked at all: the states are, for the United States only. */
export const asks = (f: Field, a: Typed) =>
  !f.after || text(a[f.after[0] as FieldKey]) === f.after[1];

const NAME = 60;
const DAY = 864e5;
/** A first day somebody could really mean: from yesterday (it is already tomorrow somewhere) to two years on. */
export function okStart(v: string, now = Date.now()): boolean {
  const t = /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(v) : NaN;
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== v) return false;
  return t >= now - 2 * DAY && t <= now + 731 * DAY;
}

/** What is wrong with one answer; null when it is fine, or not asked. */
export function wrong(f: Field, a: Typed): Problem | null {
  if (!asks(f, a)) return null;
  const k = f.k as FieldKey;
  const v = text(a[k]);
  const own = (k in WRONG ? k : "one") as Problem;
  if (!v) return f.optional ? null : own;
  if (f.kind === "pick") return f.of.includes(v) ? null : own;
  if (f.kind === "date") return okStart(v) ? null : own;
  if (k === "email") return okEmail(v) ? null : own;
  // a number from the country they chose, or from any other when it starts with + and that country's code
  if (k === "phone")
    return v.length <= 24 &&
      parsePhoneNumberFromString(v, codeOf(text(a.country)) as never)?.isPossible()
      ? null
      : own;
  if (f.kind === "text") return savedName(v) && v.length <= NAME ? null : own;
  return null;
}

export type Key = FieldKey | "adult" | Kind;
/** What is missing on one screen, in the order it is seen. */
export function missingAt(at: At, a: Typed, files: Files): [Key, Problem][] {
  const found: [Key, Problem | null][] = (askedAt(at)?.fields ?? []).map((f) => [
    f.k as FieldKey,
    wrong(f, a),
  ]);
  if (at === "you") found.push(["adult", a.adult ? null : "adult"]);
  if (at === "files")
    found.unshift(
      ["score", files.score ? null : "score"],
      ["resume", files.resume ? null : "resume"]
    );
  if (at === "reading" || at === "math") found.push([at, files[at] ? null : at]);
  return found.filter((x): x is [Key, Problem] => !!x[1]);
}
/** The first screen with something missing, or null when it can be sent. */
export const firstMissing = (a: Typed, files: Files): At | null =>
  STEPS.find((at) => missingAt(at, a, files).length) ?? null;

/* ---------- the files ---------- */

export const MB = 1024 * 1024;
/** Cloudflare takes a file in parts of one size, 5 MB at the least; only the last one may be smaller. */
export const PART = 5 * MB;
export const MOST_BYTES: Record<Kind, number> = {
  score: 10 * MB,
  resume: 10 * MB,
  reading: 200 * MB,
  math: 200 * MB,
};
/** A lesson: as long as the page records, and as short as it may be. */
export const LESSON = { most: 240, least: 10 } as const;
/** A camera stops a moment late, and a file's own clock is rounded. */
export const LESSON_SLACK = 15;
/** Tries at one lesson on the page, each with a question of its own; and files chosen for one place. */
export const triesOf = (kind: Kind, way: "recorded" | "chosen") =>
  way === "recorded" ? 6 : kind === "score" || kind === "resume" ? 10 : 4;
/** After this long past the last second of a lesson, the founder is told that it came late. */
export const LATE_MS = 2 * 60_000;

export type FileType = "jpg" | "png" | "webp" | "pdf" | "mp4" | "webm";
export const MIME: Record<FileType, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
  mp4: "video/mp4",
  webm: "video/webm",
};
const LESSON_TYPES: readonly FileType[] = ["mp4", "webm"];
export const TYPES: Record<Kind, readonly FileType[]> = {
  score: ["jpg", "png", "webp"],
  resume: ["pdf"],
  reading: LESSON_TYPES,
  math: LESSON_TYPES,
};

/* ---------- how long things are kept, and how often things may be done ---------- */

/** The private link to a laptop. */
export const LINK_DAYS = 7;
/** An application that was never sent goes, with its files, this long after the last change. */
export const UNSENT_DAYS = 30;
/** The videos, the score report and the resume go this long after the decision. The Privacy page says so. */
export const FILES_DAYS = 90;
/** In a day: applications begun for one email and from one connection (a campus shares one), and links emailed. */
export const A_DAY = { email: 5, connection: 40, links: 5 } as const;

/** "1:05" */
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/* ---------- where somebody stands ---------- */

export const STATUSES = ["new", "call", "exam", "accepted", "declined", "started"] as const;
export type ApplyStatus = (typeof STATUSES)[number];
export const STATUS_WORD: Record<ApplyStatus, string> = {
  new: "New",
  call: "Teaching call",
  exam: "Exam",
  accepted: "Accepted",
  declined: "Declined",
  started: "Not finished",
};

/** The page behind the link in the emails, stage by stage. */
export const STAGES = [
  "wait",
  "call",
  "booked",
  "met",
  "through",
  "not",
  "exam",
  "sat",
  "done",
  "yes",
] as const;
export type Stage = (typeof STAGES)[number];
export interface Standing {
  status: ApplyStatus;
  call_at: string | null;
  call_held_at: string | null;
  through_at: string | null;
  exam_at: string | null;
  exam_held_at: string | null;
}
export function stageOf(s: Standing): Stage {
  if (s.status === "declined") return "not";
  if (s.status === "accepted") return "yes";
  if (s.status === "exam") return s.exam_held_at ? "done" : s.exam_at ? "sat" : "exam";
  if (s.status === "call") {
    if (s.through_at) return "through";
    return s.call_held_at ? "met" : s.call_at ? "booked" : "call";
  }
  return "wait";
}
