// ============================================================
// Zod schemas for /api/onboarding/* route bodies.
//
// Shape validation only. Tier-conditional rules
// (Private/Elite require availability) live in the route — Zod
// doesn't know which tier the caller is on until we read the DB.
// ============================================================

import { z } from "zod";

export const VALID_HS_YEARS = ["freshman", "sophomore", "junior", "senior"] as const;
export const VALID_DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export const VALID_TIMES = ["morning", "afternoon", "evening"] as const;

// Optional-but-shape-validated SAT-style score fields.
// `.nullable()` because the client posts `null` for "skipped"
// rather than omitting the key.
const optionalSectionScore = z.number().int().min(200).max(800).nullable().optional();

const optionalCompositeScore = z.number().int().min(400).max(1600).nullable().optional();

const optionalPsatScore = z.number().int().min(320).max(1520).nullable().optional();

// Free text, of any shape (older clients send null, "" or whatever was typed), but never a page of it.
const optionalText = (most: number) => z.string().max(most).nullable().optional();

export const onboardingPayloadSchema = z.object({
  // The test (SAT or PSAT) and its date. null = not registered yet. Clients from before the
  // test question send no testType; their date is an SAT date.
  testType: z.enum(["sat", "psat"]).optional(),
  satTestDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "satTestDate must be YYYY-MM-DD" })
    .nullable(),
  // No longer asked (founder rule, 2026-11-08: never a score goal). Older clients may still send it.
  goalSatScore: z
    .number()
    .int({ message: "goalSatScore must be an integer" })
    .min(400, { message: "goalSatScore must be 400-1600" })
    .max(1600, { message: "goalSatScore must be 400-1600" })
    .optional(),
  hsYear: z.enum(VALID_HS_YEARS),

  // Optional academic background
  recentSatMath: optionalSectionScore,
  recentSatReading: optionalSectionScore,
  recentSatTimePressure: z.boolean().nullable().optional(),
  psatScore: optionalPsatScore,

  // Optional — required by the route for Private/Elite tiers
  availableDays: z.array(z.enum(VALID_DAYS)).max(VALID_DAYS.length).optional(),
  availableTimes: z.array(z.enum(VALID_TIMES)).max(VALID_TIMES.length).optional(),
  timeZone: z.string().min(1).max(100).optional(),

  // Always collected, never required
  parentEmail: optionalText(254),
  parentPhone: optionalText(40),
  heardAboutKarman: optionalText(500),

  // Composite-score back-compat (legacy clients may send this)
  recentSatComposite: optionalCompositeScore,
});
