import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  user: "user_a" as string | null,
  watching: false,
  rows: new Map<string, Record<string, unknown>>(),
  fail: false,
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: m.user }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({ clerkId: id, isImpersonating: m.watching }),
}));
/** A stand-in for the one table: the filters used here, over a map. */
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      const tests: ((r: Record<string, unknown>) => boolean)[] = [];
      let cut = false;
      const q = {
        select: () => q,
        order: () => q,
        limit: () => q,
        delete: () => ((cut = true), q),
        eq: (k: string, v: unknown) => (tests.push((r) => r[k] === v), q),
        in: (k: string, v: unknown[]) => (tests.push((r) => v.includes(r[k])), q),
        upsert: async (rows: Record<string, unknown>[]) => {
          if (m.fail) return { error: new Error("down") };
          rows.forEach((r) => m.rows.set(`${r.student_id} ${r.card_id}`, r));
          return { error: null };
        },
        then: (done: (v: unknown) => void) => {
          const hit = [...m.rows].filter(([, r]) => tests.every((t) => t(r)));
          if (cut) hit.forEach(([k]) => m.rows.delete(k));
          done(
            m.fail
              ? { data: null, error: new Error("down") }
              : { data: hit.map(([, r]) => r), error: null }
          );
        },
      };
      return q;
    },
  }),
}));

import { addDayKey } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";
import { deckCards } from "./flashcards";
import { loadCardsAction, saveCardsAction } from "./returns-actions";

const card = deckCards("transitions")[0].id;
const now = Date.now();
const soon = addDayKey(dayKey(now), 2);
const save = (over: object = {}, who = "user_a") =>
  saveCardsAction({
    who,
    cards: [{ id: card, state: { step: 0, due: soon }, at: now - 5000, ...over }],
  });

beforeEach(() => {
  m.user = "user_a";
  m.watching = false;
  m.fail = false;
  m.rows.clear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("the saved flashcards", () => {
  it("are read back as they were saved", async () => {
    expect(await save()).toEqual({ ok: true });
    expect(await loadCardsAction()).toEqual({
      ok: true,
      who: "user_a",
      watching: false,
      states: { [card]: { step: 0, due: soon } },
    });
  });
  it("keep the later answer when an older one arrives after it", async () => {
    await save({ state: { step: 3, due: null }, at: now - 1000 });
    expect(await save()).toEqual({ ok: true });
    expect(m.rows.get(`user_a ${card}`)).toMatchObject({ step: 3, due_on: null });
  });
  it("take a card's only answer back", async () => {
    await save();
    await save({ state: null, at: now - 1000 });
    expect(m.rows.size).toBe(0);
  });
  it("refuse another student's answers, a wrong shape and a day too far off", async () => {
    expect(await save({}, "user_b")).toEqual({ ok: false, drop: true });
    expect(await save({ state: { step: 3, due: soon } })).toEqual({ ok: false, drop: true });
    await save({ state: { step: 0, due: addDayKey(soon, 60) } });
    await save({ id: "word:not-a-card" });
    expect(m.rows.size).toBe(0);
  });
  it("write nothing for somebody looking on, and nothing with nobody signed in", async () => {
    m.watching = true;
    expect(await save()).toEqual({ ok: true });
    m.user = null;
    expect(await save()).toEqual({ ok: false });
    expect(m.rows.size).toBe(0);
  });
  it("say so when the database is down, so the page keeps them", async () => {
    m.fail = true;
    expect(await save()).toEqual({ ok: false });
    expect(await loadCardsAction()).toEqual({ ok: false });
  });
});
