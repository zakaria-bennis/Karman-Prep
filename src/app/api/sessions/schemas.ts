// ============================================================
// Zod schemas for /api/sessions/* route bodies.
// ============================================================

import { z } from "zod";

const link = z.string().min(1).max(2000);

// POST /api/sessions/push — admin pushes a single Cohort class /
// small-group session to a cohort. Start/end are ISO 8601 datetimes;
// zoomJoinUrl is required (the route falls back to extracting the
// meeting id from the URL if zoomMeetingId is absent).
export const pushSessionBodySchema = z.object({
  cohortId: z.string().uuid(),
  sessionStart: z.string().datetime({ message: "sessionStart must be ISO 8601 datetime" }),
  sessionEnd: z.string().datetime({ message: "sessionEnd must be ISO 8601 datetime" }),
  zoomMeetingId: z.string().min(1).max(100).optional(),
  zoomJoinUrl: link,
  zoomStartUrl: link.optional(),
  timeZone: z.string().min(1).max(100).optional(),
});
