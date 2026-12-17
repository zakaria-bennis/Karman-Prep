// The Page Studio's Put live and Undo buttons, through their store, against a small in-memory
// stand-in for the database (the two SQL functions are mimicked here; their SQL is in the
// migration). No real database is reached.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const t = vi.hoisted(() => ({
  clerk: "admin_clerk" as string | null,
  tables: {} as Record<string, Row[]>,
  fail: false, // the two SQL functions fail
  revalidated: [] as string[],
  forgot: 0,
  n: 0,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => t.revalidated.push(p) }));
vi.mock("@/lib/live-words/load", () => ({ forgetLiveWords: () => (t.forgot += 1) }));
// a helper is an account with a live Page Studio invite (src/lib/page-studio/access.ts)
vi.mock("@/lib/page-studio/access", () => ({
  activeHelperByUserId: async (id: string) =>
    id === "a0000000-0000-4000-8000-000000000002" ? { id: "h1" } : null,
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: t.clerk }) }));
vi.mock("@/lib/supabase/server", () => {
  const uuid = () => `00000000-0000-4000-8000-${String(++t.n).padStart(12, "0")}`;
  function query(table: string) {
    const filters: ((r: Row) => boolean)[] = [];
    let patch: Row | null = null;
    const rows = () => (t.tables[table] ??= []).filter((r) => filters.every((f) => f(r)));
    const result = () => {
      if (patch) {
        const hit = rows();
        for (const r of hit) Object.assign(r, patch);
        return { data: hit, error: null };
      }
      return { data: rows(), error: null };
    };
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
      in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q),
      limit: () => q,
      update: (p: Row) => ((patch = p), q),
      upsert: async (row: Row) => {
        const list = (t.tables[table] ??= []);
        const at = list.findIndex((r) => r.key === row.key);
        if (at >= 0) list[at] = row;
        else list.push(row);
        return { error: null };
      },
      maybeSingle: async () => {
        const r = result();
        return { data: (r.data as Row[] | null)?.[0] ?? null, error: r.error };
      },
      then: (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok),
    };
    return q;
  }
  async function rpc(name: string, a: Row) {
    if (t.fail) return { data: null, error: { message: "down" } };
    const list = (t.tables.site_word_overrides ??= []);
    if (name === "put_site_words_live") {
      const prev = list.find(
        (r) =>
          r.section === a.p_section &&
          r.label === a.p_label &&
          r.item === a.p_item &&
          r.part === a.p_part &&
          r.status === "live"
      );
      if (prev) prev.status = "replaced";
      const id = uuid();
      list.push({
        id,
        section: a.p_section,
        label: a.p_label,
        item: a.p_item,
        part: a.p_part,
        new_text: a.p_new_text,
        replaced_text: a.p_replaced_text,
        code_text: a.p_code_text,
        note_id: a.p_note_id,
        author_id: a.p_author,
        status: "live",
        supersedes: prev?.id ?? null,
      });
      return { data: id, error: null };
    }
    const row = list.find((r) => r.id === a.p_id && r.status === "live");
    if (!row) return { data: "not_live", error: null };
    row.status = "undone";
    const sup = list.find((r) => r.id === row.supersedes && r.status === "replaced");
    if (sup) sup.status = "live";
    return { data: "ok", error: null };
  }
  return { createAdminClient: () => ({ from: query, rpc }) };
});

import {
  putWordsLive,
  readWhoCanPutWordsLive,
  setWhoCanPutWordsLive,
  undoWords,
} from "./live-words-actions";

const ADMIN = "a0000000-0000-4000-8000-000000000001";
const HELPER = "a0000000-0000-4000-8000-000000000002";
const NOTE = "b0000000-0000-4000-8000-000000000001";
const HEAD = "Go on. Ask us the hard ones.";
const live = () => (t.tables.site_word_overrides ?? []).filter((r) => r.status === "live");
const note = (over: Row = {}) =>
  (t.tables.page_review_notes = [
    {
      id: NOTE,
      kind: "copy",
      page_path: "/",
      old_text: HEAD,
      new_text: "Ask us anything.",
      ...over,
    },
  ]);

