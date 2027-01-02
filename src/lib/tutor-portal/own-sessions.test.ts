// An outside tutor's own sessions: every one is read however many there are, and one nobody came to is told
// apart, whether or not its column is in the database yet. Invented people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase, type MemoryOptions } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("./links", () => ({ zoomOpenTo: () => true }));
vi.mock("./zoom-links", () => ({ personalZoomLinks: async () => new Map() }));
vi.mock("./zoom", () => ({}));

import { markOwnNoShow, ownSessions } from "./own-sessions";

const NOW = Date.UTC(2027, 0, 13, 12);
const row = (i: number, hours: number) => ({
  id: `s${String(i).padStart(5, "0")}`,
  tutor_user_id: "u-priya",
  student_user_id: "u-leo",
  starts_at: new Date(NOW + hours * 3_600_000).toISOString(),
  minutes: 60,
  join_url: null as string | null,
  status_text: null as string | null,
  status_sent_at: null as string | null,
  canceled_at: null as string | null,
  no_show_at: null as string | null,
});
const has = (rows: ReturnType<typeof row>[], over?: MemoryOptions) => {
  h.client = memorySupabase({ tutor_own_sessions: rows }, over).client;
};

describe("ownSessions", () => {
  beforeEach(() => vi.useRealTimers());

  it("reads past a thousand, so the weeks ahead are never left out", async () => {
    // thirteen weeks back to five ahead, as 35 students twice a week come to
    const rows = Array.from({ length: 1172 }, (_, i) => row(i, -90 * 24 + i * 2.5));
    has(rows);
    const got = await ownSessions("u-priya", ["u-leo"], NOW);
    expect(got).toHaveLength(1172);
    expect(got.at(-1)?.start).toBe(rows.at(-1)?.starts_at);
  });

  it("tells a missed session apart", async () => {
    has([{ ...row(1, -48), no_show_at: new Date(NOW).toISOString() }, row(2, -24)]);
    const got = await ownSessions("u-priya", ["u-leo"], NOW);
    expect(got.map((s) => s.missed)).toEqual([true, false]);
  });

  it("shows every session while the database has no such column", async () => {
    has([row(1, -48), row(2, 24)], { fails: (_t, columns) => columns === "id" });
    const got = await ownSessions("u-priya", ["u-leo"], NOW);
    expect(got.map((s) => s.missed)).toEqual([false, false]);
  });
});

describe("markOwnNoShow", () => {
  const rel = (hours: number) => row(1, (Date.now() - NOW) / 3_600_000 + hours);

  it("marks one that has begun, and takes it back", async () => {
    const it = rel(-2);
    has([it]);
    expect(await markOwnNoShow("u-priya", it.id, false)).toBe("saved");
    expect(await markOwnNoShow("u-priya", it.id, true)).toBe("saved");
  });

  it("leaves one still ahead, one reported on, and another tutor's", async () => {
    has([rel(2)]);
    expect(await markOwnNoShow("u-priya", "s00001", false)).toBe("failed");
    has([{ ...rel(-2), status_sent_at: new Date().toISOString() }]);
    expect(await markOwnNoShow("u-priya", "s00001", false)).toBe("sent");
    // one marked and sent at the same moment can still be put right
    expect(await markOwnNoShow("u-priya", "s00001", true)).toBe("saved");
    has([rel(-2)]);
    expect(await markOwnNoShow("u-other", "s00001", false)).toBe("failed");
  });
});
