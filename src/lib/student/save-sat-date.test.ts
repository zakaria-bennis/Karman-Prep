// keepTestDate: the student_test_dates side of the one writer of the date. It keeps one live row per
// account (until part D's My SAT), keeps removed rows as history, names who really acted, and never
// throws. saveSatDate hands it the account its own update matched, with no second read.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => fakeDb() }));
vi.mock("@/lib/checkout/package-rules", () => ({ endKeptPlans: async () => [] }));
vi.mock("@/lib/onboarding/sat-date-check", () => ({ savedTestDateProblem: async () => null }));

import { keepTestDate, saveSatDate } from "./save-sat-date";

type Row = {
  id: string;
  user_id: string;
  test_date: string;
  source: string;
  added_by: string | null;
  removed_by: string | null;
  removed_at: string | null;
};

const USER = "00000000-0000-4000-8000-000000000001";
const m = {
  rows: [] as Row[],
  fail: null as null | "read" | "insert" | "update",
  dup: false,
  /** every call on the users table, by kind */
  users: [] as string[],
  /** user_a's users.sat_test_date */
  saved: null as string | null,
  /** Every table read or written. */
  tables: new Set<string>(),
};

/** Just the calls saveSatDate and keepTestDate make, on an in-memory users row and
 *  student_test_dates. Only the Clerk id user_a has an account. */
function fakeDb() {
  return {
    from(table: string) {
      m.tables.add(table);
      if (table === "users")
        return {
          update: (patch: { sat_test_date?: string | null }) => {
            m.users.push("update");
            if ("sat_test_date" in patch) m.saved = patch.sat_test_date ?? null;
            return {
              eq: (_k: string, clerk: string) => ({
                select: async () => ({
                  data: clerk === "user_a" ? [{ id: USER }] : [],
                  error: null,
                }),
              }),
            };
          },
          select: () => {
            m.users.push("select");
            return {
              eq: (_k: string, clerk: string) => ({
                maybeSingle: async () => ({
                  data: clerk === "user_a" ? { id: USER, sat_test_date: m.saved } : null,
                  error: null,
                }),
              }),
            };
          },
        };
      return {
        select: () => ({
          eq: (_k: string, user: string) => ({
            is: async () =>
              m.fail === "read"
                ? { data: null, error: { message: "down" } }
                : {
                    data: m.rows.filter((r) => r.user_id === user && r.removed_at === null),
                    error: null,
                  },
          }),
        }),
        update: (patch: Partial<Row>) => ({
          in: async (_k: string, ids: string[]) => {
            if (m.fail === "update") return { error: { message: "down" } };
            for (const r of m.rows) if (ids.includes(r.id)) Object.assign(r, patch);
            return { error: null };
          },
        }),
        insert: async (row: Omit<Row, "id" | "removed_by" | "removed_at">) => {
          if (m.fail === "insert") return { error: { message: "down", code: "XX000" } };
          if (m.dup) return { error: { message: "duplicate", code: "23505" } };
          m.rows.push({ id: `r${m.rows.length + 1}`, removed_by: null, removed_at: null, ...row });
          return { error: null };
        },
      };
    },
  } as never;
}
// the record of the moves has its own test (sat-date-moves.test.ts)
vi.mock("@/lib/plans/sat-date-moves", () => ({ recordSatDateMove: vi.fn(async () => true) }));

const live = () => m.rows.filter((r) => r.removed_at === null).map((r) => r.test_date);
let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  m.tables = new Set();
  m.rows = [];
  m.fail = null;
  m.dup = false;
  m.users = [];
  m.saved = null;
  vi.restoreAllMocks();
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("keepTestDate", () => {
  it("adds the saved date, with who saved it and from where", async () => {
    await keepTestDate(fakeDb(), USER, "2027-03-06", "student");
    expect(m.rows).toEqual([
      expect.objectContaining({
        user_id: USER,
        test_date: "2027-03-06",
        source: "student",
        added_by: USER,
        removed_at: null,
      }),
    ]);
    expect(errors).not.toHaveBeenCalled();
  });

  it("replaces the date: the old row stays as history, marked removed by the student", async () => {
    await keepTestDate(fakeDb(), USER, "2027-03-06", "onboarding");
    await keepTestDate(fakeDb(), USER, "2027-05-01", "student");
    expect(live()).toEqual(["2027-05-01"]);
    expect(m.rows[0]).toEqual(
      expect.objectContaining({ test_date: "2027-03-06", removed_by: USER })
    );
    expect(m.rows[0].removed_at).not.toBeNull();
  });

  it("adds nothing twice when the same date is saved again", async () => {
    await keepTestDate(fakeDb(), USER, "2027-03-06", "student");
    await keepTestDate(fakeDb(), USER, "2027-03-06", "reserve");
    expect(m.rows).toHaveLength(1);
  });

  it("clearing the date leaves no live row", async () => {
    await keepTestDate(fakeDb(), USER, "2027-03-06", "student");
    await keepTestDate(fakeDb(), USER, null, "student");
    expect(live()).toEqual([]);
    expect(m.rows).toHaveLength(1);
  });

  it("treats a racing save that already added the date as done", async () => {
    m.dup = true;
    await keepTestDate(fakeDb(), USER, "2027-03-06", "student");
    expect(errors).not.toHaveBeenCalled();
  });

  it.each(["read", "insert", "update"] as const)(
    "never throws when the %s fails, and says so in the log",
    async (fail) => {
      m.rows = [
        {
          id: "r1",
          user_id: USER,
          test_date: "2027-03-06",
          source: "legacy",
          added_by: null,
          removed_by: null,
          removed_at: null,
        },
      ];
      m.fail = fail;
      await expect(keepTestDate(fakeDb(), USER, "2027-05-01", "student")).resolves.toBeUndefined();
      expect(errors).toHaveBeenCalledWith("[sat-date] student_test_dates not updated:", "down");
    }
  );

  it("the cohort's date set at a claim names nobody: the student did not choose it", async () => {
    await keepTestDate(fakeDb(), USER, "2027-03-06", "student");
    await keepTestDate(fakeDb(), USER, "2027-05-01", "reserve");
    expect(m.rows).toEqual([
      expect.objectContaining({ test_date: "2027-03-06", added_by: USER, removed_by: null }),
      expect.objectContaining({ test_date: "2027-05-01", source: "reserve", added_by: null }),
    ]);
    expect(m.rows[0].removed_at).not.toBeNull();
  });

  it("never throws when the save matched no account", async () => {
    await keepTestDate(fakeDb(), null, "2027-03-06", "student");
    expect(m.rows).toEqual([]);
    expect(errors).toHaveBeenCalledTimes(1);
  });
});

