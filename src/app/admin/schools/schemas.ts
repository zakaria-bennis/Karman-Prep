// The Zod schemas of /admin/schools (actions.ts, school-actions.ts). Kept apart so they can be unit-tested.
import { z } from "zod";
import { okEmail } from "@/lib/marketing/lead-rules";

/** Today in UTC, as YYYY-MM-DD. */
export function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const nameInput = z
  .string()
  .transform((v) =>
    v
      .replace(/[\p{C}]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
  )
  .pipe(
    z
      .string()
      .min(1, { message: "Add the school's name." })
      .max(120, { message: "Keep the name under 120 characters." })
  );
const lastDayInput = z.iso
  .date({ message: "Pick the last day." })
  .refine((v) => v > isoDay(new Date()), { message: "The last day has to be after today." });
const emailInput = z
  .string()
  .trim()
  .max(254)
  .refine(okEmail, { message: "That email looks incomplete." })
  .transform((v) => v.toLowerCase());

export const createSchoolInput = z.object({
  name: nameInput,
  /** Paid by his invoice, or free because he gave this school free time. He says which: neither is the usual one. */
  paid: z.boolean({ message: "Choose Paid until or Free until." }),
  until: lastDayInput,
  adminEmail: emailInput,
  /** The school_call request this school answers, if any (marketing_leads.id). */
  requestId: z
    .union([z.literal(""), z.guid({ message: "That request isn't one we know." })])
    .optional()
    .transform((v) => v || null),
  /** He read who the administrator already is here, and pressed again. */
  sure: z.boolean().optional(),
});

const schoolId = z.guid({ message: "That school was not found." });
export const timeInput = z
  .object({
    schoolId,
    until: lastDayInput,
    paid: z.boolean(),
    /** The last day his window showed. Another one since, and nothing is changed. */
    was: z.iso.date().optional(),
    /** His window showed it closed, so this opens it again. */
    closed: z.boolean().optional(),
  })
  .strict();
export const renameInput = z.object({ schoolId, name: nameInput }).strict();
export const addAdminInput = z
  .object({ schoolId, email: emailInput, sure: z.boolean().optional() })
  .strict();
export const personInput = z
  .object({ schoolId, id: z.guid({ message: "That person was not found." }) })
  .strict();
export const closeInput = z.object({ schoolId }).strict();
export const requestInput = z
  .object({ id: z.guid({ message: "That request isn't one we know." }), goingAhead: z.boolean() })
  .strict();

/** The last day "Mark paid" starts with: a year after the one it has, or after today once that is over. */
export function nextLastDay(until: string, now: Date): string {
  const today = isoDay(now);
  const from = new Date(`${until > today ? until.slice(0, 10) : today}T12:00:00Z`);
  // Feb 29 becomes Mar 1
  from.setUTCFullYear(from.getUTCFullYear() + 1);
  return isoDay(from);
}

/** The last day that is only moved, or opened again with, starts at the one the school has. Once that is over there
 *  is none to start from, and he picks one. */
export const sameLastDay = (until: string, now: Date): string =>
  until.slice(0, 10) >= isoDay(now) ? until.slice(0, 10) : "";

export type CreateSchoolInput = z.input<typeof createSchoolInput>;
