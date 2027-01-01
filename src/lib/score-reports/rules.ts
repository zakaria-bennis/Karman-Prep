/*
 * Score reports (founder, 2026-11-28): after buying the Cohort or Private tutoring, a student who
 * already has a real SAT score uploads the College Board score report PDF ("before"); when the new
 * scores come back, they upload again ("after"). The server reads the scores with Claude and checks the
 * file for signs of editing; an admin sees the verdict. The student only ever sees "received" and the
 * score that was read, which they can correct.
 *
 * Pure rules, safe anywhere. The file itself is checked by the scholarship's score report check
 * (metadata, text, name), which this reuses; Claude's reading is checked here; anything flagged by
 * either is for a person to look at. The Claude call is check.ts; the database and storage are store.ts.
 */
import { z } from "zod";
import { centralDay } from "@/lib/dates/test-day";
import { GUARANTEE } from "@/lib/marketing/offer";
import {
  checkMetadata,
  checkRecord,
  checkText,
  extractReport,
  type CheckReason,
  type ExtractedReport,
  type PdfFacts,
} from "@/lib/scholarship/pdf-check";

/** College Board score reports are well under a megabyte; 10 MB leaves room for a scanned copy. */
export const MAX_REPORT_BYTES = 10 * 1024 * 1024;
export const REPORT_KINDS = ["before", "after"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const VERDICTS = ["looks-real", "needs-look"] as const;
export type Verdict = (typeof VERDICTS)[number];

/** One reason a person should look, as a plain sentence for the admin. */
export interface Flag {
  code: string;
  say: string;
}

/** Reasons the scholarship check gives that are about its own window, not about whether the report
 *  is real: they do not apply to a starting or a final score. */
const NOT_OURS = new Set(["window_unknown", "in_window", "before_cohort", "after_window"]);

/** The scholarship's tested file check (src/lib/scholarship/pdf-check.ts): its metadata, text and
 *  name checks. Anything it warns about or fails is a flag. `declaredTotal` is the score the family
 *  gave when they registered, when they gave one. */
export function fileFlags(
  facts: PdfFacts,
  rec: {
    firstName: string | null;
    lastName: string | null;
    declaredTotal: number | null;
    now: Date;
  }
): { flags: Flag[]; extracted: ExtractedReport } {
  const extracted = facts.loadError ? extractReport("") : extractReport(facts.text);
  const reasons: CheckReason[] = facts.loadError
    ? checkMetadata(facts, null, rec.now)
    : [
        ...checkMetadata(facts, extracted.testDate, rec.now),
        ...checkText(facts, extracted),
        ...checkRecord(facts, extracted, {
          firstName: rec.firstName,
          lastName: rec.lastName,
          declaredTotalScore: rec.declaredTotal,
          declaredTestDate: null,
          cohortStart: null,
          cohortEnd: null,
          satWithinDays: 0,
          duplicateOfOtherStudent: false,
          now: rec.now,
        }),
      ];
  return {
    flags: reasons
      .filter((r) => r.level !== "ok" && !NOT_OURS.has(r.code))
      .map((r) => ({ code: r.code, say: r.message })),
    extracted,
  };
}

/** What the file says about itself, kept with the report for the admin. */
export const metadataOf = (f: PdfFacts) => ({
  producer: f.producer,
  creator: f.creator,
  creationDate: f.creationDate,
  modDate: f.modDate,
  pageCount: f.pageCount,
  encrypted: f.encrypted,
  eofCount: f.eofCount,
  annotationSubtypes: f.annotationSubtypes,
  formFieldCount: f.formFieldCount,
  textLength: f.text.length,
});

/** What Claude reads from the report (check.ts asks for exactly this shape). */
export const reportReading = z.object({
  /** It is a College Board SAT score report (not a PSAT, a Bluebook practice score or something else). */
  is_sat_score_report: z.boolean(),
  student_name: z.string().nullable(),
  /** The day of the SAT, "YYYY-MM-DD". */
  test_date: z.string().nullable(),
  total: z.number().int().nullable(),
  reading_writing: z.number().int().nullable(),
  math: z.number().int().nullable(),
  /** What looks changed, in a few words each: mismatched fonts, numbers out of line, sums off. */
  signs_of_editing: z.array(z.string()),
  /** One or two sentences for the admin who checks it. */
  note: z.string(),
});
export type ReportReading = z.infer<typeof reportReading>;

const section = (n: number | null) => n !== null && n >= 200 && n <= 800 && n % 10 === 0;
const total = (n: number | null) => n !== null && n >= 400 && n <= 1600 && n % 10 === 0;

/** The day `months` months before `day`, "YYYY-MM-DD". */
function monthsBefore(day: string, months: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

/** The signs in what Claude read: sums, ranges, a different total from the text, and (for a
 *  starting score) its age. */
export function readingFlags(
  read: ReportReading,
  ctx: { kind: ReportKind; textTotal: number | null; today: string }
): Flag[] {
  const flags: Flag[] = [];
  if (!read.is_sat_score_report)
    flags.push({ code: "not-report", say: "Does not look like a College Board SAT score report." });
  if (read.total === null) flags.push({ code: "unread", say: "No total score could be read." });
  else if (!total(read.total) || !section(read.reading_writing) || !section(read.math))
    flags.push({
      code: "range",
      say: "A score is outside the SAT's range or not a multiple of 10.",
    });
  if (
    read.total !== null &&
    read.reading_writing !== null &&
    read.math !== null &&
    read.reading_writing + read.math !== read.total
  )
    flags.push({
      code: "sums",
      say: `The sections add to ${read.reading_writing + read.math}, not ${read.total}.`,
    });
  // a starting score must be recent (the guarantee's own rule)
  if (
    ctx.kind === "before" &&
    read.test_date &&
    read.test_date < monthsBefore(ctx.today, GUARANTEE.baselineMonths)
  )
    flags.push({
      code: "old",
      say: `The test is older than ${GUARANTEE.baselineMonths} months (${read.test_date}).`,
    });
  // the file's own text and Claude read different totals
  if (ctx.textTotal !== null && read.total !== null && ctx.textTotal !== read.total)
    flags.push({
      code: "disagree",
      say: `The report's text says ${ctx.textTotal}, but ${read.total} was read from the page.`,
    });
  for (const sign of read.signs_of_editing.slice(0, 6))
    flags.push({ code: "model", say: sign.slice(0, 200) });
  return flags;
}

/** Looks real only when nothing at all was flagged; anything else is for a person to look at. */
export const verdictOf = (flags: readonly Flag[]): Verdict =>
  flags.length === 0 ? "looks-real" : "needs-look";

/** The scores a student types in to correct what was read. */
export const correctionSchema = z
  .object({
    id: z.string().uuid(),
    /** The seat's link, when the family is not signed in (the Reserve pages). */
    seat: z.string().uuid().optional(),
    total: z.number().int().min(400).max(1600).multipleOf(10),
    readingWriting: z.number().int().min(200).max(800).multipleOf(10),
    math: z.number().int().min(200).max(800).multipleOf(10),
    testDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .strict()
  .refine((c) => c.readingWriting + c.math === c.total, {
    message: "The two sections add up to the total.",
    path: ["total"],
  })
  .refine((c) => c.testDate <= centralDay(), {
    message: "The test date can't be in the future.",
    path: ["testDate"],
  });
export type Correction = z.infer<typeof correctionSchema>;

/** What the student is shown: never the verdict, the flags or the model's note. */
export interface ReportForStudent {
  id: string;
  kind: ReportKind;
  uploadedAt: string;
  /** Null while it could not be read: the student types the scores in. */
  total: number | null;
  readingWriting: number | null;
  math: number | null;
  testDate: string | null;
  corrected: boolean;
  /** A person at Karman has checked it: its scores no longer change from the student's side. */
  locked: boolean;
}

/** The way into the portal for a Cohort or Private student (founder, 2026-11-28): the score report
 *  of a real SAT, or the placement exam. Done once either is in. */
export interface EntryState {
  /** A starting score report is in, or the placement exam is finished. */
  done: boolean;
  /** The family gave an SAT score when they registered, so the report comes first. */
  hasScore: boolean;
  /** The day the placement exam is due ("YYYY-MM-DD"); null for Private, or a cohort not chosen. */
  placementDue: string | null;
  /** The placement exam is started and not finished. */
  placementOpen: boolean;
  /** Every report uploaded, newest first. */
  reports: ReportForStudent[];
}