beforeEach(() => {
  t.clerk = "admin_clerk";
  t.fail = false;
  t.revalidated = [];
  t.forgot = 0;
  t.tables = {
    users: [
      { id: ADMIN, clerk_id: "admin_clerk", role: "admin" },
      { id: HELPER, clerk_id: "helper_clerk", role: "student" },
      { id: "c0000000-0000-4000-8000-000000000003", clerk_id: "student_clerk", role: "student" },
    ],
  };
  note();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("putWordsLive", () => {
  it("puts a word note live, records it, and refreshes the pages that show it", async () => {
    const r = await putWordsLive(NOTE);
    expect(r).toMatchObject({ status: "ok" });
    expect(live()).toEqual([
      expect.objectContaining({
        section: 13,
        label: "headline",
        item: -1,
        part: -1,
        new_text: "Ask us anything.",
        replaced_text: HEAD,
        code_text: HEAD,
        note_id: NOTE,
        author_id: ADMIN,
      }),
    ]);
    expect(t.forgot).toBe(1);
    expect(t.revalidated).toEqual(["/", "/preview/home"]);
  });

  it("refuses anyone but the founder while the setting says Only me", async () => {
    for (const clerk of [null, "student_clerk", "helper_clerk"]) {
      t.clerk = clerk;
      expect(await putWordsLive(NOTE)).toMatchObject({ status: "locked" });
    }
    expect(live()).toEqual([]);
  });

  it("lets a helper put their own words live once the founder says Helpers too", async () => {
    expect(await setWhoCanPutWordsLive("helpers")).toEqual({ ok: true, value: "helpers" });
    t.clerk = "helper_clerk";
    // the founder's note is not hers to put live
    note({ author_id: ADMIN });
    expect(await putWordsLive(NOTE)).toEqual({
      status: "locked",
      reason: "You can put live only the words you changed.",
    });
    note({ author_id: HELPER });
    expect(await putWordsLive(NOTE)).toMatchObject({ status: "ok" });
    expect(live()[0].author_id).toBe(HELPER);
    // a helper can't change the setting, or read it
    expect(await setWhoCanPutWordsLive("admin")).toMatchObject({ ok: false });
    expect(await readWhoCanPutWordsLive()).toMatchObject({ ok: false });
  });

  it("lets a helper undo only the words she put live", async () => {
    await setWhoCanPutWordsLive("helpers");
    const mine = await putWordsLive(NOTE); // the founder's change
    t.clerk = "helper_clerk";
    if (mine.status !== "ok") throw new Error("not live");
    expect(await undoWords(mine.overrideId)).toEqual({
      status: "locked",
      reason: "You can undo only the words you put live.",
    });
    expect(live()).toHaveLength(1);
  });

  it("is locked with a plain reason for a locked slot, bad words or a bad id", async () => {
    note({ new_text: "Ask us — anything" });
    expect(await putWordsLive(NOTE)).toEqual({
      status: "locked",
      reason: "No long dashes. Use a comma, a colon or a full stop.",
    });
    note({ page_path: "/terms" });
    expect(await putWordsLive(NOTE)).toEqual({
      status: "locked",
      reason: "Legal pages change only through Claude.",
    });
    note({ kind: "comment" });
    expect(await putWordsLive(NOTE)).toMatchObject({ status: "locked" });
    expect(await putWordsLive("not-an-id")).toMatchObject({ status: "locked" });
    expect(await putWordsLive("b0000000-0000-4000-8000-000000000999")).toEqual({
      status: "locked",
      reason: "That note wasn't found.",
    });
    expect(live()).toEqual([]);
  });

  it("replaces the slot's live change, and is out of date for a note made over the old words", async () => {
    await putWordsLive(NOTE);
    note({ old_text: "Ask us anything.", new_text: "Ask us the tough ones." });
    expect(await putWordsLive(NOTE)).toMatchObject({ status: "ok" });
    expect(live().map((r) => r.new_text)).toEqual(["Ask us the tough ones."]);
    note({ old_text: HEAD, new_text: "Ask away." });
    expect(await putWordsLive(NOTE)).toMatchObject({ status: "out_of_date" });
  });

  it("marks changes out of date once the code's words moved on", async () => {
    t.tables.site_word_overrides = [
      {
        id: "d0000000-0000-4000-8000-000000000001",
        section: 13,
        label: "headline",
        item: -1,
        part: -1,
        code_text: "Words the code had before.",
        new_text: "Old change.",
        status: "live",
      },
    ];
    expect(await putWordsLive(NOTE)).toMatchObject({ status: "ok" });
    expect(t.tables.site_word_overrides[0].status).toBe("out_of_date");
  });

  it("says it didn't go live when the database fails, and changes nothing", async () => {
    t.fail = true;
    expect(await putWordsLive(NOTE)).toEqual({
      status: "locked",
      reason: "That didn't go live. Nothing changed on the site. Try again in a moment.",
    });
    expect(t.forgot).toBe(0);
  });
});

describe("undoWords", () => {
  it("takes a change down and puts back the one it replaced", async () => {
    const first = await putWordsLive(NOTE);
    note({ old_text: "Ask us anything.", new_text: "Ask us the tough ones." });
    const second = await putWordsLive(NOTE);
    if (first.status !== "ok" || second.status !== "ok") throw new Error("not live");
    expect(await undoWords(second.overrideId)).toEqual({
      status: "ok",
      overrideId: second.overrideId,
    });
    expect(live().map((r) => r.id)).toEqual([first.overrideId]);
    expect(await undoWords(first.overrideId)).toMatchObject({ status: "ok" });
    expect(live()).toEqual([]);
    expect(t.revalidated).toContain("/");
  });

  it("is out of date for a change that isn't live, and refuses anyone not allowed", async () => {
    const r = await putWordsLive(NOTE);
    if (r.status !== "ok") throw new Error("not live");
    t.clerk = "student_clerk";
    expect(await undoWords(r.overrideId)).toMatchObject({ status: "locked" });
    t.clerk = "admin_clerk";
    await undoWords(r.overrideId);
    expect(await undoWords(r.overrideId)).toMatchObject({ status: "out_of_date" });
    expect(await undoWords("nope")).toMatchObject({ status: "locked" });
  });
});

describe("Who can put words live", () => {
  it("is Only me by default, and only an admin sets it", async () => {
    expect(await readWhoCanPutWordsLive()).toEqual({ ok: true, value: "admin" });
    expect(await setWhoCanPutWordsLive("everyone")).toMatchObject({ ok: false });
    t.clerk = "student_clerk";
    expect(await setWhoCanPutWordsLive("helpers")).toMatchObject({ ok: false });
  });
});
