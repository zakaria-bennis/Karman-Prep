// Saved results (review, 2026-12-17): the roster reads them in one request and never runs the
// check; old, stale or older-rule results show nothing; "Not an issue" works per person on them;
// opening a student makes the result again only when something changed; a failed check saves
// nothing. In memory, with invented people only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { client, DAY, iso, NOW, SOFIA, tables, viewer, type Row } from "@/test/integrity-fixture";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));

import { loadDishonesty, refresh, rosterFlags, RULE_VERSION } from "./saved";

const use = (rows: Record<string, Row[]>, failAt = -1) => {
  const c = client(rows, failAt);
  m.client = c.db;
  return c;
};
const saved = (id: string, over: Row = {}): Row => ({
  student_id: id,
  flagged: true,
  evidence: [],
  latest_at: iso(NOW - 2 * DAY),
  newest_seen: iso(NOW - DAY),
  rule_version: RULE_VERSION,
  computed_at: iso(NOW - DAY),
  checked_at: iso(NOW - DAY),
  ...over,
});
const open = () => loadDishonesty(SOFIA, { classmates: false, viewer, nowMs: NOW });
const other = { userId: "u-other", admin: true };

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("the roster", () => {
  it("reads saved results only, in one request, in the roster's order", async () => {
    const rows = tables();
    rows.integrity_results = [
      saved("a"),
      saved("b", { flagged: false, latest_at: null }),
      saved("c"),
    ];
    const c = use(rows);
    expect(await rosterFlags(["c", "a", "b", "z"], viewer, NOW)).toEqual(["c", "a"]);
    expect(c.seen).toEqual(["integrity_results"]);
  });

  it("shows nothing from older rules, an old result, or old evidence", async () => {
    const rows = tables();
    rows.integrity_results = [
      saved("older-rules", { rule_version: RULE_VERSION - 1 }),
      saved("old", { computed_at: iso(NOW - 31 * DAY) }),
      saved("stale", { latest_at: iso(NOW - 31 * DAY) }),
      saved("ok"),
    ];
    use(rows);
    expect(await rosterFlags(["older-rules", "old", "stale", "ok"], viewer, NOW)).toEqual(["ok"]);
  });

  it("hides it only for the person who said Not an issue, until newer evidence", async () => {
    const rows = tables();
    rows.integrity_results = [saved("a")];
    rows.integrity_dismissals = [
      { student_id: "a", through: iso(NOW - 2 * DAY), dismissed_by: viewer.userId },
    ];
    use(rows);
    expect(await rosterFlags(["a"], viewer, NOW)).toEqual([]);
    expect(await rosterFlags(["a"], other, NOW)).toEqual(["a"]);
    rows.integrity_results = [saved("a", { latest_at: iso(NOW - DAY) })];
    expect(await rosterFlags(["a"], viewer, NOW)).toEqual(["a"]);
  });

  it("marks no one when the read fails", async () => {
    const rows = tables();
    rows.integrity_results = [saved("a")];
    use(rows, 0);
    expect(await rosterFlags(["a"], viewer, NOW)).toEqual([]);
  });
});

