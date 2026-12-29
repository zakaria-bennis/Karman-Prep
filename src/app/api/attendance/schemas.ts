// ============================================================
// Zod schemas for /api/attendance/* route bodies.
// ============================================================

import { z } from "zod";

// POST /api/attendance/override — tutor/admin manually flips a
// student's attendance for a booking. `reason` is a hard
// requirement; we want an audit trail on every override.
export const attendanceOverrideBodySchema = z.object({
  bookingId: z.string().uuid(),
  studentClerkId: z.string().min(1).max(200),
  overrideValue: z.boolean(),
  reason: z.string().min(1).max(1000),
});
