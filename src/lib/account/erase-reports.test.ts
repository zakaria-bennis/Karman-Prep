// A student's score reports go with them, the ones sent with a seat too; one a decision points at keeps its scores
// alone. In-memory database, made-up people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/score-reports/store", () => ({ BUCKET: "score-reports" }));
import { removeReports } from "./erase-reports";

type Rows = Record<string, Record<string, unknown>[]>;
let tables: Rows;
const removed = vi.fn(async (_: string[]) => ({ error: null as { message: string } | null }));
/** Reports another row points at, which the database will not delete. */
let pointedAt: string[] = [];
const report = (id: string, student: string | null, seat: string | null) => ({
  id,
  student_clerk_id: student,
  reservation_id: seat,
  storage_path: `${student ?? seat}/${id}.pdf`,
  file_name: "Maya Johnson.pdf",
  read_name: "Maya Johnson",
  read_total: 1200,
});
const db = () => {
  const { client } = memorySupabase(tables);
  return {
    from: (table: string) => {
      const q = client.from(table) as unknown as Record<string, (...a: unknown[]) => unknown>;
      if (table !== "score_reports") return q;
      const real = q.delete;
      q.delete = () => ({
        eq: (c: string, id: string) =>
          pointedAt.includes(id)
            ? Promise.resolve({ error: { code: "23503", message: "still referenced" } })
            : (real.call(q) as typeof q).eq(c, id),
      });
      return q;
    },
    storage: { from: () => ({ remove: removed }) },
  } as never;
};
const ids = (table: string) => tables[table].map((r) => r.id);

beforeEach(() => {
  removed.mockClear();
  pointedAt = [];
  tables = {
    seat_reservations: [
      { id: "seat", clerk_user_id: "maya", parent_clerk_ids: ["dad"] },
      { id: "other", clerk_user_id: "sam", parent_clerk_ids: [] },
    ],
    score_reports: [
      report("own", "maya", null),
      report("early", null, "seat"),
      report("sam", null, "other"),
    ],
    pro_guarantee_claims: [],
    guarantee_starts: [
      { id: "g1", reservation_id: "seat" },
      { id: "g2", reservation_id: "other" },
    ],
    guarantee_start_events: [
      { id: "e1", start_id: "g1" },
      { id: "e2", start_id: "g2" },
    ],
  };
});

it("deletes every file, then the seat's own rows, and nobody else's", async () => {
  await removeReports(db(), "maya");
  expect(removed).toHaveBeenCalledExactlyOnceWith(["maya/own.pdf", "seat/early.pdf"]);
  // the one in her name goes with her other rows
  expect(ids("score_reports")).toEqual(["own", "sam"]);
  expect(ids("guarantee_starts")).toEqual(["g2"]);
  expect(ids("guarantee_start_events")).toEqual(["e2"]);
});

it("keeps the scores money was decided on, with nobody's name, each under a path of its own", async () => {
  tables.pro_guarantee_claims = [{ id: "c", student_clerk_id: "maya" }];
  tables.score_reports.push(report("last", "maya", null));
  pointedAt = ["early"];
  await removeReports(db(), "maya");
  const kept = tables.score_reports.filter((r) => r.id !== "sam");
  expect(kept.map((r) => r.storage_path)).toEqual(["deleted/own", "deleted/early", "deleted/last"]);
  for (const r of kept)
    expect(r).toMatchObject({ student_clerk_id: "deleted", read_name: null, read_total: 1200 });
  expect(JSON.stringify(kept)).not.toMatch(/maya/i);
  expect(ids("guarantee_starts")).toEqual(["g1", "g2"]);
  // pressed again: there is no file left to delete
  removed.mockClear();
  await removeReports(db(), "maya");
  expect(removed).not.toHaveBeenCalled();
});

it("keeps the rows while a file could not be deleted", async () => {
  removed.mockResolvedValueOnce({ error: { message: "down" } });
  await expect(removeReports(db(), "maya")).rejects.toThrow(/down/);
  expect(ids("score_reports")).toEqual(["own", "early", "sam"]);
});

it("takes a parent's unclaimed seat along only when no other parent is on it", async () => {
  tables.seat_reservations.push(
    { id: "alone", clerk_user_id: null, parent_clerk_ids: ["dad"] },
    { id: "shared", clerk_user_id: null, parent_clerk_ids: ["dad", "mom"] }
  );
  tables.score_reports.push(report("a", null, "alone"), report("b", null, "shared"));
  await removeReports(db(), "dad");
  expect(removed).toHaveBeenCalledExactlyOnceWith(["alone/a.pdf"]);
  expect(ids("score_reports")).toEqual(["own", "early", "sam", "b"]);
});