describe("saveSatDate", () => {
  it("reads the dates held once, then keeps the date for the account its own update matched", async () => {
    const r = await saveSatDate("user_a", {
      testType: "sat",
      testDate: "2027-03-06",
      source: "onboarding",
    });
    expect(r).toEqual({ ok: true, ended: [] });
    expect(m.users).toEqual(["select", "update"]);
    expect(m.rows).toEqual([
      expect.objectContaining({ user_id: USER, source: "onboarding", added_by: USER }),
    ]);
  });

  it("an update that matched no account still saves nothing to the table, and says so", async () => {
    const r = await saveSatDate("user_unknown", {
      testType: "sat",
      testDate: "2027-03-06",
      source: "student",
    });
    expect(r).toEqual({ ok: true, ended: [] });
    expect(m.rows).toEqual([]);
    expect(errors).toHaveBeenCalledWith("[sat-date] student_test_dates not updated:", "no account");
  });

  describe("one date from a form adds to the dates the student holds", () => {
    const holds = (...days: string[]) => {
      m.rows = days.map((d, i) => ({
        id: `h${i}`,
        user_id: USER,
        test_date: d,
        source: "student",
        added_by: USER,
        removed_by: null,
        removed_at: null,
      }));
      m.saved = [...days].sort()[0] ?? null;
    };

    it.each(["onboarding", "student", "reserve"] as const)(
      "%s: a later date joins the list and the nearest stays next",
      async (source) => {
        holds("2027-03-13");
        const r = await saveSatDate("user_a", { testType: "sat", testDate: "2027-06-05", source });
        expect(r.ok).toBe(true);
        expect(live().sort()).toEqual(["2027-03-13", "2027-06-05"]);
        expect(m.saved).toBe("2027-03-13");
      }
    );

    it("an earlier date joins the list and becomes next", async () => {
      holds("2027-06-05");
      await saveSatDate("user_a", { testType: "sat", testDate: "2027-03-13", source: "student" });
      expect(live().sort()).toEqual(["2027-03-13", "2027-06-05"]);
      expect(m.saved).toBe("2027-03-13");
    });

    it("(i) a PSAT date replaces the list, as before", async () => {
      holds("2027-03-13", "2027-06-05");
      await saveSatDate("user_a", {
        testType: "psat",
        testDate: "2027-10-14",
        source: "onboarding",
      });
      expect(live()).toEqual(["2027-10-14"]);
    });

    it("(h) an add-only save removes no date, even one it was not given (a save at the same moment)", async () => {
      holds("2027-03-13", "2027-08-28");
      await keepTestDate(
        fakeDb(),
        USER,
        "2027-03-13",
        "student",
        ["2027-03-13", "2027-06-05"],
        true
      );
      expect(live().sort()).toEqual(["2027-03-13", "2027-06-05", "2027-08-28"]);
    });

    it("only 'not sure yet' clears the list", async () => {
      holds("2027-03-13", "2027-06-05");
      await saveSatDate("user_a", { testType: "sat", testDate: null, source: "onboarding" });
      expect(live()).toEqual([]);
      expect(m.saved).toBeNull();
    });
  });

  // founder, 2026-12-17: a package's hours never end because an SAT date passed or moved
  it("replacing a passed date, or a PSAT save, never touches a package", async () => {
    m.saved = "2026-12-05";
    await saveSatDate("user_a", { testType: "sat", testDate: "2027-03-13", source: "student" });
    await saveSatDate("user_a", { testType: "psat", testDate: "2027-10-14", source: "onboarding" });
    expect([...m.tables].sort()).toEqual(["student_test_dates", "users"]);
  });
});
