// Transcripts are read once, only when switched on, and each note lands on its own student.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const m = vi.hoisted(() => ({ keep: vi.fn(async () => {}), on: true }));
vi.mock("@/lib/ai/switches", () => ({ sessionsRead: async () => m.on }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
vi.mock("./store", () => ({ keepNotes: m.keep }));
import { readWaiting } from "./read-session";

type T = Record<string, unknown> & { id: string };
let transcripts: T[] = [];
const people = [
  { id: "tutor", first_name: "Dana", last_name: "Reyes" },
  { id: "u1", first_name: "Maya", last_name: "Chen" },
  { id: "u2", first_name: "Leo", last_name: "Park" },
];
/** Just enough of each table. A claim is refused once `read_claimed_at` is set, as the real filter does. */
const db = {
  from: (table: string) => {
    let change: T | null = null;
    const is: [string, unknown][] = [];
    const run = () => {
      if (table === "users") return people;
      if (table === "cohort_members") return [{ user_id: "u1" }, { user_id: "u2" }];
      if (table === "class_attendance") return [{ student_user_id: "u2" }];
      const free = !change || "read_claimed_at" in change;
      const found = transcripts.filter(
        (t) =>
          is.every(([k, v]) => t[k] === v) &&
          (!free || (t.read_at === null && t.read_claimed_at === null))
      );
      if (change) for (const t of found) Object.assign(t, change);
      return found.map((t) => ({ ...t }));
    };
    const q: Record<string, unknown> = {};
    for (const k of ["is", "lt", "gte", "or", "order", "limit", "in", "select"]) q[k] = () => q;
    q.eq = (k: string, v: unknown) => (table === "session_transcripts" && is.push([k, v]), q);
    q.update = (to: T) => ((change = to), q);
    q.then = (done: (r: unknown) => unknown) =>
      Promise.resolve({ data: run(), error: null }).then(done);
    return q;
  },
} as unknown as SupabaseClient;
const row = (over: Partial<T>): T => ({
  id: "t1",
  body: "Dana Reyes: What is r, Maya?\nMaya Chen: 12, the diameter.",
  tutor_user_id: "tutor",
  student_user_id: "u1",
  cohort_id: null,
  session_id: null,
  read_tries: 0,
  read_at: null,
  read_claimed_at: null,
  ...over,
});
const mix = {
  who: "S1",
  skill: "m-circle-equations",
  kind: "mix-up" as const,
  note: "uses the diameter where the radius is needed",
};
const ask = vi.fn(async (_: string) => ({ notes: [mix] }) as { notes: (typeof mix)[] } | null);

beforeEach(() => {
  m.on = true;
  vi.stubEnv("ANTHROPIC_API_KEY", "k");
  transcripts = [row({})];
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("reading what waits", () => {
  it("reads nothing until it is switched on", async () => {
    m.on = false;
    expect(await readWaiting({ db, ask })).toBe(0);
    expect(ask).not.toHaveBeenCalled();
  });

  it("reads each once, with no names in it, and keeps the student's note", async () => {
    expect(await readWaiting({ db, ask })).toBe(1);
    expect(ask).toHaveBeenCalledWith("Tutor: What is r, S1?\nS1: 12, the diameter.");
    expect(m.keep).toHaveBeenCalledWith(
      "u1",
      "session",
      "t1",
      [expect.objectContaining({ skillId: mix.skill, note: mix.note })],
      db
    );
    expect(await readWaiting({ db, ask })).toBe(0);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("does not read one twice when two jobs start together", async () => {
    await Promise.all([readWaiting({ db, ask }), readWaiting({ db, ask })]);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("leaves whoever missed the class out of what was taught", async () => {
    transcripts = [row({ student_user_id: null, cohort_id: "c", session_id: "s" })];
    ask.mockResolvedValueOnce({
      notes: [{ ...mix, who: "all", kind: "taught" as never, note: "completing the square" }],
    });
    await readWaiting({ db, ask });
    expect(m.keep.mock.calls.map((c) => (c as unknown[]).slice(0, 2))).toEqual([["u1", "class"]]);
  });

  it("leaves one that got no answer to be read again", async () => {
    ask.mockResolvedValueOnce(null);
    expect(await readWaiting({ db, ask })).toBe(0);
    expect(transcripts[0].read_at).toBeNull();
    expect(transcripts[0].read_tries).toBe(1);
  });
});
