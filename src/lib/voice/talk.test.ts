// One spoken turn: what is counted, what is given back, and that a reply is heard once.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

type Row = {
  id: string;
  seq: number;
  student_id: string;
  day: string;
  seconds: number;
  reply: string | null;
};
const m = vi.hoisted(() => ({
  plan: "pro",
  rows: [] as unknown[],
  tried: [] as string[],
  down: false,
  on: true,
  room: true,
  noteVoice: vi.fn(async () => {}),
}));
vi.mock("@/lib/ai/ledger", () => ({ withinCap: async () => m.room, noteVoice: m.noteVoice }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai/switches", () => ({ aiOn: async () => m.on }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: m.plan }) }));
vi.mock("@/lib/question-ask/ask", () => ({ askAboutQuestion: vi.fn() }));
/** The day's recordings that have no answer (question-ask/limit.ts has its own tests). */
vi.mock("@/lib/question-ask/limit", () => ({
  takeAsk: async (who: string, most: number) => {
    if (m.tried.filter((t) => t === who).length >= most) return { ok: false, why: "limit" };
    m.tried.push(who);
    return {
      ok: true,
      left: 0,
      giveBack: async () => void m.tried.splice(m.tried.indexOf(who), 1),
    };
  },
}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => db }));

/** Just enough of the table: rows filtered as asked, then read, changed or deleted. */
let seq = 0;
const rows = () => m.rows as Row[];
function query(act: (found: Row[]) => unknown) {
  const tests: ((r: Row) => boolean)[] = [];
  const run = () => {
    if (m.down) return { data: null, error: new Error("down") };
    return { data: act(rows().filter((r) => tests.every((t) => t(r)))), error: null };
  };
  const q: Record<string, unknown> = {};
  const add = (name: string, make: (k: keyof Row, v: never, w: never) => (r: Row) => boolean) =>
    (q[name] = (k: keyof Row, v: never, w: never) => (tests.push(make(k, v, w)), q));
  add("eq", (k, v) => (r) => r[k] === v);
  add("lte", (k, v) => (r) => (r[k] as number) <= (v as number));
  add("gte", (k, v) => (r) => (r[k] as string) >= (v as string));
  add("not", (k) => (r) => r[k] !== null);
  q.order = q.select = () => q;
  q.range = async () => run();
  q.maybeSingle = async () => {
    const { data, error } = run();
    return { data: (data as Row[] | null)?.[0] ?? null, error };
  };
  q.then = (done: (r: unknown) => unknown) => Promise.resolve(run()).then(done);
  return q;
}
const db = {
  from: () => ({
    insert: (r: Partial<Row>) => ({
      select: () => ({
        single: async () => {
          seq += 1;
          const row = { reply: null, ...r, id: `t${seq}`, seq } as Row;
          rows().push(row);
          return { data: row, error: null };
        },
      }),
    }),
    select: () => query((found) => found),
    update: (to: Partial<Row>) => query((found) => found.map((r) => Object.assign(r, to))),
    delete: () =>
      query((found) => {
        m.rows = rows().filter((r) => !found.includes(r));
        return found;
      }),
  }),
} as unknown as SupabaseClient;

import { sayReply, talk } from "./talk";
import { HEAR_MODEL, SAY_MODEL } from "./models";
import { UNANSWERED_A_DAY } from "./settings";
import { UNANSWERED, dropOldTurns, takeTurn } from "./turns";

const about = { runId: "r", questionId: "q", how: "ask" as const, earlier: [] };
const sound = { wav: new Uint8Array(10), seconds: 9.2 };
const speech = {
  hear: vi.fn<() => Promise<string | null>>(),
  say: vi.fn(async () => new ReadableStream()),
};
const ask = vi.fn(async () => ({ ok: true as const, reply: "x".repeat(150), left: 5 }));
const ofStudent = () => rows().filter((r) => r.student_id === "s");
const go = () => talk("s", about, sound, { speech, ask });

beforeEach(() => {
  m.plan = "pro";
  m.on = true;
  m.rows = [];
  m.tried = [];
  m.down = false;
  speech.hear.mockResolvedValue("Why is it the radius?");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("a spoken turn", () => {
  it("asks what was heard, and counts their time and Karman's", async () => {
    expect(await go()).toMatchObject({ ok: true, heard: "Why is it the radius?", left: 5 });
    expect(ask).toHaveBeenCalledWith("s", { ...about, question: "Why is it the radius?" });
    expect(rows()[0].seconds).toBe(20);
  });

  it("is read out once, and only to the student it was for", async () => {
    const r = await go();
    const id = r.ok ? r.say! : "";
    expect(await sayReply("someone else", id, speech)).toBeNull();
    expect(await sayReply("s", id, speech)).toBeInstanceOf(ReadableStream);
    expect(await sayReply("s", id, speech)).toBeNull();
    expect(speech.say).toHaveBeenCalledTimes(1);
    expect(rows()[0].reply).toBeNull();
  });

  it("counts what the hearing and the speaking cost", async () => {
    const r = await go();
    expect(m.noteVoice).toHaveBeenLastCalledWith(HEAR_MODEL, expect.any(Number), true);
    await sayReply("s", r.ok ? r.say! : "", speech);
    expect(m.noteVoice).toHaveBeenLastCalledWith(SAY_MODEL, expect.any(Number), true);
  });

  it("hears nothing past the day's spending", async () => {
    m.room = false;
    speech.hear.mockClear();
    expect(await go()).toEqual({ ok: false, why: "off" });
    expect(speech.hear).not.toHaveBeenCalled();
    m.room = true;
  });

  it("asks nothing and costs no minutes when nobody spoke, or nothing could be heard", async () => {
    speech.hear.mockResolvedValue(" Thank you. ");
    expect(await go()).toEqual({ ok: false, why: "quiet" });
    speech.hear.mockResolvedValue(null);
    expect(await go()).toEqual({ ok: false, why: "error" });
    expect(ask).not.toHaveBeenCalled();
    expect(ofStudent()).toHaveLength(0);
  });

  it("gives the minutes back when the tutor had no answer", async () => {
    ask.mockResolvedValueOnce({ ok: false, why: "limit" } as never);
    expect(await go()).toEqual({ ok: false, why: "limit" });
    expect(ofStudent()).toHaveLength(0);
  });

  it("stays in the day's count for everyone when it got no answer, under no student's name", async () => {
    speech.hear.mockResolvedValue("");
    await go();
    expect(rows()).toMatchObject([{ student_id: UNANSWERED, seconds: 10 }]);
    // a minute for everyone holds six of these
    vi.stubEnv("VOICE_MOST_MINUTES", "1");
    for (let i = 0; i < 5; i++) expect(await go()).toEqual({ ok: false, why: "quiet" });
    expect(await go()).toEqual({ ok: false, why: "minutes" });
    expect(speech.hear).toHaveBeenCalledTimes(6);
  });

  it("is heard so many times a day without an answer, and an answered one is not among them", async () => {
    for (let i = 0; i < UNANSWERED_A_DAY + 5; i++) expect((await go()).ok).toBe(true);
    ask.mockResolvedValue({ ok: false, why: "limit" } as never);
    speech.hear.mockClear();
    for (let i = 0; i < UNANSWERED_A_DAY + 5; i++) await go();
    expect(speech.hear).toHaveBeenCalledTimes(UNANSWERED_A_DAY);
    expect(await go()).toEqual({ ok: false, why: "error" });
    ask.mockResolvedValue({ ok: true, reply: "x".repeat(150), left: 5 });
  });
});

describe("the minutes", () => {
  it("are none on Free, and hearing is never paid for past them", async () => {
    m.plan = "free";
    expect(await go()).toEqual({ ok: false, why: "minutes" });
    expect(speech.hear).not.toHaveBeenCalled();
  });
  it("let a burst through only up to the month's, and start again the next month", async () => {
    const most = { student: 100, everyone: 1000 };
    const jan = Date.parse("2027-01-20T18:00:00Z");
    const all = await Promise.all(
      Array.from({ length: 5 }, () => takeTurn("s", 40, most, jan, db))
    );
    expect(all.filter((t) => t.ok)).toHaveLength(2);
    expect((await takeTurn("s", 40, most, jan, db)).ok).toBe(false);
    expect((await takeTurn("t", 40, most, jan, db)).ok).toBe(true);
    expect((await takeTurn("s", 40, most, Date.parse("2027-02-01T18:00:00Z"), db)).ok).toBe(true);
  });
  it("have a top for everyone in a day", async () => {
    const most = { student: 1000, everyone: 60 };
    expect((await takeTurn("a", 40, most)).ok).toBe(true);
    expect((await takeTurn("b", 40, most)).ok).toBe(false);
  });
  it("refuse when they cannot be counted", async () => {
    m.down = true;
    expect(await go()).toEqual({ ok: false, why: "error" });
    expect(speech.hear).not.toHaveBeenCalled();
  });
  it("forget what was said by the next day", async () => {
    const day1 = Date.parse("2027-01-20T18:00:00Z");
    await takeTurn("s", 5, { student: 100, everyone: 100 }, day1, db);
    rows()[0].reply = "said";
    await dropOldTurns(
      {
        from: (t: string) => ({ ...db.from(t), update: () => lt(false), delete: () => lt(true) }),
      } as unknown as SupabaseClient,
      day1 + 86_400_000
    );
    expect(rows()[0].reply).toBeNull();
  });
});

/** `lt` on top of the table above. */
function lt(gone: boolean) {
  let before = "";
  const run = () => {
    if (gone) m.rows = rows().filter((r) => r.day >= before);
    else
      rows()
        .filter((r) => r.day < before)
        .forEach((r) => (r.reply = null));
    return { error: null };
  };
  const q = {
    lt: (_: string, day: string) => ((before = day), q),
    not: () => q,
    then: (done: (r: unknown) => unknown) => Promise.resolve(run()).then(done),
  };
  return q;
}
