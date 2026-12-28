// Which uploaded reports are read by the model, which is paid for by the page. The others are kept for a
// person, and nothing is lost.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import type { Owner } from "./store";

const m = vi.hoisted(() => ({ read: vi.fn(async () => null), pages: 2, db: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("./check", () => ({ readReport: m.read, SCORE_REPORT_MODEL: "none" }));
vi.mock("@/lib/scholarship/pdf-read", () => ({
  readPdfFacts: async () => ({ pageCount: m.pages, annotationSubtypes: [], text: "" }),
}));
vi.mock("@/lib/reserve/service", () => ({ findReservation: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: vi.fn(), getClaimPlan: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db }));
import { saveReport } from "./store";

const owner = (id: string) =>
  ({ studentClerkId: id, reservationId: null, uploadedBy: id }) as unknown as Owner;
const send = (id = "one") =>
  saveReport({ owner: owner(id), kind: "after", bytes: new Uint8Array([1]), fileName: "r.pdf" });

beforeEach(() => {
  m.read.mockClear();
  m.pages = 2;
  const { client } = memorySupabase({ score_reports: [] });
  const from = client.from.bind(client);
  client.from = ((table: string) => {
    const q = from(table as never) as unknown as { insert: (row: object) => unknown };
    const insert = q.insert.bind(q);
    q.insert = (row) => insert({ created_at: new Date().toISOString(), ...row });
    return q;
  }) as never;
  m.db = Object.assign(client, {
    rpc: () => ({ single: async () => ({ data: { id: "r", kind: "after" }, error: null }) }),
    storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({}) }) },
  });
});

describe("a score report sent in", () => {
  it("is read, the first few in a day", async () => {
    for (let i = 0; i < 8; i++) expect((await send()).ok).toBe(true);
    expect(m.read).toHaveBeenCalledTimes(5);
    await send("two");
    expect(m.read).toHaveBeenCalledTimes(6);
  });

  it("is kept and not read when it is far longer than a report", async () => {
    m.pages = 300;
    expect((await send()).ok).toBe(true);
    expect(m.read).not.toHaveBeenCalled();
  });
});
