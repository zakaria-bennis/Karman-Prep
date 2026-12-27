import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
const h = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/ai/switches", () => ({ aiOn: async () => h.on }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
vi.mock("./work", async () => {
  const { z } = await import("zod");
  return {
    checkStudentWork: vi.fn(),
    workInput: z.object({ questionId: z.string(), picture: z.string().optional() }).strict(),
  };
});
import { dropOldCodes, lookAt, openCode, phoneOpened, photoFrom } from "./by-phone";

type Row = Record<string, unknown>;
let rows: Row[] = [];
const db = {
  from: () => {
    const tests: ((r: Row) => boolean)[] = [];
    let act: "read" | "delete" | Row = "read";
    let added: Row | null = null;
    const run = () => {
      const found = added ? [added] : rows.filter((r) => tests.every((t) => t(r)));
      if (act === "delete") rows = rows.filter((r) => !found.includes(r));
      else if (act !== "read") for (const r of found) Object.assign(r, act);
      return found.map((r) => ({ ...r }));
    };
    const q: Record<string, unknown> = {};
    const test = (t: (r: Row) => boolean) => (tests.push(t), q);
    q.select = () => q;
    q.eq = (k: string, v: unknown) => test((r) => r[k] === v);
    q.neq = (k: string, v: unknown) => test((r) => r[k] !== v);
    q.gt = (k: string, v: string) => test((r) => String(r[k]) > v);
    q.lt = (k: string, v: string) => test((r) => String(r[k]) < v);
    q.delete = () => ((act = "delete"), q);
    q.update = (to: Row) => ((act = to), q);
    q.insert = (r: Row) => {
      rows.push((added = { state: "waiting", result: null, ...r, id: `row${rows.length + 1}` }));
      return q;
    };
    q.single = q.maybeSingle = async () => ({ data: run()[0] ?? null, error: null });
    q.then = (done: (r: unknown) => unknown) =>
      Promise.resolve({ data: run(), error: null }).then(done);
    return q;
  },
} as unknown as SupabaseClient;

const NOW = Date.parse("2027-01-10T18:00:00Z");
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const found = (over = {}) => ({
  ok: true,
  found: { pieces: [], point: null },
  read: [],
  drawing: null,
  unread: null,
  urgent: null,
  ...over,
});
const check = (r: unknown) => vi.fn(async (..._: unknown[]) => r) as never;
const open = async () => (await openCode("s", { questionId: "q" } as never, db, NOW))!;

beforeEach(() => {
  rows = [];
  h.on = true;
});

describe("a photo by phone", () => {
  it("goes from the code to the computer, for the student and the question the code was made for", async () => {
    const { id, code } = await open();
    expect(JSON.stringify(rows)).not.toContain(code);
    expect(await lookAt("s", id, db, NOW)).toEqual({ state: "waiting" });
    expect(await phoneOpened(code, db, NOW)).toEqual({ state: "open" });
    expect(await lookAt("s", id, db, NOW)).toEqual({ state: "open" });
    const read = check(found());
    expect(await photoFrom(code, JPEG, db, read, NOW)).toEqual({ state: "done" });
    expect((read as ReturnType<typeof vi.fn>).mock.calls[0]).toEqual([
      "s",
      { questionId: "q", picture: "data:image/jpeg;base64,/9j/4A==" },
    ]);
    expect(await lookAt("s", id, db, NOW)).toEqual({ state: "done", result: found() });
    // the photo itself is nowhere
    expect(JSON.stringify(rows)).not.toContain("/9j/");
  });

  it("is good for one photo that could be read, and for another try when it could not", async () => {
    const { id, code } = await open();
    const blank = check(found({ unread: "blank" }));
    expect(await photoFrom(code, JPEG, db, blank, NOW)).toEqual({ state: "blank" });
    for (const r of [null, found({ unread: "error" }), { ok: false, why: "error" }])
      expect(await photoFrom(code, JPEG, db, check(r), NOW)).toEqual({ state: "again" });
    expect(await lookAt("s", id, db, NOW)).toEqual({ state: "open" });
    expect(await photoFrom(code, JPEG, db, check(found()), NOW)).toEqual({ state: "done" });
    const late = check(found());
    expect(await photoFrom(code, JPEG, db, late, NOW)).toEqual({ state: "gone" });
    expect(await phoneOpened(code, db, NOW)).toEqual({ state: "gone" });
    expect(late).not.toHaveBeenCalled();
  });

  it("a photo on its side is turned by the phone, and the computer goes on waiting", async () => {
    const { id, code } = await open();
    const lies = check({ ok: false, why: "turned", top: "right" });
    expect(await photoFrom(code, JPEG, db, lies, NOW)).toEqual({ state: "turned", top: "right" });
    expect(await lookAt("s", id, db, NOW)).toEqual({ state: "reading" });
    expect(await photoFrom(code, JPEG, db, check(found()), NOW)).toEqual({ state: "done" });
  });

  it("runs out, is ended by a new code, and shows its result to nobody else", async () => {
    const { id, code } = await open();
    expect(await lookAt("another", id, db, NOW)).toEqual({ state: "gone" });
    const later = NOW + 16 * 60_000;
    expect(await phoneOpened(code, db, later)).toEqual({ state: "gone" });
    expect(await lookAt("s", id, db, later)).toEqual({ state: "gone" });
    const next = await open();
    expect(await phoneOpened(code, db, NOW)).toEqual({ state: "gone" });
    expect(await phoneOpened(next.code, db, NOW)).toEqual({ state: "open" });
    expect(await phoneOpened("not a code", db, NOW)).toEqual({ state: "gone" });
    await dropOldCodes(db, later);
    expect(rows).toEqual([]);
  });

  it("no code while Check my work is off", async () => {
    h.on = false;
    expect(await openCode("s", { questionId: "q" } as never, db, NOW)).toBeNull();
    expect(rows).toEqual([]);
  });

  it("the day used up and words of danger are told on the phone too", async () => {
    const one = await open();
    const limit = check(found({ unread: "limit" }));
    expect(await photoFrom(one.code, JPEG, db, limit, NOW)).toEqual({ state: "limit" });
    const two = await open();
    const danger = check(found({ urgent: "Call or text 988." }));
    expect(await photoFrom(two.code, JPEG, db, danger, NOW)).toEqual({
      state: "done",
      urgent: "Call or text 988.",
    });
  });
});
