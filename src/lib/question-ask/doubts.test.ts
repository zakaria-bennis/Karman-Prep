// "This looks wrong", from the press to what is told: what Karman noted from a doubted answer is not used
// until the founder has looked, and what he says is right reaches the tutor and the student.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  down: false,
  on: true,
  allowed: true,
  given: null as unknown,
  alert: vi.fn(async () => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => db }));
vi.mock("@/lib/ai/switches", () => ({ aiOn: async () => m.on }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: async () => m.allowed }));
vi.mock("./ask", () => ({
  answeredBy: async () => m.given,
  skillAndStudent: async () => ({ skillId: SKILL, userId: "u1" }),
  tellTeam: m.alert,
}));

const DEFAULTS: Record<string, Row> = {
  ai_answer_reports: { taken: [], state: "waiting", words: null, told_at: null, decided_at: null },
};
let next = 1;
const db = {
  from: (table: string) => {
    const all = (m.tables[table] ??= []);
    const tests: ((r: Row) => boolean)[] = [];
    let act: (found: Row[]) => Row[] = (found) => found;
    let most = Infinity;
    let failed: { code?: string; message: string } | null = null;
    const run = () => {
      if (m.down) return { data: null, error: new Error("down") };
      if (failed) return { data: null, error: failed };
      const found = all.filter((r) => tests.every((t) => t(r)));
      return { data: structuredClone(act(found).slice(0, most)), error: null };
    };
    const q: Record<string, unknown> = {};
    const add = (name: string, test: (r: Row, k: string, v: never) => boolean) =>
      (q[name] = (k: string, v: never) => (tests.push((r) => test(r, k, v)), q));
    add("eq", (r, k, v) => r[k] === v);
    add("neq", (r, k, v) => r[k] !== v);
    add("is", (r, k, v) => (r[k] ?? null) === v);
    add("in", (r, k, v: string[]) => v.includes(r[k] as string));
    add("gte", (r, k, v) => String(r[k]) >= String(v));
    add("lt", (r, k, v) => r[k] != null && String(r[k]) < String(v));
    add("contains", (r, k, v: string[]) => v.every((x) => (r[k] as string[]).includes(x)));
    q.select = q.order = () => q;
    q.limit = (n: number) => ((most = n), q);
    q.update = (to: Row) => ((act = (found) => found.map((r) => Object.assign(r, to))), q);
    q.delete = () => (
      (act = (found) => {
        m.tables[table] = all.filter((r) => !found.includes(r));
        return found;
      }),
      q
    );
    const put = (r: Row) => {
      const row = { ...DEFAULTS[table], id: `r${next++}`, ...r };
      if (!m.down) all.push(row);
      act = () => [row];
      return q;
    };
    q.insert = (r: Row) => {
      const same = (o: Row) =>
        ["student_id", "question_id", "asked", "reply"].every((k) => o[k] === r[k]);
      if (table === "ai_answer_reports" && all.some(same)) {
        failed = { code: "23505", message: "duplicate" };
        return q;
      }
      return put(r);
    };
    q.upsert = (r: Row) => {
      m.tables[table] = all.filter((o) => o.report_id !== r.report_id);
      m.tables[table].push(r);
      act = () => [r];
      return q;
    };
    q.single = q.maybeSingle = async () => {
      const { data, error } = run();
      return { data: data?.[0] ?? null, error };
    };
    q.then = (done: (r: unknown) => unknown) => Promise.resolve(run()).then(done);
    return q;
  },
} as unknown as SupabaseClient;

import { keepNotes, readNotes } from "@/lib/student-memory/store";
import {
  decideDoubt,
  doubted,
  dropOldDoubts,
  rightThingsOn,
  sawVerdicts,
  verdictsFor,
} from "./doubts";
import { answerLooksWrong, looksWrongInput } from "./looks-wrong";

const SKILL = "m-circle-equations";
const Q = "11111111-1111-4111-8111-111111111111";
const REMIX = "22222222-2222-4222-8222-222222222222";
const note = { skillId: SKILL, kind: "mix-up" as const, note: "uses the diameter for the radius" };
const input = (over = {}) =>
  looksWrongInput.parse({
    runId: Q,
    questionId: Q,
    asked: "Why is r 6?",
    reply: "The radius is 12.",
    ...over,
  });
const press = (over = {}) => answerLooksWrong("s1", input(over));
const both = (words: string | null) => ({ student: words, tutor: words });
const reports = () => m.tables.ai_answer_reports ?? [];

