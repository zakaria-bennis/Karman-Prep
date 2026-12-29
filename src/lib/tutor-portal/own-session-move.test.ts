// Moving an outside tutor's sessions: which ones go, what the database is asked, and Zoom after it, never
// before. The database's own part is own-session-move.pg.test.ts. Invented people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown, zoom: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("./zoom", () => ({ moveZoomMeeting: h.zoom }));

import { moveOwnSessions } from "./own-session-move";
import type { OwnSession } from "./own-sessions";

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
  ...more,
});
const of = (id: string, start: string) =>
  ({ id, studentId: "u-leo", start, minutes: 60 }) as OwnSession;
const asked = vi.fn();
let answer: unknown;
const has = (rows: ReturnType<typeof row>[]) => {
  h.client = memorySupabase(
    { tutor_own_sessions: rows },
    {
      rpc: {
        move_own_sessions: (args) => {
          asked(args);
          return answer;
        },
      },
    }
  ).client;
};

beforeEach(() => {
  vi.clearAllMocks();
  answer = "moved";
  h.zoom.mockResolvedValue(true);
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
      moved: 1,
    });
    expect(asked.mock.calls[0][0]).toMatchObject({ p_ids: ["b"], p_to: [at(13)] });
    expect(await moveOwnSessions(tutor, of("b", at(12)), at(13), true)).toMatchObject({ moved: 2 });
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
    answer = "clash";
    expect(await moveOwnSessions(tutor, of("a", at(5)), at(6), false)).toBe("clash");
    expect(h.zoom).not.toHaveBeenCalled();
    answer = "moved";
    expect(await moveOwnSessions(tutor, of("a", at(5)), at(6), false)).toEqual({
      moved: 1,
      zoomLate: false,
    });
    expect(h.zoom).toHaveBeenCalledWith("u-priya", LINK, { start: at(6), minutes: 60 });
    h.zoom.mockRejectedValue(new Error("down"));
    expect(await moveOwnSessions(tutor, of("a", at(5)), at(6), false)).toEqual({
      moved: 1,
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
});
