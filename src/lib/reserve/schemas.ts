// What the Reserve a seat form sends at each step, checked the same way in the browser and on the server.
import { z } from "zod";
import { okEmail, okName, okPhone, okScore, savedName } from "@/lib/marketing/lead-rules";
import { COHORT_PAYMENT_OPTIONS } from "@/lib/integrations/stripe/cohort-installments";

const name = (max: number) =>
  z.string().transform(savedName).pipe(z.string().min(1).max(max).refine(okName));

/** The email step. The lead is saved here, so an unfinished reservation can be followed up. */
export const emailSchema = z.object({
  filledBy: z.enum(["parent", "student"]),
  email: z.string().trim().toLowerCase().max(254).refine(okEmail),
  /** A hidden field people never see; anything in it means a bot filled the form. */
  company: z.literal("").optional(),
});

/** The names step. The mobile phone is asked for too (founder, 2026-11-14): by this step the email is
 *  already saved, so the lead is kept even if the visitor stops here. */
export const detailsSchema = z.object({
  reservationId: z.string().uuid(),
  parentName: name(80),
  studentFirst: name(40),
  phone: z.string().trim().max(24).refine(okPhone),
});

/** The cohort and how the seat is paid. Nothing else is asked before payment. */
export const seatSchema = z.object({
  reservationId: z.string().uuid(),
  programId: z.string().min(1).max(60),
  payment: z.enum(COHORT_PAYMENT_OPTIONS),
});

/** The payment page's question as its pay button is pressed. The parent's own link, when they came by it, and what
 *  the page says that paying does to a plan the student has. */
export const seatOpenSchema = z.object({
  reservationId: z.string().uuid(),
  parentToken: z.string().max(64).default(""),
  told: z.string().max(600).nullable().default(null),
});

export const HARDEST = ["math", "reading", "both", "timing"] as const;
export const CLASS_TIMES = ["weekday-evenings", "saturday", "sunday"] as const;

/** Right after paying: what gets the student started. Every answer is a choice or a short line. */
export const registrationSchema = z.object({
  token: z.string().uuid(),
  /** "" when the student has not taken an SAT yet. */
  startScore: z
    .string()
    .trim()
    .refine((v) => v === "" || okScore(v, 400)),
  goalScore: z
    .string()
    .trim()
    .refine((v) => okScore(v, 400)),
  hardest: z.enum(HARDEST),
  /** Every time that could work for live classes. */
  times: z.array(z.enum(CLASS_TIMES)).min(1).max(CLASS_TIMES.length),
  /** Anything the tutor should know. Optional, one short paragraph, kept as plain text. */
  note: z
    .string()
    .transform((v) =>
      v
        .replace(/[\p{C}]/gu, " ")
        .replace(/\s+/g, " ")
        .trim()
    )
    .pipe(z.string().max(400)),
});
export type Registration = z.infer<typeof registrationSchema>;
