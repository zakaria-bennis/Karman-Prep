// Adding and moving an outside tutor's sessions: which ones go, what the database is asked, and Zoom after it, never
// before. The database's own part is own-session-times.pg.test.ts. Invented people.
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown, zoom: vi.fn(), made: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("./links", () => ({ zoomOpenTo: () => true }));
vi.mock("./zoom-links", () => ({ personalZoomLinks: async () => new Map() }));
vi.mock("./zoom", () => ({ moveZoomMeeting: h.zoom, zoomMeeting: h.made }));

import { cancelOwnSessions, moveClash, moveOwnSessions } from "./own-session-move";
import { addOwnSessions, type OwnSession } from "./own-sessions";

const tutor = { userId: "u-priya", zone: "UTC" };
const at = (day: number, hour = 18) => new Date(Date.UTC(2027, 0, day, hour)).toISOString();
const row = (id: string, starts_at: string, more = {}) => ({
  id,
  tutor_user_id: "u-priya",
  student_user_id: "u-leo",
  starts_at,
  minutes: 60,
  join_url: null as string | null,
  canceled_at: null as string | null,
  status_sent_at: null as string | null,
  ...more,
});
const of = (id: string, start: string) =>
  ({ id, studentId: "u-leo", start, minutes: 60 }) as OwnSession;
const asked = vi.fn();
let answer: unknown;
const clash = { on: at(6), start: at(6), end: at(6, 19), student: "u-mia" };
const has = (rows: ReturnType<typeof row>[]) => {
  h.client = memorySupabase(
    { tutor_own_sessions: rows },
    {
      rpc: {
        move_own_sessions: (args) => {
          asked(args);
          return answer;
        },
        own_session_clash: (args) => {
          asked(args);
          return clash;
        },
        add_own_sessions: (args) => {
          asked(args);
          return answer;
        },
      },
    }
  ).client;
};

beforeEach(() => {
  vi.clearAllMocks();
  answer = { done: "moved" };
  h.zoom.mockResolvedValue(true);
});

describe("canceling", () => {
  const weeks = () => [
    row("before", at(5)),
    row("a", at(12)),
    row("b", at(19)),
    row("sent", at(26), { status_sent_at: at(26, 20) }),
    row("other day", at(20)),
    row("longer", at(26), { minutes: 90 }),
    row("mia", at(26), { student_user_id: "u-mia" }),
  ];

  it("takes off one alone, or it and the same session in the weeks after, at one moment", async () => {
    const all = weeks();
    has(all);
    expect(await cancelOwnSessions(tutor, of("a", at(12)), false, 1)).toEqual(["a"]);
    has(all.map((r) => ({ ...r, canceled_at: null })));
    expect(await cancelOwnSessions(tutor, of("a", at(12)), true, 2)).toEqual(["a", "b"]);
  });

  it("answers none when it is not this tutor's", async () => {
    has(weeks());
    const theirs = { ...tutor, userId: "u-omar" };
    expect(await cancelOwnSessions(theirs, of("a", at(12)), true, 2)).toBe("changed");
  });

  it("cancels nothing when they are not as many as the tutor was shown", async () => {
    const all = weeks();
    has(all);
    expect(await cancelOwnSessions(tutor, of("a", at(12)), true, 3)).toBe("changed");
    const { data } = await (h.client as SupabaseClient).from("tutor_own_sessions").select("*");
    expect(data!.every((r) => r.canceled_at === null)).toBe(true);
  });
});

