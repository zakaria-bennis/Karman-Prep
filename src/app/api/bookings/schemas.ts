// ============================================================
// Zod schemas for the bookings API route bodies.
//
// Same gate-at-the-boundary pattern as the admin server-action
// schemas. The bookings routes mutate the bookings table on
// student traffic, so the validation matters more here than on a
// pure-read endpoint.
// ============================================================

import { z } from "zod";

const bookingId = z.string().uuid();
const clerkId = z.string().min(1).max(200);
const timeZone = z.string().min(1).max(100);
/** Why a session is canceled or moved, sent to the calendar. */
const reason = z.string().max(500).optional();
/** A parent books for a student connected to them; a student sends none (src/lib/bookings/family.ts). */
const studentId = z.string().uuid().optional();

// ── bookings/create ─────────────────────────────────────────

export const createBookingBodySchema = z.object({
  // Cal.com event-type id. Their API returns it as a number, but
  // some clients stringify it before POST — accept both shapes.
  eventTypeId: z.union([z.number().int().positive(), z.string().min(1).max(20)]),
  tutorClerkId: clerkId,
  // ISO 8601 datetime — Zod's .datetime() rejects "2026-05-01"
  // (date-only) and "May 1 2026" (free-form), which is what we
  // want; the booking system stores precise instants.
  start: z.string().datetime({ message: "start must be ISO 8601 datetime" }),
  // IANA TZ identifier (e.g. "America/New_York"). An unknown name
  // falls back to Central in the rules (src/lib/bookings/rules.ts).
  timeZone,
  // Every session is an hour: a page that asks for another length is refused, never booked for an hour.
  minutes: z.literal(60).optional(),
  studentId,
  // a line to the tutor, who reads it on the student's page
  note: z.string().trim().max(200).optional(),
});

// ── bookings/cancel ─────────────────────────────────────────

export const cancelBookingBodySchema = z.object({
  bookingId,
  reason,
  // Where the page is read, for the email's times.
  timeZone: timeZone.optional(),
});

// ── bookings/reschedule ─────────────────────────────────────

export const rescheduleBookingBodySchema = z.object({
  bookingId,
  newStart: z.string().datetime({ message: "newStart must be ISO 8601 datetime" }),
  reason,
  // The student's own time zone, for the month the move counts in.
  timeZone: timeZone.optional(),
});

// ── bookings/setup-needed ───────────────────────────────────

export const setupNeededBodySchema = z.object({ studentId });
