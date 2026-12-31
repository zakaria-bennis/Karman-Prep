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
      for (const f of ["select", "is", "gt", "gte", "eq", "in", "order", "limit"]) q[f] = () => q;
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
  by: null,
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
    // the calls ahead, the requests on the old form, then the write
    m.answers = [{ data: [] }, { data: [] }, { data: row }];
    const done = await bookCall(who, AT);
    if (typeof done === "string") throw new Error(done);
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

  it("moves one only for the person signed in; anybody else is told it is there", async () => {
    const held = { ...row, user_id: null };
    m.answers = [{ data: [held] }];
    expect(await bookCall(who, AT)).toBe("held");
    expect(m.asked).toEqual([]);
    const by = { userId: "u1", emails: [who.email] };
    m.answers = [{ data: [] }, { data: [held] }, { data: [] }, { data: row }];
    expect(await bookCall({ ...who, by }, AT)).toMatchObject({ moved: true });
    // another phone under the email is a call of its own, and a third is not booked
    const other = { ...held, id: "c2", phone: "+15125550199" };
    m.answers = [{ data: [other] }, { data: [] }, { data: row }];
    expect(await bookCall(who, AT)).toMatchObject({ moved: false });
    m.answers = [{ data: [other, { ...other, id: "c3" }] }];
    expect(await bookCall(who, AT)).toBe("held");
    expect(m.asked.map((a) => a.did)).toEqual(["update", "insert"]);
  });

  it("is taken when the database says so, and any other refusal is not", async () => {
    // two families at one moment can also stop each other, and the database lets one of them go
    for (const code of ["23P01", "40P01"]) {
      m.answers = [{ data: [] }, { data: [] }, { error: { code, message: "refused" } }];
      expect(await bookCall(who, AT), code).toBe("taken");
    }
    m.answers = [{ data: [] }, { data: [] }, { error: { code: "42P01", message: "no table" } }];
    await expect(bookCall(who, AT)).rejects.toThrow("no table");
    expect(m.lead).not.toHaveBeenCalled();
  });

  it("moves, cancels, or is gone", async () => {
    const found = { data: row };
    m.answers = [found, { data: [] }, found, found, found, { data: [] }, { data: null }];
    m.answers.push(found, { data: [] }, { error: { code: "23P01" } });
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
