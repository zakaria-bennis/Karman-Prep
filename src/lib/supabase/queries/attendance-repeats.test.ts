// Zoom may send the same join or leave twice, minutes apart. A repeat adds no time to a student's
// attendance and leaves no join open.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  row: null as null | Record<string, unknown>,
  updates: [] as Record<string, unknown>[],
}));
vi.mock("@/lib/tutor-pay/missed", () => ({ payMissed: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: m.row, error: null }),
        update: (fields: Record<string, unknown>) => {
          m.updates.push(fields);
          return { eq: async () => ({ error: null }) };
        },
      };
      return query;
    },
  }),
}));

import { recordParticipantJoin, recordParticipantLeave } from "./attendance";

const at = { bookingId: "b", studentId: "s", zoomMeetingId: "z" };
beforeEach(() => {
  m.updates = [];
});

it("ignores a join sent again after its leave", async () => {
  m.row = {
    id: "log",
    join_events: ["2026-12-01T20:00:00+00:00"],
    leave_events: ["2026-12-01T20:30:00+00:00"],
    total_duration_seconds: 1800,
  };
  await recordParticipantJoin({ ...at, joinTime: "2026-12-01T20:00:00Z" });
  expect(m.updates).toEqual([]);
  await recordParticipantJoin({ ...at, joinTime: "2026-12-01T20:40:00Z" });
  expect(m.updates).toHaveLength(1);
});

it("ignores a leave sent again after a new join", async () => {
  m.row = {
    id: "log",
    join_events: ["2026-12-01T20:00:00Z", "2026-12-01T20:40:00Z"],
    leave_events: ["2026-12-01T20:30:00Z"],
    total_duration_seconds: 1800,
  };
  await recordParticipantLeave({ ...at, leaveTime: "2026-12-01T20:30:00Z" });
  expect(m.updates).toEqual([]);
  await recordParticipantLeave({ ...at, leaveTime: "2026-12-01T21:00:00Z" });
  expect(m.updates[0]).toMatchObject({ total_duration_seconds: 1800 + 1200 });
});