describe("moving", () => {
  const LINK = "https://zoom.us/j/12345678901?pwd=x";

  it("moves one alone, or it and the weeks after, and nothing else", async () => {
    has([
      row("a", at(5)),
      row("b", at(12)),
      row("gone", at(19), { canceled_at: at(1) }),
      row("c", at(26)),
      row("friday", at(15)),
      row("mia", at(12), { student_user_id: "u-mia" }),
      row("other tutor", at(12), { tutor_user_id: "u-sam" }),
    ]);
    expect(await moveOwnSessions(tutor, of("b", at(12)), at(13), false)).toMatchObject({
      ids: ["b"],
    });
    expect(asked.mock.calls[0][0]).toMatchObject({ p_ids: ["b"], p_to: [at(13)] });
    expect(await moveOwnSessions(tutor, of("b", at(12)), at(13), true)).toMatchObject({
      ids: ["b", "c"],
    });
    expect(asked.mock.calls[1][0]).toMatchObject({
      p_tutor: "u-priya",
      p_student: "u-leo",
      p_ids: ["b", "c"],
      p_from: [at(12), at(26)],
      p_to: [at(13), at(27)],
    });
  });

  it("tells Zoom only once the session has moved, and says when Zoom didn't take it", async () => {
    has([row("a", at(5), { join_url: LINK })]);
    answer = { done: "clash", ...clash };
    expect(await moveOwnSessions(tutor, of("a", at(5)), at(6), false)).toMatchObject({ clash });
    expect(h.zoom).not.toHaveBeenCalled();
    answer = { done: "moved" };
    expect(await moveOwnSessions(tutor, of("a", at(5)), at(6), false)).toEqual({
      ids: ["a"],
      zoomLate: false,
    });
    expect(h.zoom).toHaveBeenCalledWith("u-priya", LINK, { start: at(6), minutes: 60 });
    h.zoom.mockRejectedValue(new Error("down"));
    expect(await moveOwnSessions(tutor, of("a", at(5)), at(6), false)).toEqual({
      ids: ["a"],
      zoomLate: true,
    });
  });

  it("leaves the one meeting of a weekly row, and a personal link, alone", async () => {
    has([row("a", at(5), { join_url: LINK }), row("b", at(12), { join_url: LINK })]);
    await moveOwnSessions(tutor, of("a", at(5)), at(6), false);
    has([row("a", at(5))]);
    await moveOwnSessions(tutor, of("a", at(5)), at(6), false);
    expect(h.zoom).not.toHaveBeenCalled();
  });

  it("asks beforehand with the same times, and leaves the moving ones out", async () => {
    has([row("a", at(5)), row("b", at(12))]);
    expect(await moveClash(tutor, of("a", at(5)), at(6), true)).toEqual(clash);
    expect(asked.mock.calls[0][0]).toEqual({
      p_tutor: "u-priya",
      p_starts: [at(6), at(13)],
      p_minutes: [60, 60],
      p_except: ["a", "b"],
    });
  });
});

describe("adding", () => {
  const priya = { ...tutor, name: "Priya Shah" };
  const add = (weeks: number) =>
    addOwnSessions(priya, "u-leo", { start: at(5), minutes: 60 }, weeks);

  it("makes the Zoom meeting only once the sessions are set, and gives each its link", async () => {
    const rows = [row("n1", at(5)), row("n2", at(12))];
    has(rows);
    answer = { done: "added", ids: ["n1", "n2"] };
    h.made.mockResolvedValue({ join: "https://zoom.us/j/1" });
    expect(await add(2)).toBe(2);
    expect(asked.mock.calls[0][0]).toMatchObject({ p_starts: [at(5), at(12)], p_minutes: 60 });
    expect(h.made).toHaveBeenCalledWith("u-priya", expect.objectContaining({ weekly: true }));
    const { data } = await (h.client as SupabaseClient)
      .from("tutor_own_sessions")
      .select("join_url");
    expect(data?.map((r) => r.join_url)).toEqual(["https://zoom.us/j/1", "https://zoom.us/j/1"]);
  });

  it("keeps the hour that was picked when the clocks skip it on the first day", async () => {
    has([]);
    answer = { done: "added", ids: ["a", "b"] };
    const night = { start: "2027-03-14T08:30:00.000Z", minutes: 60, picked: "02:30" };
    await addOwnSessions({ ...tutor, name: "Priya", zone: "America/Chicago" }, "u-leo", night, 2);
    expect(asked.mock.lastCall![0].p_starts).toEqual([night.start, "2027-03-21T07:30:00.000Z"]);
  });

  it("makes no meeting for a time that is taken", async () => {
    has([]);
    answer = { done: "clash", ...clash };
    expect(await add(2)).toMatchObject({ clash });
    expect(h.made).not.toHaveBeenCalled();
  });
});
