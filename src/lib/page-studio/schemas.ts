// Runtime checks for every Page Studio server action (src/app/studio/actions.ts).
import { z } from "zod";
import { okName, savedName } from "@/lib/marketing/lead-rules";
import { pageById } from "./inventory";
import { isSitePath, ONE_LINE } from "./site-path";

export const NOTE_KINDS = ["copy", "comment"] as const;
export const NOTE_CATEGORIES = ["copy", "visual", "functional", "other"] as const;
export const NOTE_STATUSES = [
  "draft",
  "sent",
  "question",
  "working",
  "in_pr",
  "done",
  "dismissed",
] as const;
export const VIEWPORTS = ["desktop", "laptop", "tablet", "phone"] as const;

export type NoteKind = (typeof NOTE_KINDS)[number];
export type NoteCategory = (typeof NOTE_CATEGORIES)[number];
export type NoteStatus = (typeof NOTE_STATUSES)[number];
export type Viewport = (typeof VIEWPORTS)[number];

const id = z.string().uuid();
const text = (max: number) => z.string().max(max);

/** One line of plain words (who the page was seen as): no line break, backtick or angle bracket. */
const oneLine = (max: number) => z.string().max(max).regex(ONE_LINE, "One line of plain words");

const noteFields = z.object({
  pageKey: z.string().refine((k) => Boolean(pageById(k)), "Unknown page"),
  pagePath: z.string().min(1).max(1000).refine(isSitePath, "An address on this site"),
  persona: oneLine(120),
  viewport: z.enum(VIEWPORTS),
  kind: z.enum(NOTE_KINDS),
  category: z.enum(NOTE_CATEGORIES),
  selector: text(1000),
  elementLabel: text(300),
  elementText: text(4000),
  elementHtml: text(4000),
  oldText: text(4000).nullable(),
  newText: text(4000).nullable(),
  body: text(4000),
});

type NoteFields = z.infer<typeof noteFields>;
const copyHasWords = (n: NoteFields) =>
  n.kind !== "copy" || (n.newText !== null && n.oldText !== null);
const commentHasWords = (n: NoteFields) => n.kind !== "comment" || n.body.trim().length > 0;

export const newNoteSchema = noteFields
  .refine(copyHasWords, { message: "A copy edit needs the words before and after" })
  .refine(commentHasWords, { message: "Write the comment first" });

/** The helper screen saves a note's latest state under the browser's own key: the first save makes
 *  it, every later one changes it, and a save sent twice (a lost connection) lands once. */
export const putNoteSchema = noteFields
  .extend({ clientKey: id })
  .refine(copyHasWords, { message: "A copy edit needs the words before and after" })
  .refine(commentHasWords, { message: "Write the note first" });

export const clientKeySchema = z.object({ clientKey: id });

/** A helper's first name, as the founder types it when inviting them. */
export const inviteSchema = z.object({
  firstName: z
    .string()
    .transform(savedName)
    .pipe(
      z
        .string()
        .min(1, "Type their first name.")
        .max(40, "Keep the name under 40 letters.")
        .refine(okName, "Use letters only.")
    ),
});

export const helperIdSchema = z.object({ id });

/** A helper writes at most this many new notes in 24 hours (reviewer, 2026-12-17): plenty for a
 *  careful read of the whole site, and a ceiling on what lands in Claude's queue. */
export const HELPER_NOTES_PER_DAY = 60;

/** Removing a helper: and whether the words they have live come off the site too. */
export const removeHelperSchema = z.object({ id, takeOff: z.boolean() });

export const updateNoteSchema = z.object({
  id,
  body: text(4000).optional(),
  newText: text(4000).optional(),
  category: z.enum(NOTE_CATEGORIES).optional(),
});

export const noteIdSchema = z.object({ id });

/** Send notes to Claude: the given ones, or every draft when none are given. */
export const sendNotesSchema = z.object({ ids: z.array(id).max(500).optional() });

export const replySchema = z.object({ id, body: z.string().trim().min(1).max(4000) });

/** The founder's own status moves: close a note, drop it, or send it back to Claude. */
export const founderStatusSchema = z.object({
  id,
  status: z.enum(["done", "dismissed", "sent"]),
});

export const markSchema = z.object({
  pageKey: z.string().refine((k) => Boolean(pageById(k)), "Unknown page"),
  mark: z.enum(["good", "needs_work"]).nullable(),
});

export const viewAsSchema = z.union([
  z.object({ mode: z.literal("self") }),
  z.object({ mode: z.literal("role"), role: z.enum(["student", "parent", "tutor"]) }),
  z.object({ mode: z.literal("user"), userId: id }),
]);
export type ViewAsInput = z.infer<typeof viewAsSchema>;
