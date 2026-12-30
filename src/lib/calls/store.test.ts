import { beforeEach, describe, expect, it, vi } from "vitest";

// answers in order, one for each question asked of private_calls
const m = vi.hoisted(() => ({
  answers: [] as { data?: unknown; error?: unknown }[],
  asked: [] as { did: string; what: unknown }[],
  lead: vi.fn(async (..._: unknown[]) => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/marketing/keep-lead", () => ({ keepLead: m.lead }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      for (const f of ["select", "is", "gt", "gte", "eq", "or", "limit"]) q[f] = () => q;
      for (const f of ["insert", "update"])
        q[f] = (what: unknown) => (m.asked.push({ did: f, what }), q);
      const answer = () => Promise.resolve({ data: null, error: null, ...m.answers.shift() });
      q.single = q.maybeSingle = answer;
      q.then = (ok: (v: unknown) => unknown) => answer().then(ok);
      return q;
    },
  }),
}));

import { bookCall, changeCall } from "./store";

const AT = Date.parse("2027-03-05T19:00:00-06:00");
const who = {
  name: "Dana",
  email: "dana@example.com",
  phone: "(512) 555-0142",
  zone: "America/New_York",
  plan: null,
  userId: null,
};
const row = {
  id: "c1",
  starts_at: "2027-03-06T01:00:00+00:00",
  updated_at: "2027-03-01T00:00:00Z",
  canceled_at: null,
  name: "Dana",
  email: "dana@example.com",
  phone: "+15125550142",
  zone: "America/New_York",
  plan: null,
};
const KEY = "k".repeat(43);

beforeEach(() => {
  m.answers = [];
  m.asked = [];
  m.lead.mockClear();
});

describe("a free call", () => {
  it("is kept with its end, and only a fingerprint of the link's secret", async () => {
    m.answers = [{ data: [] }, { data: row }];
    const done = await bookCall(who, AT);
    if (done === "taken") throw new Error("taken");
    const { did, what } = m.asked[0] as { did: string; what: Record<string, string> };
    expect(did).toBe("insert");
    expect(what).toMatchObject({
      starts_at: "2027-03-06T01:00:00.000Z",
      ends_at: "2027-03-06T01:20:00.000Z",
      phone: "+15125550142",
    });
    expect(done.key).toMatch(/^[\w-]{43}$/);
    expect(JSON.stringify(what)).not.toContain(done.key);
    // the CRM and Today read the request, with its time in Central
    expect(m.lead.mock.calls[0][1]).toMatchObject({
      source: "private",
      details: { slot: "2027-03-05 7:00 pm" },
    });
  });

  it("moves the one the same family already has, and never one that only shares the email", async () => {
    const held = { id: "c1", email: who.email, phone: "+15125550142", user_id: null };
    m.answers = [{ data: [held] }, { data: row }];
    expect(await bookCall(who, AT)).toMatchObject({ moved: true });
    m.answers = [{ data: [{ ...held, phone: "+15125550199" }] }, { data: row }];
    expect(await bookCall(who, AT)).toMatchObject({ moved: false });
    expect(m.asked.map((a) => a.did)).toEqual(["update", "insert"]);
  });

  it("is taken when the database says so, and any other refusal is not", async () => {
    m.answers = [{ data: [] }, { error: { code: "23P01", message: "overlap" } }];
    expect(await bookCall(who, AT)).toBe("taken");
    m.answers = [{ data: [] }, { error: { code: "42P01", message: "no table" } }];
    await expect(bookCall(who, AT)).rejects.toThrow("no table");
    expect(m.lead).not.toHaveBeenCalled();
  });

  it("moves, cancels, or is gone", async () => {
    m.answers = [{ data: row }, { data: row }, { data: null }, { error: { code: "23P01" } }];
    expect(await changeCall(KEY, AT)).toMatchObject({ id: "c1", at: AT });
    expect(await changeCall(KEY, null)).toMatchObject({ id: "c1" });
    expect((m.lead.mock.calls[1][1] as { details: object }).details).toEqual({
      phone: "+15125550142",
      zone: "America/New_York",
      canceled: "2027-03-05 7:00 pm",
    });
    expect(await changeCall(KEY, null)).toBe("gone");
    expect(await changeCall(KEY, AT)).toBe("taken");
  });
});
