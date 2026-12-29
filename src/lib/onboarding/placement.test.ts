import { beforeEach, expect, it, vi } from "vitest";

/** A Private student's tutor, picked at the end of onboarding. */
type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  users: [] as Row[],
  tutor_assignments: [] as Row[],
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: "users" | "tutor_assignments") => {
      let rows = db[table];
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => ((rows = rows.filter((r) => r[c] === v)), q),
        is: (c: string) => ((rows = rows.filter((r) => r[c] == null)), q),
        not: (c: string) => ((rows = rows.filter((r) => r[c] != null)), q),
        insert: async (row: Row) => (db[table].push(row), { error: null }),
        then: (done: (v: unknown) => unknown) => done({ data: rows, error: null }),
      };
      return q;
    },
  }),
}));

import { assignTutorOneToOne } from "./placement";

const tutor = (id: string, over: Row = {}): Row => ({
  id,
  role: "tutor",
  available_days: null,
  available_times: null,
  cal_connected_at: "2026-12-01T00:00:00Z",
  cal_event_type_id: 7,
  ...over,
});

beforeEach(() => {
  db.users = [];
  db.tutor_assignments = [];
});

it("only a tutor who can be booked is given a student, however free another one is", async () => {
  db.users = [
    tutor("never-connected", { cal_connected_at: null, cal_event_type_id: null }),
    tutor("no-event", { cal_event_type_id: null }),
    tutor("ready"),
  ];
  db.tutor_assignments = [{ tutor_user_id: "ready", ended_at: null }];
  expect(await assignTutorOneToOne({ studentUuid: "s1" })).toMatchObject({ tutorUuid: "ready" });
  expect(db.tutor_assignments).toContainEqual({ tutor_user_id: "ready", student_user_id: "s1" });
});

it("with none ready, nobody is assigned: the founder is told and pairs them by hand", async () => {
  db.users = [tutor("no-event", { cal_event_type_id: null })];
  expect(await assignTutorOneToOne({ studentUuid: "s1" })).toBeNull();
  expect(db.tutor_assignments).toEqual([]);
});
