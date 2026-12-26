// An application to teach at Karman (/teach): what it asks, in three short steps, and the checks the screen
// runs as each field is left. The server runs the same checks again (schema.ts). No Zod here, so the
// visitor's screen does not load it.
import { okEmail, okPhone } from "@/lib/marketing/lead-rules";
import { SITE } from "@/lib/marketing/site-copy";

export const OCCUPATIONS = [
  "Tutor",
  "School teacher",
  "Professor",
  "PhD student",
  "Medical student",
  "College student",
  "Something else",
] as const;

export const SUBJECTS = ["Math", "Reading and Writing", "Both"] as const;

export type ApplyField =
  | "name"
  | "email"
  | "phone"
  | "adult"
  | "occupation"
  | "subjects"
  | "score"
  | "experience";

/** The typed answers of the first two steps. The third is the video. */
export const APPLY_STEPS: readonly (readonly ApplyField[])[] = [
  ["name", "email", "phone", "adult"],
  ["occupation", "subjects", "score", "experience"],
];

export const EXPERIENCE_MAX = 1500;

export const APPLY_ERRORS = {
  name: SITE["form error your name"],
  email: SITE["form error email"],
  phone: "That number looks short. Add the area code, or leave it blank.",
  adult: "You need to be 18 or older to teach at Karman.",
  occupation: "Pick the one closest to what you do now.",
  subjects: "Pick what you'd like to teach.",
  score:
    "An SAT score is between 400 and 1600 and ends in a zero. Leave it blank if you never took it.",
  experience: "Tell us a little about your teaching. Two or three sentences is fine.",
} as const satisfies Record<ApplyField, string>;

const oneOf = (list: readonly string[]) => (v: string) => list.includes(v);
export const okScore = (v: string) =>
  /^\d{3,4}$/.test(v.trim()) && Number(v) >= 400 && Number(v) <= 1600 && Number(v) % 10 === 0;

/** Each field's check: "" when the answer is fine, otherwise what to fix. */
export const APPLY_RULES: Record<ApplyField, (v: string) => string> = {
  name: (v) => (v.trim() && v.trim().length <= 80 ? "" : APPLY_ERRORS.name),
  email: (v) => (okEmail(v) ? "" : APPLY_ERRORS.email),
  phone: (v) => (!v.trim() || okPhone(v) ? "" : APPLY_ERRORS.phone),
  adult: (v) => (v === "yes" ? "" : APPLY_ERRORS.adult),
  occupation: (v) => (oneOf(OCCUPATIONS)(v) ? "" : APPLY_ERRORS.occupation),
  subjects: (v) => (oneOf(SUBJECTS)(v) ? "" : APPLY_ERRORS.subjects),
  score: (v) => (!v.trim() || okScore(v) ? "" : APPLY_ERRORS.score),
  experience: (v) =>
    v.trim().length >= 20 && v.trim().length <= EXPERIENCE_MAX ? "" : APPLY_ERRORS.experience,
};

/* ---------- the two files ---------- */

export type ApplyFile = "resume" | "video";

export const MB = 1024 * 1024;
/** The bucket's own limit (20261224090000_tutor_applications.sql). */
export const FILE_MAX = 50 * MB;
export const RESUME_MAX = 10 * MB;
/** The longest a video recorded on the page runs, and the shortest that can be sent. */
export const VIDEO_SECONDS = 120;
export const VIDEO_LEAST = 15;

export const FILE_TYPES: Record<ApplyFile, readonly string[]> = {
  resume: ["application/pdf"],
  video: ["video/mp4", "video/webm", "video/quicktime"],
};

/** A file's plain type: "video/webm;codecs=vp9,opus" is "video/webm". */
export const plainType = (type: string) => type.split(";")[0].trim().toLowerCase();

/** What is wrong with a chosen file, or "" when it can be sent. */
export function fileProblem(kind: ApplyFile, file: { size: number; type: string }): string {
  if (!FILE_TYPES[kind].includes(plainType(file.type)))
    return kind === "resume"
      ? "Send your resume as a PDF."
      : "That isn't a video we can play. Send an MP4 or MOV, or record it here.";
  if (!file.size) return "That file is empty. Choose it again.";
  if (kind === "resume" && file.size > RESUME_MAX)
    return "That PDF is over 10 MB. Save a smaller copy and try again.";
  if (file.size > FILE_MAX)
    return "That video is over 50 MB. Record it here instead, or choose a shorter one.";
  return "";
}

/** "1:05" */
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/* ---------- where an application stands ---------- */

export const STATUSES = ["new", "call", "accepted", "declined", "started"] as const;
export type ApplyStatus = (typeof STATUSES)[number];
export const STATUS_WORD: Record<ApplyStatus, string> = {
  new: "New",
  call: "Call",
  accepted: "Accepted",
  declined: "Declined",
  started: "Not finished",
};
