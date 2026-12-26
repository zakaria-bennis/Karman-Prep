// Saving a place: only a real lesson, only for the student who is signed in, never while someone else looks
// at their portal; parts add up and a finished lesson stays finished.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  user: "clerk_1" as string | null,
  looking: false,
  rows: new Map<string, Record<string, unknown>>(),
  finished: vi.fn(async () => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: h.user }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({ clerkId: id, isImpersonating: h.looking }),
}));
vi.mock("@/lib/study-plan/finish", () => ({ finishPlanTask: h.finished }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: (table: string) => {
      const eq: Record<string, unknown> = {};
      const read = {
        select: () => read,
        eq: (k: string, v: unknown) => ((eq[k] = v), read),
        maybeSingle: async () => ({
          data:
            table === "users"
              ? { id: "user_1" }
              : (h.rows.get(`${eq.user_id} ${eq.lesson_id}`) ?? null),
          error: null,
        }),
        upsert: async (row: Record<string, unknown>) => {
          h.rows.set(`${row.user_id} ${row.lesson_id}`, row);
          return { error: null };
        },
      };
      return read;
    },
  }),
}));

import { saveLessonAction } from "./progress-actions";

const place = (over: object = {}) => ({
  lesson: "grammar-1",
  place: "g1-two:1",
  parts: [] as string[],
  done: false,
  ...over,
});
const kept = (lesson: string) => h.rows.get(`user_1 ${lesson}`);

beforeEach(() => {
  h.user = "clerk_1";
  h.looking = false;
  h.rows.clear();
  h.finished.mockClear();
});

describe("saveLessonAction", () => {
  it("keeps the place, adds the parts up, and never takes a finish back", async () => {
    expect(await saveLessonAction(place({ parts: ["g1-two"] }))).toEqual({ ok: true });
    await saveLessonAction(place({ parts: ["g1-same"], place: null, done: true }));
    await saveLessonAction(place({ parts: [], place: "g1-two:0" }));
    const row = kept("grammar-1")!;
    expect(row.parts).toEqual(["g1-two", "g1-same"]);
    expect(row.done_at).toBeTruthy();
    expect(row.place).toBe("g1-two:0");
  });

  it("ticks a finished skill's lesson off today's plan, and nothing for a grammar lesson", async () => {
    await saveLessonAction(place({ done: true, place: null }));
    await saveLessonAction(place({ lesson: "m-circles", place: "m-circles-slice:0" }));
    expect(h.finished).not.toHaveBeenCalled();
    await saveLessonAction(place({ lesson: "m-circles", place: null, done: true }));
    expect(h.finished).toHaveBeenCalledTimes(1);
  });

  it("turns away what is not a lesson, not a place, or not signed in", async () => {
    expect((await saveLessonAction(place({ lesson: "m-nothing" }))).ok).toBe(false);
    expect((await saveLessonAction(place({ place: "somewhere" }))).ok).toBe(false);
    expect((await saveLessonAction(place({ parts: ["<b>"] }))).ok).toBe(false);
    expect((await saveLessonAction({ ...place(), user: "user_2" })).ok).toBe(false);
    h.user = null;
    expect((await saveLessonAction(place())).ok).toBe(false);
    expect(h.rows.size).toBe(0);
  });

  it("writes nothing while a parent or an admin is looking", async () => {
    h.looking = true;
    expect(await saveLessonAction(place())).toEqual({ ok: true });
    expect(h.rows.size).toBe(0);
  });
});