describe("opening a student", () => {
  it("makes and saves the whole result when none is saved", async () => {
    const rows = tables();
    use(rows);
    expect(await open()).not.toBeNull();
    expect(rows.integrity_results).toHaveLength(1);
    const row = rows.integrity_results[0];
    expect(row).toMatchObject({
      student_id: SOFIA,
      flagged: true,
      rule_version: RULE_VERSION,
      // the newest answer in the sample: the eleventh after time off the page
      newest_seen: iso(NOW - DAY + 10 * 90_000),
    });
    const evidence = row.evidence as { kind: string; questions: string[] }[];
    expect(evidence.length).toBeGreaterThan(0);
    expect(evidence.map((e) => e.kind)).not.toContain("classmate");
    // the roster then marks her from the saved row
    expect(await rosterFlags([SOFIA], viewer, NOW)).toEqual([SOFIA]);
  });

  it("does not check again when the saved result is fresh, clear and nothing came in", async () => {
    const rows = tables();
    rows.integrity_results = [
      saved(SOFIA, {
        flagged: false,
        latest_at: null,
        newest_seen: iso(NOW - DAY / 2),
        computed_at: iso(NOW - 3_600_000),
      }),
    ];
    const c = use(rows);
    expect(await open()).toBeNull();
    // the saved row and the three newest-answer reads, and nothing else
    expect(c.seen).toHaveLength(4);
  });

  it("checks again when answers came in since, or the rules changed", async () => {
    for (const over of [{ newest_seen: iso(NOW - 30 * DAY) }, { rule_version: RULE_VERSION - 1 }]) {
      const rows = tables();
      rows.integrity_results = [
        saved(SOFIA, {
          flagged: false,
          latest_at: null,
          computed_at: iso(NOW - 3_600_000),
          newest_seen: iso(NOW),
          ...over,
        }),
      ];
      use(rows);
      expect(await open()).not.toBeNull();
      expect(rows.integrity_results[0]).toMatchObject({
        flagged: true,
        rule_version: RULE_VERSION,
      });
    }
  });

  it("hides the card for the person who dismissed it, not for an admin", async () => {
    const rows = tables();
    use(rows);
    const card = await open();
    rows.integrity_dismissals.push({
      student_id: SOFIA,
      through: iso(card!.latest),
      dismissed_by: viewer.userId,
      dismissed_at: iso(NOW),
    });
    expect(await open()).toBeNull();
    expect(
      await loadDishonesty(SOFIA, { classmates: false, viewer: other, nowMs: NOW })
    ).not.toBeNull();
  });
});

describe("a check that fails", () => {
  it("leaves an earlier flagged result hidden with no write after the failure", async () => {
    const rows = tables();
    rows.integrity_results = [saved(SOFIA, { newest_seen: iso(NOW - 30 * DAY) })];
    use(rows);
    expect(await rosterFlags([SOFIA], viewer, NOW)).toEqual([SOFIA]);
    // requests 0 to 3: the saved row and the newest answers; 4: the check begins; 5: its first read
    const c = use(rows, 5);
    expect(await open()).toBeNull();
    // so a database that also fails every write after that cannot leave it showing
    expect(c.seen).toHaveLength(6);
    expect(rows.integrity_results[0]).toMatchObject({ flagged: true, look_started_at: iso(NOW) });
    expect(await rosterFlags([SOFIA], viewer, NOW)).toEqual([]);
  });

  it("runs no check when its start cannot be noted; the flag keeps only its two days", async () => {
    const rows = tables();
    rows.integrity_results = [saved(SOFIA, { newest_seen: iso(NOW - 30 * DAY) })];
    const c = use(rows, 4);
    expect(await open()).toBeNull();
    expect(c.seen).toHaveLength(5);
    use(rows);
    expect(await rosterFlags([SOFIA], viewer, NOW)).toEqual([SOFIA]);
    expect(await rosterFlags([SOFIA], viewer, NOW + DAY + 1)).toEqual([]);
  });

  it("drops a flag no check has confirmed for two days", async () => {
    const rows = tables();
    rows.integrity_results = [saved(SOFIA, { computed_at: iso(NOW - 2 * DAY - 1) })];
    use(rows);
    expect(await rosterFlags([SOFIA], viewer, NOW)).toEqual([]);
  });
});

describe("the nightly check of one student", () => {
  it("saves the result, and saves nothing when a read fails", async () => {
    const rows = tables();
    use(rows);
    expect(await refresh(m.client as never, SOFIA, NOW)).toBe(true);
    expect(rows.integrity_results).toHaveLength(1);
    const again = tables();
    use(again, 5);
    expect(await refresh(m.client as never, SOFIA, NOW)).toBeNull();
    expect(again.integrity_results).toEqual([]);
  });
});
