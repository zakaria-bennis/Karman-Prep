import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  row: null as null | Record<string, unknown>,
  past: undefined as unknown,
  saved: [] as unknown[],
  prefs: vi.fn(async (): Promise<{ ok: boolean; error?: string }> => ({ ok: true })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/portal/own-student", () => ({ mergePrefs: db.prefs }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: table === "users" ? db.row : { past: db.past },
            error: null,
          }),
        }),
      }),
      update: (values: unknown) => ({
        eq: async () => (db.saved.push(values), { error: null }),
      }),
    }),
  }),
}));
import { followZone } from "./follow-zone";

const NOW = new Date("2027-01-09T18:00:00Z");
beforeEach(() => {
  db.row = { id: "u1", role: "student", time_zone: "America/Chicago" };
  db.past = undefined;
  db.saved = [];
  db.prefs.mockClear();
});

it("follows a student on a trip, and remembers where they were until then", async () => {
  expect(await followZone("s", "America/New_York", NOW)).toBe("America/New_York");
  expect(db.saved).toEqual([{ time_zone: "America/New_York" }]);
  expect(db.prefs).toHaveBeenCalledWith("u1", {
    pastZones: [{ zone: "America/Chicago", until: NOW.toISOString() }],
  });
});

it("writes nothing when it is the one kept", async () => {
  await followZone("s", "America/Chicago", NOW);
  expect(db.saved).toEqual([]);
  expect(db.prefs).not.toHaveBeenCalled();
});

it("keeps a parent's, with no days of practice to remember", async () => {
  db.row = { id: "p1", role: "parent", time_zone: "America/Chicago" };
  await followZone("p", "Europe/Paris", NOW);
  expect(db.saved).toEqual([{ time_zone: "Europe/Paris" }]);
  expect(db.prefs).not.toHaveBeenCalled();
});

it.each(["Mars/Base", "UTC", "Etc/UTC", "", "x".repeat(80)])(
  "never keeps %j, which is no place someone lives",
  async (said) => {
    expect(await followZone("s", said, NOW)).toBeNull();
    expect(db.saved).toEqual([]);
  }
);

it("leaves the zone as it was when the days before could not be kept, so no streak breaks", async () => {
  db.prefs.mockResolvedValueOnce({ ok: false, error: "down" });
  await expect(followZone("s", "America/New_York", NOW)).rejects.toThrow();
  expect(db.saved).toEqual([]);
});