beforeEach(() => {
  Object.assign(m, { tables: {}, down: false, on: true, allowed: true });
  m.tables.users = [{ id: "u1", clerk_id: "s1" }];
  m.given = { sourceId: Q };
  m.alert.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("this looks wrong", () => {
  it("sets aside what was noted from that answer, and keeps what was seen elsewhere", async () => {
    await keepNotes("u1", "ask", Q, [note]);
    const other = { skillId: SKILL, kind: "gap" as const, note: "does not complete the square" };
    await keepNotes("u1", "session", "t1", [other]);
    await keepNotes("u1", "ask", Q, [other]);
    expect(await press()).toBe(true);
    expect((await readNotes("u1")).map((n) => [n.note, n.times])).toEqual([[other.note, 1]]);
    expect(reports()[0].taken).toHaveLength(2);
    expect(await doubted("s1", Q)).toBe(true);
    expect(await doubted("s2", Q)).toBe(false);
  });

  it("the same answer pressed twice is one report", async () => {
    expect([await press(), await press()]).toEqual([true, true]);
    expect(reports()).toHaveLength(1);
  });

  it("is refused when the tutor is off, the question is not theirs, or it is pressed too fast", async () => {
    m.on = false;
    expect(await press()).toBe(false);
    m.on = true;
    m.allowed = false;
    expect(await press()).toBe(false);
    m.allowed = true;
    m.given = null;
    expect(await press()).toBe(false);
    expect(reports()).toHaveLength(0);
  });

  it("words that sound like danger are told to a person and never kept", async () => {
    expect(await press({ asked: "I want to die" })).toBe(true);
    expect(m.alert).toHaveBeenCalledWith("s1");
    expect(reports()).toHaveLength(0);
  });
});

describe("what he decides", () => {
  it("wrong: the tutor is told what is right on that question, and the note is never used", async () => {
    await keepNotes("u1", "ask", Q, [note]);
    await press();
    expect(
      await decideDoubt(reports()[0].id as string, "wrong", both("The radius is 6."), "a")
    ).toBe(true);
    expect((await rightThingsOn(Q)).join()).toContain("The radius is 6.");
    expect(await rightThingsOn(REMIX)).toEqual([]);
    expect(await readNotes("u1")).toEqual([]);
    expect(await doubted("s1", Q)).toBe(false);
  });

  it("right: the note returns with where it came from", async () => {
    await keepNotes("u1", "say-back", Q, [note]);
    await press();
    await decideDoubt(reports()[0].id as string, "right", both(null), "a");
    expect(await readNotes("u1")).toMatchObject([
      { note: note.note, source: "say-back", times: 1 },
    ]);
    expect(await rightThingsOn(Q)).toEqual([]);
  });

  it("about a remix, what is right stays with the remix and not its bank question", async () => {
    await press({ remixId: REMIX });
    await decideDoubt(reports()[0].id as string, "wrong", both("It is 6."), "a");
    expect(await rightThingsOn(REMIX)).toHaveLength(1);
    expect(await rightThingsOn(Q)).toEqual([]);
  });

  it("is told to that student once", async () => {
    await press();
    expect(await verdictsFor("s1")).toEqual([]);
    const id = reports()[0].id as string;
    await decideDoubt(id, "wrong", both("The radius is 6."), "a");
    expect(await verdictsFor("s1")).toEqual([
      { id, asked: "Why is r 6?", karmanWas: "wrong", words: "The radius is 6." },
    ]);
    expect(await verdictsFor("s2")).toEqual([]);
    await sawVerdicts("s2", [id]);
    expect(await verdictsFor("s1")).toHaveLength(1);
    await sawVerdicts("s1", [id]);
    expect(await verdictsFor("s1")).toEqual([]);
  });

  it("is decided once, and deleted 90 days after", async () => {
    await press();
    const id = reports()[0].id as string;
    await decideDoubt(id, "wrong", both("The radius is 6."), "a");
    expect(await decideDoubt(id, "right", both(null), "a")).toBe(false);
    await dropOldDoubts(db, Date.now() + 89 * 86_400_000);
    expect(reports()).toHaveLength(1);
    await dropOldDoubts(db, Date.now() + 91 * 86_400_000);
    expect(reports()).toHaveLength(0);
    expect(await rightThingsOn(Q)).toHaveLength(1);
  });

  it("with the table down: no note is kept from the question, and the answer still comes", async () => {
    m.down = true;
    expect(await doubted("s1", Q)).toBe(true);
    expect(await rightThingsOn(Q)).toEqual([]);
    expect(await verdictsFor("s1")).toEqual([]);
  });
});
