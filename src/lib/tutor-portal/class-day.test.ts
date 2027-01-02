// One class on its day, for its tutor: who was in it then, and what Zoom recorded. Invented rows only.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown, leads: true }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("./access", () => ({ leadsClass: async () => m.leads }));

import type { TutorCaller } from "./access";
import { classDay, type ClassDaySheet } from "./class-day";

const NOW = Date.parse("2027-01-05T23:00:00Z");
const at = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString();
const me = { userId: "tutor-1", role: "tutor" } as TutorCaller;
const [START, END] = [at(-5), at(-4)];
const user = (id: string) => ({ id, first_name: id, last_name: "Test" });
const visit = (id: number, user_id: string, what: string, hours: number) => ({
  ...{ id, session_id: "k", event_id: null, who: "person", user_id, what, at: at(hours) },
});
let tables: Record<string, Record<string, unknown>[]>;
beforeEach(() => {
  m.leads = true;
  tables = {
    sessions: [
      {
        ...{ id: "k", cohort_id: "c", tutor_id: "tutor-1", status: "completed", held_at: at(-2) },
        ...{ scheduled_start: START, scheduled_end: END },
      },
    ],
    cohort_members: [
      { cohort_id: "c", user_id: "Ana", left_at: at(-1), joined_at: at(-900) },
      { cohort_id: "c", user_id: "Ben", left_at: null, joined_at: at(-900) },
      { cohort_id: "c", user_id: "Cleo", left_at: null, joined_at: at(-900) },
      { cohort_id: "c", user_id: "Late", left_at: null, joined_at: at(-3) },
    ],
    class_attendance: [
      { session_id: "k", student_user_id: "Ana", present: true },
      { session_id: "k", student_user_id: "Ben", present: false },
    ],
    users: ["Ana", "Ben", "Cleo", "Late"].map(user),
    room_visits: [
      visit(1, "tutor-1", "in", -5),
      visit(2, "tutor-1", "out", -4),
      visit(3, "Ana", "in", -4.9),
      visit(4, "Ana", "out", -4),
    ],
    room_outcomes: [
      { id: "o", session_id: "k", student_user_id: "Cleo", outcome: "unclear", settled_at: null },
    ],
  };
  m.client = memorySupabase(tables).client;
});
const open = async (now = NOW) => (await classDay(me, "k", now)) as ClassDaySheet;

it("says who was in it on its day, when they were there, and whom an admin is checking on", async () => {
  const day = await open();
  expect(day).toMatchObject({ stand: "held", tutor: { from: START, to: END } });
  expect(day.members).toMatchObject([
    { name: "Ana Test", here: true, came: { from: at(-4.9), to: END }, asking: false },
    { name: "Ben Test", here: false, came: null, absent: 1 },
    { name: "Cleo Test", here: null, asking: true },
  ]);
});

it("says where a class nobody found held stands, and nothing of one not over", async () => {
  Object.assign(tables.sessions[0], { held_at: null });
  tables.class_attendance.length = 0;
  Object.assign(tables.room_outcomes[0], { student_user_id: null });
  expect((await open()).stand).toBe("checking");
  Object.assign(tables.room_outcomes[0], { outcome: "not_held", settled_at: at(-1) });
  expect((await open()).stand).toBe("not_held");
  expect(await open(NOW - 4.5 * 3_600_000)).toMatchObject({ stand: null, tutor: null });
});

it("opens to the class's tutor now only", async () => {
  m.leads = false;
  expect(await classDay(me, "k", NOW)).toBe("This class isn't one of yours.");
});
