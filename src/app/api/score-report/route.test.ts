// After the plan, the claim window admits only the report after the test (review of PR 544).
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  owner: vi.fn(),
  limit: vi.fn(async (_kind: string, _key: string) => true),
  save: vi.fn(async () => ({ ok: true, report: { id: "r1" } })),
}));
vi.mock("@/lib/score-reports/store", () => ({ ownerFor: m.owner, saveReport: m.save }));
vi.mock("@/lib/scholarship/pdf-read", () => ({ looksLikePdf: () => true }));

vi.mock("@/lib/security/rate-limit", async (real) => ({
  ...(await real<typeof import("@/lib/security/rate-limit")>()),
  withinLimit: m.limit,
}));

import { POST } from "./route";

const post = (kind: "before" | "after") => {
  const form = new FormData();
  form.set("kind", kind);
  form.set("file", new File([new Uint8Array([37, 80, 68, 70])], "report.pdf"));
  return POST({ headers: new Headers(), formData: async () => form } as never);
};
const owner = (afterOnly: boolean) => ({
  ok: true,
  owner: {
    studentClerkId: "kid",
    reservationId: null,
    seatIds: [],
    firstName: null,
    lastName: null,
    declaredTotal: null,
    uploadedBy: "kid",
    ...(afterOnly ? { afterOnly: true } : {}),
  },
});

describe("POST /api/score-report after the plan", () => {
  beforeEach(() => m.save.mockClear());

  it("refuses a starting report when only the claim window admits the student", async () => {
    m.owner.mockResolvedValue(owner(true));
    const res = await post("before");
    expect(res.status).toBe(403);
    expect(m.save).not.toHaveBeenCalled();
  });

  it("takes the report after the test", async () => {
    m.owner.mockResolvedValue(owner(true));
    expect((await post("after")).status).toBe(200);
    expect(m.save).toHaveBeenCalledOnce();
  });

  it("still takes a starting report on a live plan", async () => {
    m.owner.mockResolvedValue(owner(false));
    expect((await post("before")).status).toBe(200);
  });

  it("stops one student, or one seat's link, that sends too many, whatever the address", async () => {
    m.owner.mockResolvedValue(owner(false));
    m.limit.mockImplementation(async (_kind, key) => key !== "report:kid");
    expect((await post("before")).status).toBe(429);
    m.owner.mockResolvedValue({ ok: true, owner: { ...owner(false).owner, reservationId: "s1" } });
    m.limit.mockImplementation(async (_kind, key) => key !== "report:s1");
    expect((await post("before")).status).toBe(429);
    expect(m.save).not.toHaveBeenCalled();
    m.limit.mockImplementation(async () => true);
  });

  it("answers 403 when no plan and no claim window admit the student", async () => {
    m.owner.mockResolvedValue({ ok: false, error: "plan" });
    expect((await post("after")).status).toBe(403);
  });
});

describe("POST /api/score-report by the link of a seat a student's account holds", () => {
  it("takes the first report, and leaves the last one to the student", async () => {
    m.save.mockClear();
    m.owner.mockResolvedValue({
      ok: true,
      owner: { ...owner(false).owner, studentClerkId: null, beforeOnly: true },
    });
    const res = await post("after");
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: "Sign in as the student and upload it in Settings.",
    });
    expect(m.save).not.toHaveBeenCalled();
    expect((await post("before")).status).toBe(200);
  });
});
